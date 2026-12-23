import { StateGraph, END, START, Send, MemorySaver } from "@langchain/langgraph";
import { GraphState, type StateType, type WorkflowStage } from "./state";
import { FirestoreCheckpointer } from "../services/firestore_checkpointer";

// ─── Agent nodes ──────────────────────────────────────────────────────────────
import { orchestratorAgentNode } from "../agents/orchestrator_agent";
import { eventIntakeAgentNode } from "../agents/event_intake_agent";
import { eventPlanningAgentNode } from "../agents/event_planning_agent";
import { venueAgentNode } from "../agents/venue_agent";
import { vendorAgentNode } from "../agents/vendor_agent";
import { serviceAgentNode } from "../agents/service_agent";
import { availabilityAgentNode } from "../agents/availability_agent";
import { budgetAgentNode } from "../agents/budget_agent";
import { engineeringVerificationAgentNode } from "../agents/engineering_verification_agent";
import { technicalReviewAgentNode } from "../agents/technical_review_agent";
import { logisticsAgentNode } from "../agents/logistics_agent";
import { approvalAgentNode } from "../agents/approval_agent";
import { bookingAgentNode } from "../agents/booking_agent";
import { communicationAgentNode } from "../agents/communication_agent";
import { spacePlannerAgentNode } from "../agents/space_planner_agent";

// ─── Firestore checkpointer (replaces MemorySaver) ───────────────────────────
if (process.env.NODE_ENV === "production" && !process.env.FIREBASE_SERVICE_ACCOUNT) {
  throw new Error("[FATAL] Production LangGraph engine requires FIREBASE_SERVICE_ACCOUNT credentials for FirestoreCheckpointer.");
}
const checkpointer = process.env.FIREBASE_SERVICE_ACCOUNT ? new FirestoreCheckpointer() : new MemorySaver();

// ─── Orchestrator routing function ───────────────────────────────────────────
// Reads state.currentAgent (set by the orchestrator LLM) and routes accordingly.
// Returning Send[] triggers true parallel execution for specialist_search.
function orchestratorRoute(state: StateType): string | Send[] {
  const next = state.currentAgent;

  // Parallel fan-out: only dispatch specialist agents that haven't completed yet
  if (next === "specialist_search") {
    const completed = state.completedTasks ?? [];
    const targets = (["venue_agent", "vendor_agent", "service_agent"] as const).filter(
      (agent) => !completed.includes(agent)
    );
    if (targets.length === 0) {
      return "availability_agent";
    }
    return targets.map((agent) => new Send(agent, state));
  }

  if (
    next === "event_intake_agent" ||
    next === "event_planning_agent" ||
    next === "venue_agent" ||
    next === "vendor_agent" ||
    next === "service_agent" ||
    next === "availability_agent" ||
    next === "budget_agent" ||
    next === "engineering_verification_agent" ||
    next === "technical_review_agent" ||
    next === "logistics_agent" ||
    next === "approval_agent" ||
    next === "booking_agent" ||
    next === "communication_agent" ||
    next === "space_planner_agent"
  ) {
    return next;
  }

  return END;
}

// ─── Build the graph ──────────────────────────────────────────────────────────
const workflow = new StateGraph(GraphState)
  // Register all 14 nodes
  .addNode("orchestrator_agent", orchestratorAgentNode)
  .addNode("event_intake_agent", eventIntakeAgentNode)
  .addNode("event_planning_agent", eventPlanningAgentNode)
  .addNode("venue_agent", venueAgentNode)
  .addNode("vendor_agent", vendorAgentNode)
  .addNode("service_agent", serviceAgentNode)
  .addNode("availability_agent", availabilityAgentNode)
  .addNode("budget_agent", budgetAgentNode)
  .addNode("engineering_verification_agent", engineeringVerificationAgentNode)
  .addNode("technical_review_agent", technicalReviewAgentNode)
  .addNode("logistics_agent", logisticsAgentNode)
  .addNode("approval_agent", approvalAgentNode)
  .addNode("booking_agent", bookingAgentNode)
  .addNode("communication_agent", communicationAgentNode)
  .addNode("space_planner_agent", spacePlannerAgentNode)

  // Entry: always start at orchestrator
  .addEdge(START, "orchestrator_agent")

  // Orchestrator is the hub — its LLM output determines what runs next
  // For specialist_search, returns Send[] for parallel execution
  .addConditionalEdges("orchestrator_agent", orchestratorRoute)

  // Every node (except communication) routes back to orchestrator after completion
  // Orchestrator then re-evaluates state and decides what's next
  .addEdge("event_intake_agent", "orchestrator_agent")
  .addEdge("event_planning_agent", "orchestrator_agent")
  .addEdge("availability_agent", "orchestrator_agent")
  .addEdge("budget_agent", "orchestrator_agent")
  .addEdge("engineering_verification_agent", "orchestrator_agent")
  .addEdge("technical_review_agent", "orchestrator_agent")
  .addEdge("logistics_agent", "orchestrator_agent")
  .addEdge("booking_agent", "orchestrator_agent")

  // Approval routes back to orchestrator after interrupt/resume
  // Orchestrator sees approvalStatus and routes to booking or END
  .addEdge("approval_agent", "orchestrator_agent")

  // Space planner tool node returns to orchestrator after creating/reading a draft
  .addEdge("space_planner_agent", "orchestrator_agent")

  // Parallel specialist agents all return to orchestrator
  // LangGraph merges their state via reducers defined in state.ts
  // Orchestrator checks completedTasks contains all three before proceeding
  .addEdge("venue_agent", "orchestrator_agent")
  .addEdge("vendor_agent", "orchestrator_agent")
  .addEdge("service_agent", "orchestrator_agent")

  // Communication is the terminal node
  .addEdge("communication_agent", END);

// ─── Compile with Firestore checkpointer ─────────────────────────────────────
export const eventologyAgentApp = workflow.compile({ checkpointer });

// Re-exports for API layer
export type { StateType, WorkflowStage };
