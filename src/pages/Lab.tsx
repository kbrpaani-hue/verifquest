import { useMemo, useState } from 'react';
import {
  Binary,
  Cpu,
  Code2,
  Copy,
  Check,
  Search,
  ExternalLink,
  Shuffle,
  Dices,
  Calculator,
} from 'lucide-react';
import type { Snippet } from '../types';
import {
  GATES,
  GATE_EXPR,
  evaluateGate,
  convertBase,
  padBinary,
  groupBits,
  type GateId,
  type BaseId,
} from '../lib/logic';
import { SNIPPETS } from '../data';
import { CodeBlock } from '../components/CodeBlock';
import { copyText } from '../lib/native';

type LabTab = 'gates' | 'base' | 'snippets';

export function Lab({ tab }: { tab: string }) {
  const active: LabTab = tab === 'base' || tab === 'snippets' ? tab : 'gates';
  return (
    <div className="page lab-page">
      <div className="seg-tabs" role="tablist" aria-label="Lab tools">
        <a
          href="#/lab?tab=gates"
          className={`seg-tab${active === 'gates' ? ' active' : ''}`}
          role="tab"
          aria-selected={active === 'gates'}
        >
          <Cpu size={16} /> Logic Gates
        </a>
        <a
          href="#/lab?tab=base"
          className={`seg-tab${active === 'base' ? ' active' : ''}`}
          role="tab"
          aria-selected={active === 'base'}
        >
          <Binary size={16} /> Base Converter
        </a>
        <a
          href="#/lab?tab=snippets"
          className={`seg-tab${active === 'snippets' ? ' active' : ''}`}
          role="tab"
          aria-selected={active === 'snippets'}
        >
          <Code2 size={16} /> Verilog Snippets
        </a>
      </div>

      {active === 'gates' && <GateExplorer />}
      {active === 'base' && <BaseConverter />}
      {active === 'snippets' && <SnippetLibrary />}
    </div>
  );
}

/* ─────────────────────────── Gate explorer ─────────────────────────── */

const GATE_HINT: Record<GateId, string> = {
  AND: 'Output is 1 only when both A and B are 1. Think of two switches in series.',
  OR: 'Output is 1 when at least one input is 1. Think of two switches in parallel.',
  NOT: 'The inverter flips its single input: 0 becomes 1 and 1 becomes 0.',
  NAND: 'AND followed by NOT. Output is 0 only when both inputs are 1.',
  NOR: 'OR followed by NOT. Output is 1 only when both inputs are 0.',
  XOR: 'Output is 1 when the inputs are different. This is the sum bit of a half adder.',
  XNOR: 'Output is 1 when the inputs are the same — an equality detector.',
};

interface GateShape {
  d: string[];
  bubble?: number;
  outX: number;
  single?: boolean;
}

const SHAPES: Record<GateId, GateShape> = {
  AND: { d: ['M30 22 H58 A28 28 0 0 1 58 78 H30 Z'], outX: 86 },
  NAND: { d: ['M30 22 H58 A28 28 0 0 1 58 78 H30 Z'], bubble: 91.5, outX: 97 },
  OR: { d: ['M30 22 Q62 22 88 50 Q62 78 30 78 Q46 50 30 22 Z'], outX: 88 },
  NOR: {
    d: ['M30 22 Q62 22 88 50 Q62 78 30 78 Q46 50 30 22 Z'],
    bubble: 93.5,
    outX: 99,
  },
  XOR: {
    d: ['M38 22 Q70 22 96 50 Q70 78 38 78 Q54 50 38 22 Z', 'M24 22 Q40 50 24 78'],
    outX: 96,
  },
  XNOR: {
    d: ['M38 22 Q70 22 96 50 Q70 78 38 78 Q54 50 38 22 Z', 'M24 22 Q40 50 24 78'],
    bubble: 101.5,
    outX: 107,
  },
  NOT: { d: ['M38 24 L88 50 L38 76 Z'], bubble: 93.5, outX: 99, single: true },
};

