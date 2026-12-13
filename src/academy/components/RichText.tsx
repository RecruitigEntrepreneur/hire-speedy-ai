import { Fragment, ReactNode } from 'react';

/** Mini-Format der Lerntexte: Absätze, „## Überschrift“, „- Punkt“, **fett**. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <Fragment key={i}>{part}</Fragment>,
  );
}

/** Reiner Text ohne Formatzeichen, z. B. zum Vorlesen. */
export function plainText(text: string): string {
  return text.replace(/\r/g, '').replace(/^## /gm, '').replace(/^- /gm, '').replace(/\*\*/g, '');
}

export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={`ak-lesetext grid gap-4 ${className}`}>
      {blocks.map((block, bi) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const nodes: ReactNode[] = [];
        let list: string[] = [];
        const flush = () => {
          if (list.length) {
            nodes.push(<ul key={`ul-${nodes.length}`}>{list.map((li, i) => <li key={i}>{inline(li)}</li>)}</ul>);
            list = [];
          }
        };
        lines.forEach((line, li) => {
          if (line.startsWith('## ')) { flush(); nodes.push(<h3 key={`h-${li}`}>{line.slice(3)}</h3>); }
          else if (line.startsWith('- ')) list.push(line.slice(2));
          else { flush(); nodes.push(<p key={`p-${li}`}>{inline(line)}</p>); }
        });
        flush();
        return <Fragment key={bi}>{nodes}</Fragment>;
      })}
    </div>
  );
}
