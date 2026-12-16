export type ConnectorId =
  | "antigravity"
  | "gemini"
  | "claude"
  | "opencode"
  | "kimi"
  | "minimax"
  | "whatsapp"
  | "instagram";

export interface McpConnectorSpec {
  kind: "mcp";
  id: ConnectorId;
  name: string;
  transport: string;
  configPath: string;
  summary: string;
  mcpJson: string;
  cliCommand: string;
  skillCommand: string;
  note: string;
}

export interface SocialConnectorSpec {
  kind: "social";
  id: ConnectorId;
  name: string;
  channel: string;
  summary: string;
  steps: {
    title: string;
    detail: string;
  }[];
  sampleLabel: string;
  sampleSnippet: string;
  deepLinkUrl: string;
  deepLinkLabel: string;
}

export type ConnectorSpec = McpConnectorSpec | SocialConnectorSpec;

const REMOTE_MCP_URL = "https://eventology-backend-kffn.onrender.com/mcp";

const STDIO_COMMAND = `EVENTOLOGY_API_URL=https://eventology-backend-kffn.onrender.com \\
EVENTOLOGY_API_KEY=evt_mcp_YOUR_KEY \\
npx -y @eventology/mcp`;

const SKILL_INSTALL_COMMAND = `mkdir -p ~/.agents/skills/eventology-planner && \\
curl -fsSL https://eventology-website.vercel.app/skills/eventology-planner/SKILL.md \\
  -o ~/.agents/skills/eventology-planner/SKILL.md`;

