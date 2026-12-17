# LangGraph Orchestration & Agent Pipeline Audit

**Scope:** `eventology_backend/src/graph/`, `src/agents/`, `src/llm/provider.ts`, `src/api/agent_routes.ts`  
**Status:** Read-only audit (no source files modified)

---

## 1. Executive Summary

The Eventology backend implements a 14-node LangGraph `StateGraph` coordinated by a hub-and-spoke `orchestrator_agent` with parallel `Send[]` fan-out for specialist search and genuine `interrupt()` human-in-the-loop gates for technical safety holds and customer booking approval.

However, the audit identified **four critical orchestration/state bugs**, **complete absence of `customSpace` handling end-to-end**, **missing LLM structured-output fallbacks across 8 of 9 LLM agents**, and **unwired role-based model routing**.

---

## 2. Custom Room/Space Specs (`customSpace`) End-to-End Trace

A repository-wide search across `eventology_backend/src/**/*.ts` for `customSpace`, `lengthFt`, `widthFt`, and `ceilingHeightFt` returned **0 matches**. Custom room/space specifications (`setting`, `lengthFt`, `widthFt`, `ceilingHeightFt`, `photos`, `notes`) are **not modeled, extracted, or consumed anywhere in the agent pipeline**:

| Layer / File | Current Behavior | Impact on `customSpace` |
| :--- | :--- | :--- |
| **`src/graph/state.ts`** (`EventRequirements`, L7–15) | Defines only `eventType`, `guestCount`, `location`, `dateStr`, `budgetStr`, `preferences`, `constraints`. | No typed `customSpace` field exists in canonical graph state. |
| **`src/api/agent_routes.ts`** (`prepareChatExecution`, L232–299) | Seeds `eventRequirements: seededReqs` from `req.body.initialRequirements` on new conversations. If `eventType`, `location`, `guestCount`, `dateStr` are all present, sets `userMessage: ""` (L256) and skips intake. | If a client sends `initialRequirements.customSpace`, it sits inert in `eventRequirements` (untyped), and any dimensions/notes in `message` are ignored when `userMessage` is cleared. |
| **`src/agents/event_intake_agent.ts`** (`IntakeOutputSchema`, L9–23; prompt, L32–60) | Schema and prompt only ask for event type, location, guest count, date, budget, and vibe. | Never asks for or extracts `customSpace` (`setting`, `lengthFt`, `widthFt`, `ceilingHeightFt`, `photos`, `notes`). |
| **`src/agents/orchestrator_agent.ts`** (`ReassessmentSchema`, L64–85) | `updatedRequirements` schema only includes the 7 base fields. | Any user chat update specifying or modifying room dimensions/setting is dropped during reassessment. |
| **`src/agents/event_planning_agent.ts`** (L29–205) | `briefArtifact` (L132–153) and `imageGenerationService.generate()` (L196–204) only read `eventType`, `guestCount`, `location`, `venueCharacteristics`. | Briefs and concept renders ignore `customSpace` dimensions, indoor/outdoor `setting`, `photos`, and `notes`. |
| **`src/agents/venue_agent.ts`** (L35–60) | Always searches catalog venues via `search_venues` using `guestCount` and `location`. | Does not recognize when a user has a private/custom space (`customSpace`), nor filter/score venues against `lengthFt`/`widthFt`/`ceilingHeightFt`. |
| **`src/agents/vendor_agent.ts` & `service_agent.ts`** | Match services/vendors purely on `requiredServices`, `location`, `eventType`, `guestCount`. | Ignore `setting` (e.g., outdoor tenting/weatherproofing) and ceiling/room constraints. |
| **`src/agents/budget_agent.ts`** (L52–77) | Prices catalog venues + vendors. | Cannot zero out venue rental when `customSpace` is used or size AV/lighting/draping BOMs to room dimensions. |
| **`src/agents/engineering_verification_agent.ts`** (L161–175, L1327–1329, L1412–1414) | Reads `roomWidthM`, `roomLengthM`, `ceilingHeightM` **only** from `ingestedVenue.spatialEgress` or `state.metadata.venueSpatialEgressSpecification`; otherwise defaults to **hardcoded `25m × 40m × 6m`**. | Never converts `customSpace` (`lengthFt`/`widthFt`/`ceilingHeightFt`) to meters for life-safety egress, acoustic raytracing, wind-load audit (runs unconditionally at L1371), or 3D scene generation. |
| **`src/agents/logistics_agent.ts`** (L70–89) | Reads `state.metadata?.venueDocOverride?.technicalSpecifications` for dock/elevator defaults. | Ignores `customSpace` access/loading notes or outdoor/private-site constraints. |

---

## 3. Graph Architecture, State & Routing Findings

### 3.1 Critical Bugs

