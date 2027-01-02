/** Builds elements with textContent only. Listing text comes from outside, so it must never be parsed as HTML. */
type Attrs = Record<string, string | boolean | null | undefined>;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, attrs: Attrs = {}, ...children: (Node | string | null | false | undefined)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.filter((c): c is Node | string => Boolean(c)));
  return node;
}

/** Only web links may become href values. */
export const webUrl = (url: string | null): string | null => (url && /^https?:\/\//i.test(url) ? url : null);

export const telHref = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `tel:+1${digits}` : `tel:${digits}`;
};
