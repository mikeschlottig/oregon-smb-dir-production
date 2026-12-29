/** A minimal assistant: hosts the cards in a sandboxed frame using the official AppBridge. Bundled by cards.spec.ts. */
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';

declare global {
  interface Window {
    callTool(params: unknown): Promise<any>;
    opened: string[];
    show(html: string, args: Record<string, unknown>, result: any, theme: 'light' | 'dark'): Promise<void>;
  }
}

window.opened = [];
window.show = async (html, args, result, theme) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.title = 'cards';
  document.body.append(frame);
  const bridge = new AppBridge(null, { name: 'test-host', version: '1.0.0' }, { openLinks: {}, serverTools: {} }, { hostContext: { theme } });
  bridge.oncalltool = (params) => window.callTool(params);
  // Like some assistants, open web links but not phone links.
  bridge.onopenlink = async ({ url }) => {
    if (!url.startsWith('https:')) return { isError: true };
    window.opened.push(url);
    return {};
  };
  const ready = new Promise<void>((resolve) => { bridge.oninitialized = () => resolve(); });
  await bridge.connect(new PostMessageTransport(frame.contentWindow!, frame.contentWindow!));
  frame.srcdoc = html;
  await ready;
  await bridge.sendToolInput({ arguments: args });
  await bridge.sendToolResult(result);
};