1. **Invalidation of `completedTasks` in `orchestrator_agent.ts` is a no-op (`state.ts` L427–430, `orchestrator_agent.ts` L281 & L382)**
   - `GraphState.completedTasks` uses an additive union reducer: `(curr, update) => [...new Set([...curr, ...update])]`.
   - When `orchestrator_agent.ts` invalidates downstream stages during conversational reassessment (L231–281) or `isVerificationStale` (L379–382), it filters `completedTasks` locally and writes `stateUpdates.completedTasks = filteredArray`.
   - Because the reducer unions `curr` with `update`, **no task is ever removed from `state.completedTasks`**. On the next orchestrator turn, `state.completedTasks` still contains the invalidated agents (e.g., `engineering_verification_agent`, `logistics_agent`, `venue_agent`), bypassing re-execution.

2. **`failedTasks` is never cleared on retry (`state.ts` L431–434, `orchestrator_agent.ts` L321–325)**
   - `failedTasks` also uses an additive union reducer `[...new Set([...curr, ...update])]`.
   - When an agent fails, it appends its name to `failedTasks` and sets `workflowStatus: "error"`. If the orchestrator retries `state.failedTasks[0]` (L322–324) and the agent succeeds, `failedTasks` still contains the agent name, causing an infinite retry loop until `retryCount >= 3` halts the graph (L312–314).

3. **Unchecked `.push()` on `undefined` in `orchestrator_agent.ts` (L207)**
   - In the `isUnsupportedModification` branch (`(state.createdBookingIds ?? []).length > 0`), line 207 executes:
     `stateUpdates.conversationHistory.push(new AIMessage(...))`
   - `stateUpdates.conversationHistory` is never initialized, throwing `TypeError: Cannot read properties of undefined (reading 'push')`.

4. **Partial `specialist_search` completion deadlock (`orchestrator_agent.ts` L433–438)**
   - Dispatching `specialist_search` requires `!completed.includes("venue_agent") && !completed.includes("vendor_agent") && !completed.includes("service_agent")` (L433).
   - Advancing to `availability_agent` requires `completed.includes("venue_agent") && completed.includes("vendor_agent") && completed.includes("service_agent")` (L436).
   - If 1 or 2 of the 3 parallel agents complete and another does not (e.g., partial failure or pre-seeded state), neither condition is met and `next` falls through to `"__end__"`, silently terminating the workflow.

### 3.2 Dead Code & Wiring Observations

- **`src/graph/routing.ts` (L1–36)** exports `orchestratorRouter` referencing legacy node names (`"event_intake"`, `"event_planning"`, `"__end__"`). It is **not imported or used** in `src/graph/index.ts`.
- **`orchestrator_agent.ts` `buildStateSummary` (L89–141)** is defined but never called (the orchestrator uses deterministic `if/else` routing at L411–466).

---

## 4. LLM Provider (`src/llm/provider.ts`) Findings

- **Role-based model routing is unused:** `resolveModelForRole` (L20–39) defines distinct models for `"chat"`, `"planning"`, `"engineering"`, `"budget"`, and `"fast"`, but **zero agents pass `role`** to `getLLMProvider(...)`. Every LLM agent defaults to `OPENROUTER_MODEL || "openai/gpt-4o-mini"`.
- **No runtime fallback on OpenRouter errors:** If `OPENROUTER_API_KEY` is present, `getLLMProvider` returns `ChatOpenAI` with no fallback to Gemini (`ChatGoogleGenerativeAI`) if OpenRouter returns 429/5xx/quota errors.
- **Global side effect on import:** Line 6 sets `process.env.LANGCHAIN_VERBOSE = "true"` unconditionally at module load.

---

## 5. API Routes (`src/api/agent_routes.ts`) Findings

- **Inconsistent Firestore event sync:** `/technical-reviews/sign-off` (L756–775) syncs `technicalReviews`, `technicalReviewStatus`, and `artifacts` back to the `events/{eventId}` document, whereas `/approve` (L606–646) and `/approve/stream` (L566–600) do not.
- **Missing streaming endpoint for technical sign-off:** `/chat/stream` and `/approve/stream` exist, but `/technical-reviews/sign-off` only has a synchronous `invoke()` endpoint.
- **`initialRequirements` ignored on existing threads:** `prepareChatExecution` (L323–334) only reads `initialRequirements` when `!conversationId`. Updating structured fields (like `customSpace`) on an existing conversation must go through chat text, which drops `customSpace` in reassessment.

---

## 6. Per-Agent Prompt Weaknesses, Fallbacks & Bugs

