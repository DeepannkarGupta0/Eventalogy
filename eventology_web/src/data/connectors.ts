export type ConnectorId =
  | "antigravity"
  | "gemini"
  | "claude"
  | "cursor"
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

const MCP_PACKAGE_URL =
  "https://github.com/DeepannkarGupta0/Eventalogy/releases/download/v1.1.0/eventology-mcp-1.0.0.tgz";

const STDIO_COMMAND = `EVENTOLOGY_API_URL=https://eventology-backend-kffn.onrender.com \\
EVENTOLOGY_API_KEY=evt_mcp_YOUR_KEY \\
npx -y --package=${MCP_PACKAGE_URL} eventology-mcp`;

const SKILL_URL =
  "https://eventologyweb.vercel.app/skills/eventology-planner/SKILL.md";

const SKILL_INSTALL_COMMAND = `mkdir -p ~/.agents/skills/eventology-planner && \\
curl -fsSL ${SKILL_URL} \\
  -o ~/.agents/skills/eventology-planner/SKILL.md`;

export const CONNECTORS: ConnectorSpec[] = [
  {
    kind: "mcp",
    id: "antigravity",
    name: "Antigravity",
    transport: "Stdio bridge · eventology-mcp-1.0.0.tgz",
    configPath: "~/.gemini/antigravity/mcp_config.json",
    summary:
      "Connect Google Antigravity to Eventology via the stdio release package or remote MCP endpoint for venue discovery, NBC 2016 egress proofs, and Studio workspace handoff.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "command": "npx",
      "args": [
        "-y",
        "--package=${MCP_PACKAGE_URL}",
        "eventology-mcp"
      ],
      "env": {
        "EVENTOLOGY_API_URL": "https://eventology-backend-kffn.onrender.com",
        "EVENTOLOGY_API_KEY": "evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: `mkdir -p ~/.gemini/antigravity/skills/eventology-planner && \\
curl -fsSL ${SKILL_URL} \\
  -o ~/.gemini/antigravity/skills/eventology-planner/SKILL.md`,
    note: "Generate a scoped evt_mcp_ key inside Studio -> Connectors, then refresh MCP servers.",
  },
  {
    kind: "mcp",
    id: "gemini",
    name: "Gemini",
    transport: "Remote MCP · Streamable HTTP",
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
    }
  }
}`,
    cliCommand: `gemini mcp add eventology ${REMOTE_MCP_URL} \\
  --transport http \\
  --header "Authorization: Bearer evt_mcp_YOUR_KEY"`,
    skillCommand: SKILL_INSTALL_COMMAND,
    note: "Supports remote Streamable HTTP transport directly, or run the stdio package via npx -y --package=... eventology-mcp.",
  },
  {
    kind: "mcp",
    id: "claude",
    name: "Claude",
    transport: "Stdio bridge · eventology-mcp-1.0.0.tgz",
    configPath: "~/Library/Application Support/Claude/claude_desktop_config.json",
    summary:
      "Add Eventology to Claude Desktop or Claude Code for deterministic event planning, Draw.io floorplan serialization, and two-step booking checkout links.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "command": "npx",
      "args": [
        "-y",
        "--package=${MCP_PACKAGE_URL}",
        "eventology-mcp"
      ],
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
  npx -y --package=${MCP_PACKAGE_URL} eventology-mcp`,
    skillCommand: `mkdir -p ~/.claude/skills/eventology-planner && \\
curl -fsSL ${SKILL_URL} \\
  -o ~/.claude/skills/eventology-planner/SKILL.md`,
    note: "For Claude Code projects, place the same block inside .mcp.json at your repository root.",
  },
  {
    kind: "mcp",
    id: "cursor",
    name: "Cursor",
    transport: "Remote MCP · Streamable HTTP",
    configPath: "~/.cursor/mcp.json",
    summary:
      "Connect Cursor to Eventology's remote Streamable HTTP MCP server for corporate venue discovery, egress proofs, and Studio handoff.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "url": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: `mkdir -p ~/.cursor/skills/eventology-planner && \\
curl -fsSL ${SKILL_URL} \\
  -o ~/.cursor/skills/eventology-planner/SKILL.md`,
    note: "Supports remote Streamable HTTP directly in Cursor Settings -> MCP, or local stdio via the release tarball.",
  },
  {
    kind: "mcp",
    id: "opencode",
    name: "OpenCode",
    transport: "Remote MCP · Streamable HTTP",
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
      "oauth": false,
      "enabled": true
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: `mkdir -p .opencode/skills/eventology-planner && \\
curl -fsSL ${SKILL_URL} \\
  -o .opencode/skills/eventology-planner/SKILL.md`,
    note: "Uses bearer header auth (oauth: false). You can also switch type to \"local\" with the stdio package.",
  },
  {
    kind: "mcp",
    id: "kimi",
    name: "Kimi",
    transport: "Remote MCP · Streamable HTTP",
    configPath: "~/.kimi/mcp.json",
    summary:
      "Connect Kimi CLI and Kimi-compatible agent workspaces to Eventology's venue catalog, availability engine, and safety proofs.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "url": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: SKILL_INSTALL_COMMAND,
    note: "Connects directly over Streamable HTTP; stdio fallback is also available via the release tarball.",
  },
  {
    kind: "mcp",
    id: "minimax",
    name: "MiniMax",
    transport: "Remote MCP · HTTP",
    configPath: "mcp_config.json",
    summary:
      "Wire MiniMax agent runners to Eventology for end-to-end corporate event discovery, floorplan generation, and Studio handoff.",
    mcpJson: `{
  "mcpServers": {
    "eventology": {
      "type": "http",
      "url": "${REMOTE_MCP_URL}",
      "headers": {
        "Authorization": "Bearer evt_mcp_YOUR_KEY"
      }
    }
  }
}`,
    cliCommand: STDIO_COMMAND,
    skillCommand: SKILL_INSTALL_COMMAND,
    note: "Uses MiniMax HTTP MCP transport directly; stdio bridge is also available via eventology-mcp-1.0.0.tgz.",
  },
  {
    kind: "social",
    id: "whatsapp",
    name: "WhatsApp",
    channel: "WhatsApp Cloud API · Quick Brief",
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
          "Every reply includes a direct deep-link (eventology-website.vercel.app/studio/my-events/<id>) for floorplans and checkout.",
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
    channel: "Instagram Graph API · DM Handoff",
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
      "Capture event format, city, date, guest count, and target budget in one calm brief—built for live client rooms or instant AI chat handoff.",
    meta: "Structured intake · Client Mode ready",
  },
  {
    step: "02",
    title: "2. Spatial & Vendor Engineering",
    description:
      "Match verified venues and production crews, run deterministic NBC 2016 spatial egress checks, and serialize Draw.io floorplans and stage cues.",
    meta: "NBC 2016 safety · Draw.io XML",
  },
  {
    step: "03",
    title: "3. Instant Quote & Milestone Escrow",
    description:
      "Present itemized BOM quotes without visual clutter and route human sign-off directly to milestone-backed Razorpay checkout in Studio.",
    meta: "Two-step approval · Escrow checkout",
  },
];

export const SKILL_TOOL_GROUPS = [
  {
    category: "Catalog & Venues",
    tools: [
      "list_event_types",
      "list_locations",
      "list_service_categories",
      "search_venues",
      "get_venue_details",
      "get_venue_pricing",
      "check_venue_availability",
    ],
  },
  {
    category: "Crews & Packages",
    tools: [
      "search_vendors",
      "get_vendor_details",
      "get_vendor_pricing",
      "check_vendor_availability",
      "get_packages",
      "get_package_pricing",
    ],
  },
  {
    category: "Spatial, Planning & Handoff",
    tools: [
      "validate_spatial_egress",
      "generate_floorplan_xml",
      "generate_stage_cues",
      "generate_concept_visual",
      "plan_event_with_agent",
      "create_event_workspace",
      "create_vendor_enquiry",
      "prepare_booking_checkout",
    ],
  },
];
