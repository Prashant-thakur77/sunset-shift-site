/** Escapes text for use inside SVG or HTML markup. */
export function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Escapes journal text and sets `backtick` spans as inline code. */
export function prose(value: string): string {
  return esc(value).replace(/`([^`]+)`/g, "<code>$1</code>");
}
