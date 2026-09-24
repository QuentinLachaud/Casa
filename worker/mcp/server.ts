import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import type { CasaContext, ToolExecutionContext } from '../domain';
import { executeCasaTool, mcpTools, type ToolServices } from '../tools/registry';

export const mcpToolNames = mcpTools.map((tool) => tool.name);

function createCasaMcpServer(context: CasaContext, services: ToolServices) {
  const server = new McpServer({ name: 'Casa', version: '0.1.0' });

  for (const tool of mcpTools) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        outputSchema: tool.outputSchema
      },
      async (args: unknown) => {
        try {
          const executionContext: ToolExecutionContext = {
            ...context,
            source: 'mcp',
            requestId: crypto.randomUUID()
          };
          const output = await executeCasaTool(tool.name, args, executionContext, services);
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(output) }],
            structuredContent: output
          };
        } catch (error) {
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: error instanceof Error ? error.message : 'Casa tool failed'
              }
            ]
          };
        }
      }
    );
  }

  return server;
}

export async function handleMcpRequest(
  request: Request,
  context: CasaContext,
  services: ToolServices
) {
  const handler = createMcpHandler(() => createCasaMcpServer(context, services));
  return handler.fetch(request);
}
