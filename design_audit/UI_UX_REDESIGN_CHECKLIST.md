# Eventology UI/UX Redesign Checklist

**Date:** 22 Dec 2026  
**Source:** distilled from installed skills `.agents/skills/frontend-design`, `web-design-guidelines`, `apple-design`, `ui-ux-pro-max`, `vercel-react-best-practices`, plus this repo's audit findings (`FULL_UI_UX_AUDIT_2026-12-22.md`).

Use this for every screen fix/redesign. Keep it short and concrete.

## 1. Design direction
- [ ] Ground every screen in the actual subject (event production / venues / vendors) — real content, not lorem ipsum / placeholders.
- [ ] One deliberate visual idea per screen; spend boldness in one place, keep everything else quiet.
- [ ] Avoid generic AI tells: cream + serif + terracotta defaults, near-black + acid green accent, identical rounded cards everywhere, all-caps eyebrow above every section, gradient washes, badge soup, sparkle icons.
- [ ] One brand spelling: **Eventology** (not Eventalogy/EVENTALOGY).
- [ ] Customer copy uses plain words: no "LangGraph", "14-agent", "orchestrator", "RFQ", "BOM", "NBC clause", "DET/GATE", "escrow ledger" unless explained.

## 2. Type & colour tokens
- [ ] Use `AppColors` / theme tokens only; no new literal hex in widgets (remove admin's private palette).
- [ ] One semantic status set: success, warning, danger, info — colour **plus** icon/text, never colour alone.
- [ ] Body ≥ 14–16px, labels ≥ 12px, mobile headings scale cleanly; no 9–10px micro labels.
- [ ] Max line length ~70–80 characters; sentence case for buttons/labels (no ALL-CAPS headings except tiny formal tags sparingly).
- [ ] Contrast ≥ 4.5:1 for body, ≥ 3:1 for large text/icons; check muted grey `#9CA3AF` on dark and white text on cream.

## 3. Layout & responsiveness
- [ ] Test mobile 375px and desktop ≥ 1280px (plus 960px breakpoint).
- [ ] No horizontal overflow: filter rows wrap or collapse into a filter sheet; chip rows scroll or wrap.
- [ ] Max-width content container on every screen (app 1200–1320px, website 1200–1280px).
- [ ] Vendor & Admin get real desktop layouts (side nav/wider grids), not stretched phone UI.
- [ ] One shell/nav per role; active state obvious; support deep links/back.

## 4. Interaction & motion (Apple-design principles)
- [ ] Respond immediately on press (feedback within a frame); use buttons/InkWell with ripple, not bare GestureDetector for primary actions.
- [ ] Tap targets ≥ 44×44px, 8px+ gap; icon-only buttons have semantic labels/tooltips.
- [ ] Motion answers user action; one orchestrated page moment, not fade-up on every section. Use transform/opacity only; respect `prefers-reduced-motion`.
- [ ] Dialogs/sheets: focus trap, Escape/back closes, role="dialog"/modal semantics, clear close button.
- [ ] Destructive actions (delete/suspend/cancel/reset) need confirmation dialog (or undo).
- [ ] Loading/empty/error states for every data view. Errors say what happened and how to fix, no raw exceptions. Empty screens are an invitation to act.

## 5. Forms & trust
- [ ] Visible labels (not placeholder-only), inline errors near fields, helper text where needed.
- [ ] Password visibility toggle; disabled/loading state on submit; no double submit.
- [ ] Never fake success: buttons/forms must either be wired to a real endpoint or explicitly say what happens instead.
- [ ] No sandbox/developer disclaimers or role-switch tools in customer UI; move dev/MCP/connector tools to a dev-only area.
- [ ] Do not show demo/mock data as if real (event detail BOM/safety/ROS, live ROS mock session). Label as demo/sample if shown at all.

## 6. Website (Next.js) specifics
- [ ] Navbar + Footer live in `app/layout.tsx`; each page has its own `metadata` export; `metadataBase` set.
- [ ] All pages readable on cream background (or explicit dark page wrapper).
- [ ] `/app` forwards brief/item query params to Studio; resolve iframe `X-Frame-Options` conflict.
- [ ] `/browse/[id]` supports both API and static items; add `not-found.tsx`, `sitemap.ts`, `robots.ts`.
- [ ] Real forms (contact/partner/careers) or no fake success copy.
- [ ] Use `next/image`, avoid blocking font `<link>` if possible, limit home motion widgets, respect reduced motion, pause autoplay on hover.
- [ ] Single source of truth for phone, email, venue/vendor counts, brand name.
- [ ] Retire `eventology_web` or redirect it to main site `/releases` (port its connector directory first).

## 7. Flutter specifics
- [ ] Replace hardcoded data and default "APPROVED" states with artifact-driven states (loading / empty / error / ready).
- [ ] Replace `_defaultBomItems`, fixed life-safety rows, fixed ROS samples, placeholder venue with honest empty states.
- [ ] Remove `setTestRole`, MCP keys, and sandbox disclaimers from customer profile/checkout.
- [ ] Use shared widgets for lists/cards/buttons/tabs; avoid one-off 1,000-line screens (split event detail / vendor screens where needed).
- [ ] Show sign-in prompt before starting a 5-step planner flow if authentication is required to submit.

## 8. Verification before closing any UI task
- [ ] Before/after screenshot(s) (mobile + desktop where applicable).
- [ ] `flutter analyze` / `npm run build` (or typecheck/lint) pass for touched project.
- [ ] No new hardcoded hex colours; no new dev jargon; no fake data.
- [ ] Accessibility smoke check: tab order, labels, contrast, tap size, reduced motion.