export const CONNECTORS: ConnectorSpec[] = [
  {
    kind: "mcp",
    id: "antigravity",
    name: "Antigravity",
    transport: "Stdio bridge Â· npx @eventology/mcp",
    configPath: "~/.gemini/antigravity/mcp_config.json",
    summary:
      "Connect Google Antigravity to Eventology via the local stdio bridge or remote MCP endpoint for venue discovery, NBC 2016 egress proofs, and Studio workspace handoff.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "command": "npx",
      "args": ["-y", "@eventology/mcp"],
      "env": {
        "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
        "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: `mkdir -p ~/.gemini/antigravity/skills/eventology-planner && \\
curl -fsSL https://eventology-website.vercel.app/skills/eventology-planner/SKILL.md \\
  -o ~/.gemini/antigravity/skills/eventology-planner/SKILL.md`,
    note: "Generate a scoped evt_mcp_ key inside Studio -> Connectors, then refresh MCP servers.",
  },
  {
    kind: "mcp",
    id: "gemini",
    name: "Gemini",
    transport: "Streamable HTTP + stdio fallback",
    configPath: "~/.gemini/settings.json",
    summary:
      "Use Eventology tools inside Gemini CLI and Gemini Code Assist to check venue availability, validate spatial egress, and prepare client quotes.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "httpUrl": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      }
    },
    "eventology-stdio": {
      "command": "npx",
      "args": ["-y", "@eventology/mcp"],
      "env": {
        "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
        "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: `gemini mcp add eventology ${REMOTE_MCP_URL} \\
  --transport http \\
  --header "Authorization: Bearer evt_mcp_YOUR_KEY"`,
    skillCommand: SKILL_INSTALL_COMMAND,
    note: "Supports remote Streamable HTTP transport directly or local stdio via npx -y @eventology/mcp.",
  },
  {
    kind: "mcp",
    id: "claude",
    name: "Claude",
    transport: "Stdio bridge Â· npx @eventology/mcp",
    configPath: "~/Library/Application Support/Claude/claude_desktop_config.json",
    summary:
      "Add Eventology to Claude Desktop or Claude Code for deterministic event planning, Draw.io floorplan serialization, and two-step booking checkout links.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "command": "npx",
      "args": ["-y", "@eventology/mcp"],
      "env": {
        "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
        "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: `claude mcp add eventology -- \\
  env EVENTOLOGY_API_URL=https://eventology-backend-kffn.onrender.com \\
  EVENTOLOGY_API_KEY=evt_mcp_YOUR_KEY \\
  npx -y @eventology/mcp`,
    skillCommand: `mkdir -p ~/.claude/skills/eventology-planner && \\
curl -fsSL https://eventology-website.vercel.app/skills/eventology-planner/SKILL.md \\
  -o ~/.claude/skills/eventology-planner/SKILL.md`,
    note: "For Claude Code projects, place the same block inside .mcp.json at your repository root.",
  },
  {
    kind: "mcp",
    id: "opencode",
    name: "OpenCode",
    transport: "Remote MCP Â· Streamable HTTP",
    configPath: "opencode.json",
    summary:
      "Register Eventology as a remote MCP server in OpenCode to automate corporate production specs, BOM pricing, and SMPTE stage cues.",
    mcpJson: `{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "eventology": {
      "type": "remote",
      "url": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      },
      "enabled": true
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: `mkdir -p .opencode/skills/eventology-planner && \\
curl -fsSL https://eventology-website.vercel.app/skills/eventology-planner/SKILL.md \\
  -o .opencode/skills/eventology-planner/SKILL.md`,
    note: "You can also switch type to \"local\" with command [\"npx\", \"-y\", \"@eventology/mcp\"].",
  },
  {
    kind: "mcp",
    id: "kimi",
    name: "Kimi",
    transport: "Streamable HTTP + stdio fallback",
    configPath: "~/.kimi/mcp.json",
    summary:
      "Connect Kimi CLI and Kimi-compatible agent workspaces to Eventology's venue catalog, availability engine, and safety proofs.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "transport": "streamable-http",
      "url": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      },
      "fallbackStdio": {
        "command": "npx",
        "args": ["-y", "@eventology/mcp"],
        "env": {
          "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
          "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
        }
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: SKILL_INSTALL_COMMAND,
    note: "Compatible with both remote Streamable HTTP and local stdio fallback via npx -y @eventology/mcp.",
  },
  {
    kind: "mcp",
    id: "minimax",
    name: "MiniMax",
    transport: "Streamable HTTP + stdio fallback",
    configPath: "mcp_config.json",
    summary:
      "Wire MiniMax agent runners to Eventology for end-to-end corporate event discovery, floorplan generation, and Studio handoff.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "transport": "streamable-http",
      "url": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      },
      "fallbackStdio": {
        "command": "npx",
        "args": ["-y", "@eventology/mcp"],
        "env": {
          "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
          "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
        }
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: SKILL_INSTALL_COMMAND,
    note: "If your MiniMax host uses stdio-only MCP, keep the fallbackStdio command block directly.",
  },
  {
    kind: "social",
    id: "whatsapp",
    name: "WhatsApp",
    channel: "WhatsApp Cloud API Â· Quick Brief",
    summary:
      "A minimal entry point for planners and clients on the move. Link your phone once, send a brief or quote approval on WhatsApp, and jump straight into Studio.",
    steps: [
      {
        title: "1. Link your number in Studio",
        detail:
          "Open Connectors inside Eventology Studio and bind your WhatsApp number to your workspace.",
      },
      {
        title: "2. Send a structured brief",
        detail:
          "Message city, date, guest count, and event format to shortlist verified venues and crews.",
      },
      {
        title: "3. Resume in Studio",
        detail:
          "Every reply includes a direct deep-link (app.eventology.in/my-events/<id>) for floorplans and checkout.",
      },
    ],
    sampleLabel: "Sample WhatsApp brief",
    sampleSnippet:
      "Plan an annual leadership summit in Bengaluru for 220 guests on 18 Nov. Need keynote AV, breakout rooms, and NBC egress check.",
    deepLinkUrl: "https://eventology-website.vercel.app/studio/connectors",
    deepLinkLabel: "Link WhatsApp in Studio",
  },
  {
    kind: "social",
    id: "instagram",
    name: "Instagram",
    channel: "Instagram Graph API Â· DM Handoff",
    summary:
      "Connect your Instagram account with a 15-minute verification code to capture venue inquiries in DMs and route clients directly into Eventology Studio.",
    steps: [
      {
        title: "1. Generate a 15-minute link code",
        detail:
          "Open Connectors in Eventology Studio and mint a single-use LNK-IG-... verification code.",
      },
      {
        title: "2. DM @eventology to bind",
        detail:
          "Send the LNK-IG-... code to @eventology on Instagram to attach incoming DMs to your account.",
      },
      {
        title: "3. Hand off to Studio",
        detail:
          "Receive concise venue shortlists in DM with a direct link to review quotes and escrow in Studio.",
      },
    ],
    sampleLabel: "DM verification format",
    sampleSnippet: "LNK-IG-8F4K2M",
    deepLinkUrl: "https://eventology-website.vercel.app/studio/connectors",
    deepLinkLabel: "Generate IG Code in Studio",
  },
];

export const WORKFLOW_CARDS = [
  {
    step: "01",
    title: "1. Live Client Brief",
    description:
      "Capture event format, city, date, guest count, and target budget in one calm briefâ€”built for live client rooms or instant AI chat handoff.",
    meta: "Structured intake Â· Client Mode ready",
  },
  {
    step: "02",
    title: "2. Spatial & Vendor Engineering",
    description:
      "Match verified venues and production crews, run deterministic NBC 2016 spatial egress checks, and serialize Draw.io floorplans and stage cues.",
    meta: "NBC 2016 safety Â· Draw.io XML",
  },
  {
    step: "03",
    title: "3. Instant Quote & Milestone Escrow",
    description:
      "Present itemized BOM quotes without visual clutter and route human sign-off directly to milestone-backed Razorpay checkout in Studio.",
    meta: "Two-step approval Â· Escrow checkout",
  },
];

export const SKILL_TOOL_GROUPS = [
  {
    category: "Discovery & Availability",
    tools: [
      "search_venues",
      "get_venue_pricing",
      "search_vendors",
      "check_venue_availability",
      "check_vendor_availability",
      "get_package_pricing",
    ],
  },
  {
    category: "Spatial & Production",
    tools: [
      "validate_spatial_egress",
      "generate_floorplan_xml",
      "generate_stage_cues",
      "generate_concept_visual",
    ],
  },
  {
    category: "Workspace & Handoff",
    tools: [
      "plan_event_with_agent",
      "create_event_workspace",
      "create_vendor_enquiry",
      "prepare_booking_checkout",
    ],
  },
];
