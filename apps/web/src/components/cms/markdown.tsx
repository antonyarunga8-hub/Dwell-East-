import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { isSafeHref } from '@dwell-east/domain';

/**
 * Minimal, safe markdown renderer for CMS rich text: paragraphs, ## / ### headings, - lists, **bold**, *italic* and
 * [links](href). Output is React elements only — HTML in the source is shown as text, never interpreted.
 */
export function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, i) => {
        const t = block.trim();
        if (t.startsWith('### ')) return <h3 key={i}>{inline(t.slice(4))}</h3>;
        if (t.startsWith('## ')) return <h2 key={i}>{inline(t.slice(3))}</h2>;
        if (/^[-*] /.test(t)) return <ul key={i}>{t.split('\n').map((l, j) => <li key={j}>{inline(l.replace(/^[-*] /, ''))}</li>)}</ul>;
        return <p key={i}>{t.split('\n').map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>;
      })}
    </>
  );
}

export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[(.+?)\]\((.+?)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>);
    else if (m[2]) out.push(<em key={k++}>{m[2]}</em>);
    else if (m[3] && m[4]) out.push(isSafeHref(m[4]) ? <Link key={k++} href={m[4]}>{m[3]}</Link> : m[3]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
