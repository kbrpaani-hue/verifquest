import { Lightbulb, AlertTriangle, KeyRound, Info, CheckCircle2 } from 'lucide-react';
import type { Block } from '../types';
import { RichText } from './RichText';
import { CodeBlock } from './CodeBlock';

const CALLOUT_META = {
  tip: { icon: Lightbulb, label: 'Tip' },
  warn: { icon: AlertTriangle, label: 'Watch out' },
  key: { icon: KeyRound, label: 'Key idea' },
  info: { icon: Info, label: 'Note' },
  success: { icon: CheckCircle2, label: 'Nice' },
} as const;

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="lesson-blocks">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h':
            return (
              <h2 key={i} className="block-h" id={`sec-${i}`}>
                {b.text}
              </h2>
            );
          case 'p':
            return (
              <p key={i} className="block-p">
                <RichText text={b.text} />
              </p>
            );
          case 'list':
            return b.ordered ? (
              <ol key={i} className="block-list ordered">
                {b.items.map((item, j) => (
                  <li key={j}>
                    <RichText text={item} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul key={i} className="block-list">
                {b.items.map((item, j) => (
                  <li key={j}>
                    <RichText text={item} />
                  </li>
                ))}
              </ul>
            );
          case 'code':
            return <CodeBlock key={i} code={b.code} lang={b.lang} title={b.title} />;
          case 'table':
            return (
              <div key={i} className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      {b.headers.map((h, j) => (
                        <th key={j}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c}>
                            <RichText text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'callout': {
            const meta = CALLOUT_META[b.variant];
            const Icon = meta.icon;
            return (
              <div key={i} className={`callout callout-${b.variant}`}>
                <div className="callout-icon">
                  <Icon size={18} />
                </div>
                <div className="callout-body">
                  <div className="callout-title">{b.title ?? meta.label}</div>
                  <div className="callout-text">
                    <RichText text={b.text} />
                  </div>
                </div>
              </div>
            );
          }
          case 'compare':
            return (
              <div key={i} className="compare-grid">
                <div className="compare-col">
                  <div className="compare-title">{b.leftTitle}</div>
                  <ul>
                    {b.left.map((item, j) => (
                      <li key={j}>
                        <RichText text={item} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="compare-col">
                  <div className="compare-title">{b.rightTitle}</div>
                  <ul>
                    {b.right.map((item, j) => (
                      <li key={j}>
                        <RichText text={item} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
        }
      })}
    </div>
  );
}
