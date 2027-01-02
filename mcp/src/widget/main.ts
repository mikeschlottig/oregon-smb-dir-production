/** Result cards shown inside assistants (MCP Apps). Built into one HTML file by scripts/build-widget.mjs. */
import { App, applyDocumentTheme } from '@modelcontextprotocol/ext-apps';
import { MAX_COMPARE, type Business, type CompareResult, type FindResult } from '../contracts/directory';
import { businessCard } from '../ui/business-card';
import { compareTable } from '../ui/compare-table';
import { el, webUrl } from '../ui/dom';
import { ratingsAsOf, resultHeading } from '../ui/labels';
import './widget.css';

type ToolResult = Parameters<NonNullable<App['ontoolresult']>>[0];

const root = document.querySelector<HTMLElement>('#root')!;
const app = new App({ name: 'oregonsmbdirectory-cards', version: '1.0.0' });

const button = (label: string, onClick: () => void, attrs: Record<string, string> = {}) => {
  const node = el('button', { type: 'button', class: 'btn', ...attrs }, label);
  node.addEventListener('click', onClick);
  return node;
};
const notes = (list: Business[], order?: string) =>
  el('p', { class: 'note' }, [ratingsAsOf(list), order, 'Links open the business’s page on oregonsmbdirectory.com.'].filter(Boolean).join(' '));

function showResults(r: FindResult) {
  const picks = new Set<string>();
  const status = el('p', { class: 'status', role: 'status' });
  const compare = button('Compare', () => void openCompare([...picks], r, status), { class: 'btn btn--primary' });
  compare.hidden = true;

  const cards = r.results.map((b) => {
    const pick = button('Compare', () => {
      status.textContent = '';
      if (picks.has(b.id)) picks.delete(b.id);
      else if (picks.size < MAX_COMPARE) picks.add(b.id);
      else status.textContent = `You can compare ${MAX_COMPARE} at a time.`;
      pick.setAttribute('aria-pressed', String(picks.has(b.id)));
      compare.hidden = picks.size < 2;
      compare.textContent = `Compare ${picks.size} businesses`;
    }, { 'aria-pressed': 'false', 'aria-label': `Compare ${b.name}` });
    return el('li', {}, businessCard(b, r.results.length > 1 ? pick : undefined));
  });

  const page = webUrl(r.pageUrl);
  root.replaceChildren(
    el('h2', {}, resultHeading(r)), el('ol', { class: 'results' }, ...cards), status,
    el('div', { class: 'actions' }, compare, page && el('a', { class: 'btn', href: page }, `All ${r.place.label} listings on the website`)),
    ...(r.results.length ? [notes(r.results, r.orderNote)] : []));
}

async function openCompare(ids: string[], from: FindResult, status: HTMLElement) {
  status.textContent = 'Loading…';
  try {
    const result = await app.callServerTool({ name: 'compare_businesses', arguments: { ids } });
    if (result.isError || !result.structuredContent) throw new Error('compare failed');
    showCompare(result.structuredContent as CompareResult, () => showResults(from));
  } catch {
    status.textContent = 'Could not compare those right now. Please try again.';
  }
}

function showCompare(r: CompareResult, back?: () => void) {
  root.replaceChildren(
    el('h2', { tabindex: '-1' }, 'Compare businesses'), compareTable(r.businesses),
    ...(back ? [el('div', { class: 'actions' }, button('Back to results', back))] : []), notes(r.businesses));
  if (back) root.querySelector<HTMLElement>('h2')?.focus();
}

function showBusiness(b: Business) {
  const site = webUrl(b.website);
  root.replaceChildren(businessCard(b, site ? el('a', { class: 'btn', href: site, 'aria-label': `Visit website of ${b.name}` }, 'Visit website') : undefined),
    ...(b.address ? [el('p', { class: 'note' }, `Address: ${b.address}`)] : []), notes([b]));
}

function render(result: ToolResult) {
  const data = result.structuredContent as Partial<FindResult & CompareResult & Business> | undefined;
  if (result.isError || !data) root.replaceChildren(el('p', {}, 'No listing to show.'));
  else if (data.results) showResults(data as FindResult);
  else if (data.businesses) showCompare(data as CompareResult);
  else if (data.id) showBusiness(data as Business);
}

/* The sandbox blocks normal links, so ask the assistant to open them. If it will not open the phone app, show the number. */
document.addEventListener('click', async (event) => {
  const link = (event.target as Element).closest('a');
  if (!link) return;
  event.preventDefault();
  const refused = await app.openLink({ url: link.href }).then((r) => r.isError, () => true);
  if (refused && !link.nextElementSibling?.matches('.fallback')) {
    link.after(el('span', { class: 'fallback', role: 'status' }, link.protocol === 'tel:' ? `Dial ${link.textContent?.replace(/^Call /, '')}` : link.href));
  }
});

app.ontoolresult = render;
app.onhostcontextchanged = ({ theme }) => { if (theme) applyDocumentTheme(theme); };
applyDocumentTheme(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
await app.connect();
const theme = app.getHostContext()?.theme;
if (theme) applyDocumentTheme(theme);
