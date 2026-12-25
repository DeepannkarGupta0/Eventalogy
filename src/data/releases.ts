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
  studioConnectorsUrl: "https://eventalogy.com/studio/connectors",
  webStudioUrl: "/studio/index.html",
  tarballUrl: `${GITHUB_RELEASE_BASE}/eventology-mcp-1.0.0.tgz`,
};

export const RELEASE_ASSETS: ReleaseAsset[] = [
  {
    id: "mcp-stdio-tgz",
    title: "@eventology/mcp Stdio Package",
    subtitle: "Local Node.js stdio-to-HTTP/SSE MCP bridge forwarding tool calls with your evt_mcp_ key.",
    badge: "MCP Server",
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
    id: "client-configs",
    title: "7 MCP Client Config Presets",
    subtitle: "Pre-validated JSON configurations for Antigravity, Gemini CLI, Claude Desktop, Cursor, OpenCode, Kimi & MiniMax.",
    badge: "Connectors",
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
    id: "web-studio",
    title: "Eventalogy Studio Connectors",
    subtitle: "Generate and manage scoped evt_mcp_... connector keys in the browser Studio.",
    badge: "Connectors",
    filename: "Studio Connectors",
    sizeLabel: "Zero Install",
    version: "v1.1.0",
    downloadUrl: "/studio/index.html",
    isExternal: false,
    secondaryHref: "/studio/index.html#/connectors",
    secondaryLabel: "Manage MCP Keys",
    highlights: [
      "Create, list and revoke scoped evt_mcp_... keys",
      "Copy ready MCP client configurations",
      "Works with the remote MCP endpoint and stdio bridge",
    ],
  },
  {
    id: "android-apk",
    title: "Eventalogy Android App",
    subtitle: "Android companion for venue discovery, planning, check-ins and payment tracking.",
    badge: "Android APK",
    filename: "eventology-release.apk",
    sizeLabel: "61.3 MB",
    version: "v1.1.0",
    downloadUrl: `${GITHUB_LATEST_RELEASE_BASE}/eventology-release.apk`,
    isExternal: true,
    secondaryHref: "/app",
    secondaryLabel: "App Gateway",
    highlights: [
      "Synced with your Web Studio account",
      "5-step Event Planner with cascading State/City search",
      "Payment milestone status & partner notifications",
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
    notes: "Clean HTTP MCP preset for MiniMax MCP clients.",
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
    description: "Structured event planning, formal vendor RFQs, and human-approved Razorpay escrow drafts.",
    tools: [
      "plan_event",
      "create_event_workspace",
      "create_vendor_enquiry",
      "prepare_booking_checkout",
    ],
  },
];
