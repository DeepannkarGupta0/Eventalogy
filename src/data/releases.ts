export interface ReleaseAsset {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  filename: string;
  sizeLabel: string;
  version: string;
  downloadUrl: string;
  isExternal?: boolean;
  installCommand?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  highlights: string[];
}

export interface ClientConfigPreset {
  id: "antigravity" | "gemini" | "claude" | "cursor" | "opencode" | "kimi" | "minimax";
  name: string;
  filePath: string;
  transport: string;
  notes: string;
  configJson: string;
}

export interface McpToolGroup {
  category: string;
  tools: string[];
  description: string;
}

export const GITHUB_RELEASE_BASE =
  "https://github.com/DeepannkarGupta0/Eventalogy/releases/download/v1.1.0";
export const GITHUB_RELEASE_PAGE =
  "https://github.com/DeepannkarGupta0/Eventalogy/releases/tag/v1.1.0";
export const GITHUB_LATEST_RELEASE_BASE =
  "https://github.com/DeepannkarGupta0/Eventalogy/releases/latest/download";

export const MCP_ENDPOINTS = {
  streamableHttp: "https://eventology-backend-kffn.onrender.com/mcp",
  discoveryManifest: "https://eventology-backend-kffn.onrender.com/.well-known/mcp.json",
  legacySse: "https://eventology-backend-kffn.onrender.com/mcp/sse",
  connectorsKeysApi: "https://eventology-backend-kffn.onrender.com/api/connectors/keys",
  studioConnectorsUrl: "https://eventology-website.vercel.app/studio/connectors",
  webStudioUrl: "/studio/index.html",
  localSkillUrl: "/skills/eventology-planner/SKILL.md",
  tarballUrl: `${GITHUB_RELEASE_BASE}/eventology-mcp-1.0.0.tgz`,
};

