/** Worker entry: /mcp for assistants, and a short plain-text note for people who open the address in a browser. */
import { SITE } from '../core/directory';
import { handleMcp } from './mcp';

interface Env { MCP_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> }; }

const ABOUT = `Oregon SMB Directory for AI assistants

This address is a read-only MCP server. Add it to an assistant as a custom connector or app, ending in /mcp.
To browse the directory yourself, go to ${SITE}/
`;

const failure = (status: number, code: string, message: string, headers: Record<string, string> = {}) =>
  Response.json({ error: { code, message } }, { status, headers });

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContextLike): Promise<Response> {
    const url = new URL(request.url);
    const isMcp = url.pathname === '/mcp' || url.pathname === '/mcp/';
    const isPerson = request.method === 'GET' && Boolean(request.headers.get('accept')?.includes('text/html'));
    if (url.pathname === '/' || (isMcp && isPerson)) return new Response(ABOUT, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (!isMcp) return failure(404, 'not_found', `Nothing here. The MCP server is at ${url.origin}/mcp`);

    if (env.MCP_LIMIT && !(await env.MCP_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success) {
      return failure(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.', { 'Retry-After': '60' });
    }
    try {
      if (url.pathname === '/mcp/') {
        url.pathname = '/mcp';
        request = new Request(url, request);
      }
      return await handleMcp(request, env, ctx);
    } catch (error) {
      console.error(JSON.stringify({ event: 'worker_error', message: error instanceof Error ? error.message : String(error) }));
      return failure(500, 'internal', 'Something went wrong. Please try again.');
    }
  },
};

type ExecutionContextLike = Parameters<typeof handleMcp>[2];
