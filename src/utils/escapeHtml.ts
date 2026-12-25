const REPLACEMENTS: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Makes a text safe to put into HTML that is built as a string. React escapes
 * what it renders, but not what goes through document.write or innerHTML.
 */
export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => REPLACEMENTS[character]);