function GateSymbol({ gate, a, b, y }: { gate: GateId; a: number; b: number; y: number }) {
  const shape = SHAPES[gate];
  const wire = (v: number) => (v ? 'var(--wire-on)' : 'var(--wire-off)');
  return (
    <svg
      className="gate-svg"
      viewBox="0 0 150 100"
      role="img"
      aria-label={`${gate} gate symbol with A=${a}${shape.single ? '' : `, B=${b}`}, output Y=${y}`}
    >
      {/* wires */}
      {shape.single ? (
        <line x1="6" y1="50" x2="40" y2="50" stroke={wire(a)} strokeWidth="3" strokeLinecap="round" />
      ) : (
        <>
          <line x1="6" y1="36" x2="44" y2="36" stroke={wire(a)} strokeWidth="3" strokeLinecap="round" />
          <line x1="6" y1="64" x2="44" y2="64" stroke={wire(b)} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      <line
        x1={shape.outX}
        y1="50"
        x2="144"
        y2="50"
        stroke={wire(y)}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* body */}
      {shape.d.map((d, i) => (
        <path key={i} d={d} className="gate-body" strokeWidth="3" strokeLinejoin="round" />
      ))}
      {shape.bubble !== undefined && (
        <circle cx={shape.bubble} cy="50" r="5.5" className="gate-body" strokeWidth="3" />
      )}
      {/* terminal labels */}
      <text x="8" y={shape.single ? 42 : 28} className="gate-label">
        A
      </text>
      {!shape.single && (
        <text x="8" y="82" className="gate-label">
          B
        </text>
      )}
      <text x="132" y="40" className="gate-label">
        Y
      </text>
      {/* value badges */}
      <g>
        <circle
          cx={shape.single ? 14 : 14}
          cy={shape.single ? 50 : 36}
          r="8.5"
          fill={wire(a)}
        />
        <text
          x="14"
          y={shape.single ? 54 : 40}
          textAnchor="middle"
          className="gate-val"
        >
          {a}
        </text>
        {!shape.single && (
          <>
            <circle cx="14" cy="64" r="8.5" fill={wire(b)} />
            <text x="14" y="68" textAnchor="middle" className="gate-val">
              {b}
            </text>
          </>
        )}
        <circle cx="136" cy="50" r="8.5" fill={wire(y)} />
        <text x="136" y="54" textAnchor="middle" className="gate-val">
          {y}
        </text>
      </g>
    </svg>
  );
}

function BitToggle({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: 0 | 1;
  onChange: (v: 0 | 1) => void;
  disabled?: boolean;
}) {
  return (
    <div className={`bit-toggle${disabled ? ' disabled' : ''}`}>
      <span className="bit-toggle-label">{label}</span>
      <div className="bit-toggle-btns" role="group" aria-label={`Input ${label}`}>
        <button
          type="button"
          className={value === 0 ? 'on zero' : ''}
          onClick={() => onChange(0)}
          disabled={disabled}
          aria-pressed={value === 0}
        >
          0
        </button>
        <button
          type="button"
          className={value === 1 ? 'on one' : ''}
          onClick={() => onChange(1)}
          disabled={disabled}
          aria-pressed={value === 1}
        >
          1
        </button>
      </div>
    </div>
  );
}

function GateExplorer() {
  const [gate, setGate] = useState<GateId>('AND');
  const [a, setA] = useState<0 | 1>(0);
  const [b, setB] = useState<0 | 1>(1);

  const single = SHAPES[gate].single === true;
  const y = evaluateGate(gate, a, b);
  const rows: Array<{ a: 0 | 1; b: 0 | 1; y: number }> = single
    ? ([0, 1] as const).map((v) => ({ a: v, b: 0, y: evaluateGate(gate, v, 0) }))
    : ([0, 1] as const).flatMap((av) =>
        ([0, 1] as const).map((bv) => ({ a: av, b: bv, y: evaluateGate(gate, av, bv) })),
      );

  return (
    <div className="lab-grid gates-grid">
      <section className="card gate-panel">
        <div className="card-head">
          <div>
            <h3 className="card-title">Gate Explorer</h3>
            <p className="card-sub">
              Pick a gate, flip the inputs, and watch the output and truth table update live.
            </p>
          </div>
          <span className="badge badge-primary">{GATE_EXPR[gate]}</span>
        </div>

        <div className="gate-chips" role="tablist" aria-label="Choose a logic gate">
          {GATES.map((g) => (
            <button
              key={g}
              type="button"
              className={`chip${gate === g ? ' chip-active' : ''}`}
              onClick={() => setGate(g)}
              aria-pressed={gate === g}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="gate-stage">
          <GateSymbol gate={gate} a={a} b={single ? 0 : b} y={y} />
        </div>

        <div className="gate-controls">
          <BitToggle label="A" value={a} onChange={setA} />
          <BitToggle label="B" value={b} onChange={setB} disabled={single} />
          <div className={`gate-output${y ? ' high' : ''}`}>
            <span className="gate-output-label">Output Y</span>
            <strong>{y}</strong>
          </div>
        </div>

        <p className="gate-hint">{GATE_HINT[gate]}</p>
      </section>

      <section className="card truth-panel">
        <div className="card-head">
          <div>
            <h3 className="card-title">Truth table</h3>
            <p className="card-sub">Click any row to load those inputs.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table truth-table">
            <thead>
              <tr>
                <th>A</th>
                {!single && <th>B</th>}
                <th>Y = {gate}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const active = r.a === a && (single || r.b === b);
                return (
                  <tr
                    key={`${r.a}-${r.b}`}
                    className={`truth-row${active ? ' active' : ''}`}
                    onClick={() => {
                      setA(r.a);
                      if (!single) setB(r.b);
                    }}
                  >
                    <td>
                      <span className={`bit-pill${r.a ? ' one' : ''}`}>{r.a}</span>
                    </td>
                    {!single && (
                      <td>
                        <span className={`bit-pill${r.b ? ' one' : ''}`}>{r.b}</span>
                      </td>
                    )}
                    <td>
                      <span className={`bit-pill out${r.y ? ' one' : ''}`}>{r.y}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="gate-legend">
          <h4 className="mini-title">How to read it</h4>
          <ul className="block-list">
            <li>
              A <strong>truth table</strong> lists every input combination and the output it produces. A gate with{' '}
              <em>n</em> inputs has 2<sup>n</sup> rows.
            </li>
            <li>
              The little circle on a gate output means <strong>invert</strong>: NAND = AND + NOT, NOR = OR + NOT,
              XNOR = XOR + NOT.
            </li>
            <li>
              <strong>AND, OR, NOT</strong> are functionally complete — any circuit can be built from just those.
              NAND alone is universal too.
            </li>
          </ul>
          <div className="gate-tip">
            <Calculator size={15} />{' '}
            <span>
              Try building a half adder: XOR gives <strong>Sum</strong>, AND gives <strong>Carry</strong>.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ─────────────────────────── Base converter ─────────────────────────── */

const BASE_META: Record<BaseId, { label: string; name: string; placeholder: string }> = {
  bin: { label: 'BIN', name: 'Binary', placeholder: '1010 1100' },
  oct: { label: 'OCT', name: 'Octal', placeholder: '254' },
  dec: { label: 'DEC', name: 'Decimal', placeholder: '172' },
  hex: { label: 'HEX', name: 'Hexadecimal', placeholder: 'AC' },
};

function BaseConverter() {
  const [from, setFrom] = useState<BaseId>('dec');
  const [input, setInput] = useState('172');
  const [copied, setCopied] = useState<BaseId | null>(null);

  const cleaned = input.replace(/[\s_,]/g, '');
  const result = useMemo(() => convertBase(cleaned, from), [cleaned, from]);
  const hasInput = cleaned.length > 0;

  function changeBase(next: BaseId) {
    if (result) setInput(result[next]);
    setFrom(next);
  }

  function load(value: string, base: BaseId) {
    setFrom(base);
    setInput(value);
  }

  function randomize() {
    const n = Math.floor(Math.random() * 256);
    setFrom('dec');
    setInput(String(n));
  }

  async function copyValue(base: BaseId, value: string) {
    if (!(await copyText(value))) return; // clipboard blocked — the value stays selectable
    setCopied(base);
    window.setTimeout(() => setCopied((c) => (c === base ? null : c)), 1400);
  }

  const binary = result?.bin ?? '';
  const padded = binary ? padBinary(binary, 8) : '';
  const nibbles = binary ? groupBits(binary, 4) : '';

  return (
    <div className="lab-grid base-grid">
      <section className="card base-panel">
        <div className="card-head">
          <div>
            <h3 className="card-title">Number Base Converter</h3>
            <p className="card-sub">
              Type in any base and see all four at once. Spaces, commas and underscores are ignored.
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={randomize}>
            <Dices size={15} /> Random byte
          </button>
        </div>

        <div className="base-input-row">
          <div className="base-field">
            <label htmlFor="base-from">From base</label>
            <select
              id="base-from"
              value={from}
              onChange={(e) => changeBase(e.target.value as BaseId)}
            >
              {(Object.keys(BASE_META) as BaseId[]).map((b) => (
                <option key={b} value={b}>
                  {BASE_META[b].name} ({b === 'bin' ? '2' : b === 'oct' ? '8' : b === 'dec' ? '10' : '16'})
                </option>
              ))}
            </select>
          </div>
          <div className="base-field grow">
            <label htmlFor="base-value">Value</label>
            <input
              id="base-value"
              type="text"
              inputMode={from === 'dec' ? 'numeric' : 'text'}
              spellCheck={false}
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={BASE_META[from].placeholder}
              className={hasInput && !result ? 'invalid' : ''}
              aria-invalid={hasInput && !result}
            />
          </div>
        </div>

        {hasInput && !result && (
          <div className="base-error" role="alert">
            That is not a valid {BASE_META[from].name.toLowerCase()} number.{' '}
            {from === 'bin'
              ? 'Binary uses only 0 and 1.'
              : from === 'oct'
                ? 'Octal uses digits 0–7.'
                : from === 'dec'
                  ? 'Decimal uses digits 0–9.'
                  : 'Hexadecimal uses digits 0–9 and letters A–F.'}
          </div>
        )}

        <div className="base-presets">
          <span className="muted small">Try:</span>
          {(
            [
              ['42', 'dec'],
              ['FF', 'hex'],
              ['1010 1100', 'bin'],
              ['755', 'oct'],
              ['4095', 'dec'],
            ] as Array<[string, BaseId]>
          ).map(([v, b]) => (
            <button key={`${v}-${b}`} type="button" className="link-chip" onClick={() => load(v, b)}>
              {v} <span className="muted">{BASE_META[b].label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card base-results">
        <div className="card-head">
          <div>
            <h3 className="card-title">All bases</h3>
            <p className="card-sub">Click the copy icon to grab any value.</p>
          </div>
        </div>
        <div className="base-outputs">
          {(Object.keys(BASE_META) as BaseId[]).map((b) => {
            const meta = BASE_META[b];
            const value = result ? result[b] : '';
            const isActive = from === b;
            return (
              <div key={b} className={`base-out${isActive ? ' active' : ''}`}>
                <div className="base-out-head">
                  <span className="base-out-label">
                    {meta.label} <span className="muted">· base {b === 'bin' ? 2 : b === 'oct' ? 8 : b === 'dec' ? 10 : 16}</span>
                  </span>
                  <button
                    type="button"
                    className="icon-btn tiny"
                    disabled={!value}
                    onClick={() => value && copyValue(b, value)}
                    aria-label={`Copy ${meta.name} value`}
                  >
                    {copied === b ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <div className="base-out-value">{value ? groupBase(value, b) : '—'}</div>
              </div>
            );
          })}
        </div>
        <div className="gate-legend">
          <h4 className="mini-title">Quick conversion recipes</h4>
          <ul className="block-list">
            <li>
              <strong>Binary → hex:</strong> group bits in fours from the right, then map each group. <code className="inline-code">1010 1100</code> → <code className="inline-code">AC</code>.
            </li>
            <li>
              <strong>Hex → binary:</strong> replace each hex digit with 4 bits. <code className="inline-code">F</code> → <code className="inline-code">1111</code>, <code className="inline-code">A</code> → <code className="inline-code">1010</code>.
            </li>
            <li>
              <strong>Binary → decimal:</strong> add the place values where a 1 appears (128, 64, 32, 16, 8, 4, 2, 1).
            </li>
          </ul>
        </div>
      </section>

      {result && (
        <section className="card base-bits-panel">
          <div className="bits-head">
            <h3 className="card-title">
              <Binary size={18} /> Bit view
            </h3>
            <span className="muted small">
              {result.bin.length} significant bit{result.bin.length === 1 ? '' : 's'} · zero-padded to {padded.length}
            </span>
          </div>
          <div className="bits-strip" aria-label={`Binary ${padded}`}>
            {padded.split('').map((bit, i, arr) => {
              const remaining = arr.length - 1 - i;
              return (
                <div key={i} className={`bit-cell${bit === '1' ? ' one' : ''}`}>
                  <span className="bit-value">{bit}</span>
                  <span className="bit-weight">{remaining < 16 ? 2 ** remaining : `2^${remaining}`}</span>
                </div>
              );
            })}
          </div>
          <div className="bits-foot">
            <span>
              Grouped in nibbles: <code className="inline-code">{nibbles}</code>
            </span>
            <span>
              Bit weight = the decimal value of that position when the bit is 1.
            </span>
          </div>
        </section>
      )}
    </div>
  );
}

/** Add thin grouping spaces for readability without changing digits. */
function groupBase(value: string, base: BaseId): string {
  if (base === 'bin') return groupBits(value, 4);
  if (base === 'hex') return value.replace(/(.{4})(?=.)/g, '$1 ');
  if (base === 'dec') return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return value;
}

/* ─────────────────────────── Snippets ─────────────────────────── */

function SnippetLibrary() {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');

  const tags = useMemo(() => {
    const set = new Set<string>();
    SNIPPETS.forEach((s) => s.tags.forEach((t) => set.add(t)));
    return ['All', ...set];
  }, []);

  const filtered: Snippet[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SNIPPETS.filter((s) => {
      if (tag !== 'All' && !s.tags.includes(tag)) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q)) ||
        s.code.toLowerCase().includes(q)
      );
    });
  }, [query, tag]);

  return (
    <div className="snippets-wrap">
      <section className="card snippets-hero">
        <div className="snippets-hero-main">
          <div className="lessons-summary-icon">
            <Code2 size={22} />
          </div>
          <div>
            <h2 className="lessons-summary-title">Verilog &amp; SystemVerilog Snippets</h2>
            <p className="card-sub">
              {SNIPPETS.length} copy-ready building blocks — a half adder with a self-checking testbench, flip-flops,
              FSMs, constrained-random classes, SVA and a minimal UVM test. Copy, paste, simulate.
            </p>
          </div>
        </div>
        <a
          className="btn btn-primary"
          href="https://www.edaplayground.com/"
          target="_blank"
          rel="noreferrer noopener"
        >
          Open EDA Playground <ExternalLink size={15} />
        </a>
      </section>

      <div className="snippet-toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="search"
            placeholder="Search snippets, tags or code…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search snippets"
          />
        </div>
        <div className="chip-row">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip${tag === t ? ' chip-active' : ''}`}
              onClick={() => setTag(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="snippet-list">
        {filtered.map((s) => (
          <article key={s.id} className="card snippet-card">
            <div className="snippet-card-head">
              <div>
                <h3 className="snippet-title">{s.title}</h3>
                <p className="snippet-desc">{s.description}</p>
              </div>
              <div className="chip-row snippet-tags">
                {s.tags.map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <CodeBlock code={s.code} lang={s.lang} title={s.title} />
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="card empty-state">
          <Shuffle size={22} />
          <h3>No snippets match “{query}”</h3>
          <p className="muted">Try a different search term or clear the filters.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery('');
              setTag('All');
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
