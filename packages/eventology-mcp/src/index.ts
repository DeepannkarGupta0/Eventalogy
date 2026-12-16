#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const VERSION = "1.0.0";
const DEFAULT_API_URL = "https://api.eventology.in";

export interface BridgeConfig {
  mcpEndpoint: string;
  sseEndpoint: string;
  apiKey: string;
}

export function resolveBridgeConfig(env: NodeJS.ProcessEnv = process.env): BridgeConfig {
  const rawBase = (env.EVENTOLOGY_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, "");
  const mcpEndpoint = rawBase.endsWith("/mcp") ? rawBase : `${rawBase}/mcp`;
  const sseEndpoint = mcpEndpoint.endsWith("/sse") ? mcpEndpoint : `${mcpEndpoint}/sse`;
  const apiKey = (env.EVENTOLOGY_API_KEY || "").trim();
  return { mcpEndpoint, sseEndpoint, apiKey };
}

async function createRemoteClient(config: BridgeConfig): Promise<Client> {
  if (!config.apiKey) {
    throw new Error(
      "EVENTOLOGY_API_KEY is not set. Generate an evt_mcp_... key in Eventology Studio (https://app.eventology.in/connectors) and set EVENTOLOGY_API_KEY."
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
    "x-api-key": config.apiKey,
  };

  const client = new Client(
    { name: "eventology-mcp-stdio-bridge", version: VERSION },
    { capabilities: {} }
  );

  try {
    const streamableTransport = new StreamableHTTPClientTransport(new URL(config.mcpEndpoint), {
      requestInit: { headers },
    });
    await client.connect(streamableTransport);
    return client;
  } catch (streamableErr: any) {
    console.error(
      `[eventology-mcp] Streamable HTTP connect failed (${streamableErr?.message || streamableErr}); trying SSE fallback...`
    );
    const sseClient = new Client(
      { name: "eventology-mcp-stdio-bridge", version: VERSION },
      { capabilities: {} }
    );
    const sseTransport = new SSEClientTransport(new URL(config.sseEndpoint), {
      requestInit: { headers },
    });
    await sseClient.connect(sseTransport);
    return sseClient;
  }
}

export async function startStdioBridge(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const config = resolveBridgeConfig(env);
  let cachedClientPromise: Promise<Client> | null = null;

  const getClient = async (): Promise<Client> => {
    if (!cachedClientPromise) {
      cachedClientPromise = createRemoteClient(config).catch((err) => {
        cachedClientPromise = null;
        throw err;
      });
    }
    return cachedClientPromise;
  };

  const server = new Server(
    { name: "eventology-mcp", version: VERSION },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const client = await getClient();
    const result = await client.listTools();
    return { tools: result.tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      const client = await getClient();
      const result = await client.callTool({
        name: request.params.name,
        arguments: request.params.arguments ?? {},
      });
      return result as any;
    } catch (err: any) {
      // Reset cached client on transport failure so next call reconnects cleanly
      cachedClientPromise = null;
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: JSON.stringify({
              error: err?.message || "Failed to forward tool call to Eventology MCP server.",
              endpoint: config.mcpEndpoint,
            }),
          },
        ],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[eventology-mcp] Stdio bridge active -> ${config.mcpEndpoint}`);
}

function printHelp(): void {
  console.error(
    [
      `Eventology MCP Stdio Bridge v${VERSION}`,
      "",
      "Usage:",
      "  npx @eventology/mcp",
      "",
      "Environment Variables:",
      "  EVENTOLOGY_API_KEY   Required. Personal connector key (evt_mcp_...) from https://app.eventology.in/connectors",
      "  EVENTOLOGY_API_URL   Optional. Defaults to https://api.eventology.in",
    ].join("\n")
  );
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  if (args.includes("--version") || args.includes("-v")) {
    console.log(VERSION);
    process.exit(0);
  }

  startStdioBridge().catch((err) => {
    console.error("[eventology-mcp] Fatal startup error:", err?.message || err);
    process.exit(1);
  });
}
