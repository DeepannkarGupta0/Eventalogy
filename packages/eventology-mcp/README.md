# `@eventology/mcp`

Local stdio Model Context Protocol (MCP) bridge for Eventology. Connects any stdio-based AI assistant or coding IDE (Antigravity, Claude Desktop, Claude Code, Gemini CLI, OpenCode, Kimi, MiniMax, Cursor) to the live Eventology MCP server.

## Quick Start

1. Generate a scoped API key (`evt_mcp_...`) in [Eventology Studio Connectors](https://eventology-website.vercel.app/studio/connectors).
2. Add the MCP server configuration to your AI client using the distributed release tarball (no separate npm login required):

```json
{
  "mcpServers": {
    "eventology": {
      "command": "npx",
      "args": [
        "-y",
        "--package=https://github.com/DeepannkarGupta0/Eventalogy/releases/download/v1.1.0/eventology-mcp-1.0.0.tgz",
        "eventology-mcp"
      ],
      "env": {
        "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
        "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
      }
    }
  }
}
```

Or install globally from the release tarball:

```bash
npm install -g https://github.com/DeepannkarGupta0/Eventalogy/releases/download/v1.1.0/eventology-mcp-1.0.0.tgz
EVENTOLOGY_API_KEY=evt_mcp_YOUR_KEY eventology-mcp
```

## Remote Streamable HTTP Alternative

Clients that support remote Streamable HTTP MCP directly can connect to `https://eventology-backend-kffn.onrender.com/mcp` with:

```
Authorization: Bearer evt_mcp_YOUR_KEY
```

Discovery metadata: `https://eventology-backend-kffn.onrender.com/.well-known/mcp.json`

## Available Capabilities (21 Tools)

- **Discovery & Availability (13)**: `list_event_types`, `list_locations`, `list_service_categories`, `search_venues`, `get_venue_details`, `get_venue_pricing`, `search_vendors`, `get_vendor_details`, `get_vendor_pricing`, `get_packages`, `get_package_pricing`, `check_venue_availability`, `check_vendor_availability`
- **Deterministic Engineering (4)**: `validate_spatial_egress` (NBC 2016 / NFPA 101), `generate_floorplan_xml` (Draw.io XML), `generate_stage_cues` (SMPTE + curfew compression), `generate_concept_visual`
- **Planning & Human-Approved Handoff (4)**: `plan_event_with_agent`, `create_event_workspace`, `create_vendor_enquiry`, `prepare_booking_checkout`