export const RELEASE_ASSETS: ReleaseAsset[] = [
  {
    id: "agentic-bundle",
    title: "Complete Agentic Suite Bundle",
    subtitle: "All-in-one archive with @eventology/mcp tarball, SKILL.md, 7 AI client configs, and setup guide.",
    badge: "Recommended",
    filename: "eventology-agentic-bundle.zip",
    sizeLabel: "8.2 KB",
    version: "v1.1.0",
    downloadUrl: `${GITHUB_RELEASE_BASE}/eventology-agentic-bundle.zip`,
    isExternal: true,
    secondaryHref: GITHUB_RELEASE_PAGE,
    secondaryLabel: "View GitHub Release",
    highlights: [
      "Includes @eventology/mcp stdio bridge tarball (.tgz)",
      "Includes eventology-planner SKILL.md & 7 JSON client configs",
      "Ready for offline packaging or team-wide AI agent rollout",
    ],
  },
  {
    id: "mcp-stdio-tgz",
    title: "@eventology/mcp Stdio Package",
    subtitle: "Local Node.js stdio-to-HTTP/SSE MCP bridge forwarding tool calls with your evt_mcp_ key.",
    badge: "MCP Stdio",
    filename: "eventology-mcp-1.0.0.tgz",
    sizeLabel: "3.2 KB",
    version: "v1.0.0",
    downloadUrl: `${GITHUB_RELEASE_BASE}/eventology-mcp-1.0.0.tgz`,
    isExternal: true,
    installCommand: `npx -y --package=${GITHUB_RELEASE_BASE}/eventology-mcp-1.0.0.tgz eventology-mcp`,
    highlights: [
      "Speaks MCP stdio for Antigravity, Claude Desktop & custom clients",
      "Forwards cleanly to Streamable HTTP /mcp with SSE fallback",
      "Configure via EVENTOLOGY_API_URL and EVENTOLOGY_API_KEY",
    ],
  },
  {
    id: "planner-skill",
    title: "eventology-planner AI Skill",
    subtitle: "Portable Agent Skill teaching AI assistants deterministic venue search, NBC 2016 safety checks & escrow handoff.",
    badge: "AI Skill",
    filename: "eventology-planner-skill.zip",
    sizeLabel: "4.9 KB",
    version: "v1.1.0",
    downloadUrl: `${GITHUB_RELEASE_BASE}/eventology-planner-skill.zip`,
    isExternal: true,
    secondaryHref: `${GITHUB_RELEASE_BASE}/eventology-planner-SKILL.md`,
    secondaryLabel: "Download SKILL.md (3.9 KB)",
    highlights: [
      "Direct SKILL.md instructions + all 7 client config presets",
      "Enforces two-step human-approved checkout (never auto-charges)",
      "Includes Draw.io floorplan & SMPTE stage cue workflows",
    ],
  },
  {
    id: "client-configs",
    title: "7 AI Client Config Presets",
    subtitle: "Pre-validated JSON configurations for Antigravity, Gemini CLI, Claude Desktop, Cursor, OpenCode, Kimi & MiniMax.",
    badge: "Configs",
    filename: "eventology-mcp-configs.zip",
    sizeLabel: "2.0 KB",
    version: "v1.1.0",
    downloadUrl: `${GITHUB_RELEASE_BASE}/eventology-mcp-configs.zip`,
    isExternal: true,
    secondaryHref: "#client-configs",
    secondaryLabel: "Copy Inline Presets",
    highlights: [
      "Audited against each client's exact MCP JSON schema",
      "Supports both stdio tarball bridge & remote Streamable HTTP",
      "Drop in your evt_mcp_... key from Studio Connectors",
    ],
  },
  {
    id: "android-apk",
    title: "Eventalogy Android App",
    subtitle: "Android companion for venue discovery, quote requests, day-of check-ins and payment tracking.",
    badge: "Android APK",
    filename: "eventology-release.apk",
    sizeLabel: "61.3 MB",
    version: "v1.1.0",
    downloadUrl: `${GITHUB_LATEST_RELEASE_BASE}/eventology-release.apk`,
    isExternal: true,
    secondaryHref: "/app",
    secondaryLabel: "App Gateway",
    highlights: [
      "Signed release APK synced in real time with Web Studio",
      "5-step AI Production Planner & cascading State/City search",
      "Payment milestone status & vendor notifications",
    ],
  },
  {
    id: "web-studio",
    title: "Eventalogy Web Studio",
    subtitle: "Browser-native corporate event planning studio, 2D layout workbench, and connector key generator.",
    badge: "Web App",
    filename: "Web Studio",
    sizeLabel: "Zero Install",
    version: "v1.1.0",
    downloadUrl: "/studio/index.html",
    isExternal: false,
    secondaryHref: "/studio/connectors",
    secondaryLabel: "Manage MCP Keys",
    highlights: [
      "Venue and vendor catalog access",
      "Generate scoped evt_mcp_... API keys in Studio Connectors",
      "5-step planner, AI workspace streaming and Razorpay payments",
    ],
  },
];

