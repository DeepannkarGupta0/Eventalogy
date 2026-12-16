# `@eventology/mcp`

Local stdio Model Context Protocol (MCP) bridge for Eventology. Connects any stdio-based AI assistant or coding IDE (Antigravity, Claude Desktop, Claude Code, Gemini CLI, OpenCode, Kimi, MiniMax, Cursor) to the Eventology MCP server.

## Quick Start

1. Generate a scoped API key (`evt_mcp_...`) in [Eventology Studio Connectors](https://app.eventology.in/connectors).
2. Add the MCP server configuration to your AI client:

```json
{
  "mcpServers": {
    "eventology": {
      "command": "npx",
      "args": ["-y", "@eventology/mcp"],
      "env": {
        "EVENTOLOGY_API_URL": "https://api.eventology.in",
        "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
      }
    }
  }
}
```

## Remote Streamable HTTP Alternative

Clients that support remote Streamable HTTP MCP directly can connect to `https://api.eventology.in/mcp` with:

```
Authorization: Bearer evt_mcp_YOUR_KEY
```

## Available Capabilities

- **Discovery & Availability**: `list_event_types`, `list_locations`, `list_service_categories`, `search_venues`, `get_venue_details`, `get_venue_pricing`, `search_vendors`, `get_vendor_details`, `get_vendor_pricing`, `get_packages`, `get_package_pricing`, `check_venue_availability`, `check_vendor_availability`
- **Deterministic Engineering**: `validate_spatial_egress` (NBC 2016 / NFPA 101), `generate_floorplan_xml` (Draw.io XML), `generate_stage_cues` (SMPTE + curfew compression), `generate_concept_visual`
- **Planning & Human-Approved Handoff**: `plan_event_with_agent`, `create_event_workspace`, `create_vendor_enquiry`, `prepare_booking_checkout`
