import type { ReactNode } from 'react';

type Token = { type: 'text' | 'bold' | 'italic' | 'code'; value: string };

/** Tiny inline markdown tokenizer: **bold**, *italic*, `code` and ``code with ` backticks``. */
export function tokenizeInline(text: string): Token[] {
  const tokens: Token[] = [];
  let buf = '';
  let i = 0;
  const flush = () => {
    if (buf) {
      tokens.push({ type: 'text', value: buf });
      buf = '';
    }
  };

  while (i < text.length) {
    if (text[i] === '`') {
      let n = 0;
      while (text[i + n] === '`') n++;
      const fence = '`'.repeat(n);
      const end = text.indexOf(fence, i + n);
      if (end !== -1) {
        flush();
        let content = text.slice(i + n, end);
        if (n > 1) content = content.replace(/^ | $/g, '');
        tokens.push({ type: 'code', value: content });
        i = end + n;
        continue;
      }
    }
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end > i + 2) {
        flush();
        tokens.push({ type: 'bold', value: text.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i + 1 && text[i + 1] !== ' ') {
        flush();
        tokens.push({ type: 'italic', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    buf += text[i];
    i++;
  }
  flush();
  return tokens;
}

function renderTokens(tokens: Token[]): ReactNode[] {
  return tokens.map((t, idx) => {
    if (t.type === 'bold') return <strong key={idx}>{renderTokens(tokenizeInline(t.value))}</strong>;
    if (t.type === 'italic') return <em key={idx}>{renderTokens(tokenizeInline(t.value))}</em>;
    if (t.type === 'code')
      return (
        <code key={idx} className="inline-code">
          {t.value}
        </code>
      );
    return <span key={idx}>{t.value}</span>;
  });
}

export function RichText({ text }: { text: string }) {
  return <>{renderTokens(tokenizeInline(text))}</>;
}
