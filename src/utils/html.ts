import DOMPurify from 'dompurify';

export function sanitize(html: string): string {
  return DOMPurify.sanitize(html, {
    ADD_ATTR: ['target', 'rel'],
    FORBID_TAGS: ['style', 'script', 'iframe', 'form', 'input'],
  });
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Plain text → paragraph HTML (used when converting a contribution into an article) */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function htmlToText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('br, p, div, h1, h2, h3, h4, li, blockquote').forEach((el) => {
    el.append(' ');
  });
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function makeExcerpt(html: string, max = 120): string {
  const text = htmlToText(html);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** True when the HTML has no visible text and no image (e.g. an emptied editor's "<p><br></p>") */
export function isBlankHtml(html: string): boolean {
  if (!html) return true;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return !doc.body.textContent?.trim() && !doc.body.querySelector('img');
}

const PASTE_TAGS = [
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'h2', 'h3', 'blockquote',
];
const PASTE_IMAGE_TAGS = ['img', 'figure', 'figcaption'];

/** Strip external formatting on paste (Word, Google Docs, etc.), keeping only basic structure */
export function cleanPastedHtml(html: string, images = true): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: images ? [...PASTE_TAGS, ...PASTE_IMAGE_TAGS] : PASTE_TAGS,
    ALLOWED_ATTR: images ? ['href', 'src', 'alt'] : ['href'],
  });
}