export const CLIENT_CONFIG_PRESETS: ClientConfigPreset[] = [
  {
    id: "antigravity",
    name: "Antigravity",
    filePath: "~/.gemini/antigravity/mcp_config.json",
    transport: "Stdio Bridge (@eventology/mcp)",
    notes: "Launches the audited @eventology/mcp stdio bridge directly from the v1.1.0 release tarball.",
    configJson: JSON.stringify(
      {
        mcpServers: {
          eventology: {
            command: "npx",
            args: [
              "-y",
              `--package=${MCP_ENDPOINTS.tarballUrl}`,
              "eventology-mcp",
            ],
            env: {
              EVENTOLOGY_API_URL: "https://eventology-backend-kffn.onrender.com",
              EVENTOLOGY_API_KEY: "evt_mcp_YOUR_KEY",
            },
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    filePath: "~/.gemini/settings.json",
    transport: "Streamable HTTP (Remote)",
    notes: "Uses Gemini CLI's httpUrl transport with bearer authentication.",
    configJson: JSON.stringify(
      {
        mcpServers: {
          eventology: {
            httpUrl: MCP_ENDPOINTS.streamableHttp,
            headers: {
              Authorization: "Bearer evt_mcp_YOUR_KEY",
            },
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: "claude",
    name: "Claude Desktop",
    filePath: "~/Library/Application Support/Claude/claude_desktop_config.json",
    transport: "Stdio Bridge (@eventology/mcp)",
    notes: "Runs the local @eventology/mcp stdio bridge from the v1.1.0 release tarball.",
    configJson: JSON.stringify(
      {
        mcpServers: {
          eventology: {
            command: "npx",
            args: [
              "-y",
              `--package=${MCP_ENDPOINTS.tarballUrl}`,
              "eventology-mcp",
            ],
            env: {
              EVENTOLOGY_API_URL: "https://eventology-backend-kffn.onrender.com",
              EVENTOLOGY_API_KEY: "evt_mcp_YOUR_KEY",
            },
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: "cursor",
    name: "Cursor",
    filePath: ".cursor/mcp.json",
    transport: "Streamable HTTP (Remote)",
    notes: "Drop into your workspace .cursor/mcp.json or global Cursor MCP config.",
    configJson: JSON.stringify(
      {
        mcpServers: {
          eventology: {
            url: MCP_ENDPOINTS.streamableHttp,
            headers: {
              Authorization: "Bearer evt_mcp_YOUR_KEY",
            },
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: "opencode",
    name: "OpenCode",
    filePath: "opencode.json",
    transport: "Remote MCP",
    notes: "Uses OpenCode's remote mcp block with Authorization header and oauth disabled.",
    configJson: JSON.stringify(
      {
        $schema: "https://opencode.ai/config.json",
        mcp: {
          eventology: {
            type: "remote",
            url: MCP_ENDPOINTS.streamableHttp,
            headers: {
              Authorization: "Bearer evt_mcp_YOUR_KEY",
            },
            oauth: false,
            enabled: true,
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: "kimi",
    name: "Kimi",
    filePath: "~/.kimi/mcp.json",
    transport: "Streamable HTTP (Remote)",
    notes: "Clean remote MCP preset for Kimi Code / MCP clients.",
    configJson: JSON.stringify(
      {
        mcpServers: {
          eventology: {
            url: MCP_ENDPOINTS.streamableHttp,
            headers: {
              Authorization: "Bearer evt_mcp_YOUR_KEY",
            },
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: "minimax",
    name: "MiniMax",
    filePath: "~/.minimax/mcp.json",
    transport: "Streamable HTTP (Remote)",
    notes: "Clean HTTP MCP preset for MiniMax Agent clients.",
    configJson: JSON.stringify(
      {
        mcpServers: {
          eventology: {
            type: "http",
            url: MCP_ENDPOINTS.streamableHttp,
            headers: {
              Authorization: "Bearer evt_mcp_YOUR_KEY",
            },
          },
        },
      },
      null,
      2
    ),
  },
];

export const MCP_TOOL_GROUPS: McpToolGroup[] = [
  {
    category: "Discovery & Live Pricing (13)",
    description: "Deterministic search across verified Indian venues, technical crews, locations, and packages.",
    tools: [
      "list_event_types",
      "list_locations",
      "list_service_categories",
      "search_venues",
      "get_venue_details",
      "get_venue_pricing",
      "check_venue_availability",
      "search_vendors",
      "get_vendor_details",
      "get_vendor_pricing",
      "check_vendor_availability",
      "get_packages",
      "get_package_pricing",
    ],
  },
  {
    category: "Deterministic Engineering (4)",
    description: "NBC 2016 Part 4 egress proofs, Draw.io floorplan XML, SMPTE cues, and concept visuals.",
    tools: [
      "validate_spatial_egress",
      "generate_floorplan_xml",
      "generate_stage_cues",
      "generate_concept_visual",
    ],
  },
  {
    category: "Planning & Escrow Handoff (4)",
    description: "Multi-agent event synthesis, formal vendor RFQs, and human-approved Razorpay escrow drafts.",
    tools: [
      "plan_event_with_agent",
      "create_event_workspace",
      "create_vendor_enquiry",
      "prepare_booking_checkout",
    ],
  },
];