| Agent | Findings |
| :--- | :--- |
| **`event_intake_agent.ts`** | • Only agent with a forced `tool_choice` retry (L95–102) when the LLM outputs plain text.<br>• Regex location fallback (`/\b(?:in\|at)\s+([A-Za-z]+)\b/i`, L163 & L192) false-positives on phrases like `"in December"` or `"at night"`.<br>• No `customSpace` extraction or prompting. |
| **`event_planning_agent.ts`** | • Dead `llm` variable bound to tools (L27), then re-created as `modelWithTools` (L60).<br>• No forced `tool_choice` retry on plain-text response (L77 breaks immediately).<br>• Fallback sets `requiredServices: []`, `estimatedInitialBudget: 0` (L100–108) while still marking `completedTasks: ["event_planning_agent"]`, allowing downstream agents to run with an empty plan. |
| **`venue_agent.ts`** | • Dead `llm` variable (L30).<br>• No forced `tool_choice` retry; fallback returns `candidates: []` while marking `completedTasks: ["venue_agent"]`.<br>• Hardcodes 20% capacity buffer in prompt without checking `customSpace`. |
| **`vendor_agent.ts`** | • Dead `llm` variable (L30).<br>• No forced `tool_choice` retry; fallback returns `candidates: []` while marking `completedTasks: ["vendor_agent"]`. |
| **`service_agent.ts`** | • Dead `llm` variable (L27).<br>• No forced `tool_choice` retry; fallback returns `resolvedServices: []` while marking `completedTasks: ["service_agent"]`. |
| **`availability_agent.ts`** | • Dead `llm` variable (L32).<br>• Hardcodes `serviceId: ""` on `vendorAvailabilityResults` (L125) instead of mapping from `resolvedServiceIds`.<br>• No forced `tool_choice` retry; fallback returns empty availability lists while marking `completedTasks: ["availability_agent"]`. |
| **`budget_agent.ts`** | • Dead `llm` variable (L43).<br>• No forced `tool_choice` retry; fallback returns `totalEstimatedCost: 0`, `lineItems: []`, `budgetSufficient: false` while marking `completedTasks: ["budget_agent"]`.<br>• Does not populate `electricalSpec` or `riggingSpec` on `BudgetOutputSchema` line items (L23–29), even though `BudgetLineItem` in `state.ts` (L74–75) and `engineering_verification_agent.ts` (L199) expect them. |
| **`engineering_verification_agent.ts`** | • Deterministic (no LLM prompt).<br>• Falls back to hardcoded `25m × 40m × 6m` room dimensions (L1327–1329, L1412–1414) when venue spatial specs are missing.<br>• Runs wind-load audit unconditionally with `forecastWindSpeedKmph: 35` (L1371) regardless of indoor vs. outdoor `setting`. |
| **`logistics_agent.ts`** | • Deterministic; sets `agentHistory` status to `"skipped"` when `allConflicts.length > 0` (L274) even though it succeeded and produced an artifact. |
| **`technical_review_agent.ts`** | • Solid `interrupt()` implementation; sets `currentStage: allApproved ? "budget" : "technical_hold"` (L164) on resume. |
| **`approval_agent.ts`** | • Solid `interrupt()` + `EventCuratorOversightService` gate; note that if `oversight.canPresentApproval` is false (L32–50), it returns without adding to `completedTasks`, which is correct, though `metadata` overwrites rather than merges if `curatorOversight` is set directly. |
| **`booking_agent.ts`** | • Dead `llm` variable (L43).<br>• **Crash risk on non-ISO `dateStr` (L47):** `new Date(dateStr).getTime()` throws `RangeError: Invalid time value` on `.toISOString()` if `dateStr` is freeform text (e.g., `"December 2026"` or `"next weekend"`), and `endTimeStr` is never even used.<br>• No forced `tool_choice` retry; fallback returns empty IDs while marking `completedTasks: ["booking_agent"]`. |
| **`communication_agent.ts`** | • Dead `llm` variable (L19).<br>• No forced `tool_choice` retry; fallback returns `createdNotificationIds: []` while marking `completedTasks: ["communication_agent"]`. |

---

## 7. Prioritized Recommendations

1. **Fix `completedTasks` & `failedTasks` reducers in `state.ts`** (or use a reset/replacement sentinel in `orchestrator_agent.ts`) so stage invalidation and task retries actually take effect.
2. **Fix `orchestrator_agent.ts` L207 crash** (`stateUpdates.conversationHistory = [new AIMessage(...)]`) and **L433–438 partial `specialist_search` deadlock**.
3. **Add `CustomSpaceSpec` to `EventRequirements` in `state.ts`** (`setting`, `lengthFt`, `widthFt`, `ceilingHeightFt`, `photos`, `notes`) and wire it through `event_intake_agent`, `ReassessmentSchema`, `event_planning_agent`, `venue_agent` (skip/adapt when custom space is provided), `budget_agent`, `engineering_verification_agent` (ft→m conversion, indoor/outdoor wind check), and `logistics_agent`.
4. **Standardize forced `tool_choice` + failure gating** across all LLM agents so failed structured extractions do not mark `completedTasks` with empty data, and remove the dead `const llm = ...` bindings.
5. **Pass `role` to `getLLMProvider({ role })`** in each agent and sanitize `dateStr` before `new Date(dateStr).toISOString()` in `booking_agent.ts`.
6. **Delete or archive `src/graph/routing.ts`** to eliminate dead routing code.
