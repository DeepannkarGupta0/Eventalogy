---
name: eventology-planner
description: Plan corporate events, validate venue and crew availability, run NBC 2016 spatial egress safety proofs, generate Draw.io floorplans, compute SMPTE show cues, and prepare human-approved Eventology Studio workspaces and checkouts via Eventology MCP.
---

# Eventology Corporate Event Planner Skill

Use this skill whenever the user asks to plan, scope, engineer, price, or coordinate a corporate event, conference, summit, product launch, gala dinner, or offsite using Eventology.

## Prerequisites & Authentication

- Connect to the **Eventology MCP server** either remotely (`https://eventology-backend-kffn.onrender.com/mcp`) or via the local stdio bridge (`npx -y --package=https://github.com/DeepannkarGupta0/Eventalogy/releases/download/v1.1.0/eventology-mcp-1.0.0.tgz eventology-mcp`).
- Discovery metadata: `https://eventology-backend-kffn.onrender.com/.well-known/mcp.json`
- Authenticate with a scoped personal API key (`evt_mcp_...`) generated from [Eventology Studio Connectors](https://eventology-website.vercel.app/studio/connectors) (`POST /api/connectors/keys`).

## Recommended Planning Workflow

### 1. Capture the Event Brief
Gather or confirm the core parameters before querying availability:
- **Event Type** (use `list_event_types` if unsure)
- **City / Location** (use `list_locations`)
- **Target Date** (ISO format `YYYY-MM-DD`) and duration
- **Guest Count** and seating style (`conference_tables`, `theatre_chairs_only`, `dining_banquet`, `standing_reception`)
- **Estimated Budget (INR)** and required crew categories (`list_service_categories`)

### 2. Discover & Verify Availability (Deterministic)
Never guess prices or dates -- always query live Eventology tools:
1. Call `search_venues` with `city`, `minCapacity`, and `maxCapacity`.
2. Call `check_venue_availability` for shortlisted `venueId` values on the exact `dateStr`.
3. Call `get_venue_pricing` and `get_venue_details` to confirm capacity, amenities, and starting rates.
4. Call `search_vendors` (e.g., `AV Production`, `Catering`, `Staging`, `Photography`) and `check_vendor_availability` + `get_vendor_pricing` for required crews.
5. Optionally call `get_packages` and `get_package_pricing` for bundled corporate options.

### 3. Spatial Engineering & Life-Safety Verification
Before presenting a layout to a corporate client:
1. Run `validate_spatial_egress` with hall dimensions (`hallLengthM`, `hallWidthM`), `occupancyType`, and exit doors (`doors`).
   - Check `overallCompliance` (`APPROVED_NBC_2016` vs `REJECTED_DEFICIENT`) and review any `defects` or remediation steps.
2. Run `generate_floorplan_xml` to produce scaled Draw.io (`diagrams.net`) mxGraphModel XML and an interactive `embedUrl`.
3. If the client has a tight schedule or municipal curfew, run `generate_stage_cues` to generate SMPTE timecodes and verify curfew margin.

### 4. Workspace Creation & Human-Approved Checkout Handoff
1. Create a persistent workspace with `create_event_workspace` (or run `plan_event_with_agent` for full multi-agent synthesis).
2. To request formal crew quotes without committing funds, call `create_vendor_enquiry`.
3. **Two-Step Checkout Rule**: NEVER promise or attempt auto-charging. When the user is ready to lock a venue/vendor/package, call `prepare_booking_checkout`.
   - It validates availability and creates a `pending_approval` draft booking.
   - Present the returned `checkoutUrl` (`https://eventology-website.vercel.app/studio/my-events/<eventId>?checkoutBookingId=<bookingId>`) so the human organizer can review terms and authorize Razorpay escrow payment in Eventology Studio.

## Output Guidelines for Corporate Clients
- Keep summaries calm, structured, and executive-ready (Venue shortlist, Crew & BOM, Budget breakdown in INR, NBC 2016 Egress status, and Studio link).
- Always cite exact IDs (`venueId`, `vendorId`, `eventId`) and include the clickable `studioUrl` or `checkoutUrl`.
