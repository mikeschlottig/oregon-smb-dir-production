import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

/** Connects the official MCP client to the running Worker, as an assistant would. */
export async function connect(baseURL: string, path = '/mcp'): Promise<Client> {
  const client = new Client({ name: 'tests', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(path, baseURL)));
  return client;
}
