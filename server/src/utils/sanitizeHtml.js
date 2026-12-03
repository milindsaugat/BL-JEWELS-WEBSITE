// Strip executable tags, attributes, and scriptable URL schemes while preserving editorial markup
export const sanitizeEditorialHtml = (html = '') =>
  String(html)
    .replace(/<\s*(script|iframe|object|embed|style|link|meta|svg|math|base|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|style|link|meta|svg|math|base|form)[^>]*\/?>/gi, '')
    .replace(/\s(?:on[a-z]+|srcdoc|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi, '$1=$2#$2')
    .replace(/(href|src)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi, '$1="#"');
