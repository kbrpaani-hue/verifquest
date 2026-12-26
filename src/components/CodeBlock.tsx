import { useMemo, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../lib/native';

const KEYWORDS = new Set([
  'module', 'endmodule', 'input', 'output', 'inout', 'logic', 'wire', 'reg', 'bit', 'byte',
  'shortint', 'int', 'longint', 'integer', 'real', 'string', 'void', 'always', 'always_comb',
  'always_ff', 'always_latch', 'assign', 'initial', 'begin', 'end', 'if', 'else', 'case', 'casex',
  'casez', 'endcase', 'default', 'for', 'foreach', 'while', 'repeat', 'forever', 'do', 'task',
  'endtask', 'function', 'endfunction', 'class', 'endclass', 'extends', 'virtual', 'new', 'return',
  'typedef', 'enum', 'struct', 'packed', 'union', 'rand', 'randc', 'constraint', 'solve', 'before',
  'inside', 'dist', 'with', 'covergroup', 'endgroup', 'coverpoint', 'cross', 'bins', 'ignore_bins',
  'illegal_bins', 'property', 'endproperty', 'sequence', 'endsequence', 'assert', 'assume', 'cover',
  'disable', 'iff', 'posedge', 'negedge', 'interface', 'endinterface', 'clocking', 'endclocking',
  'modport', 'package', 'endpackage', 'import', 'export', 'parameter', 'localparam', 'generate',
  'endgenerate', 'static', 'local', 'protected', 'super', 'this', 'null', 'signed', 'unsigned',
  'automatic', 'type', 'ref', 'const', 'unique', 'priority', 'wait', 'edge', 'fork', 'join',
  'join_any', 'join_none', 'program', 'endprogram', 'bind', 'final', 'strong', 'weak', 'throughout',
  'within', 'intersect', 'first_match', 'time', 'realtime', 'tri', 'wand', 'wor', 'specify',
  'endspecify', 'primitive', 'endprimitive', 'macromodule', 'context', 'pure', 'extern', 'constraint_mode',
]);

const TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|`[A-Za-z_]\w*|\b\d+'[bBdDhHoO][0-9a-fA-FxXzZ_]+|\b\d+(?:\.\d+)?(?:ns|ps|us|ms)?\b|\$[A-Za-z_]\w*|\b[A-Za-z_]\w*\b)/g;

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  const re = new RegExp(TOKEN_RE.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const tok = m[0];
    let cls = '';
    if (tok.startsWith('//') || tok.startsWith('/*')) cls = 'tok-com';
    else if (tok.startsWith('"')) cls = 'tok-str';
    else if (tok.startsWith('`')) cls = 'tok-pre';
    else if (tok.startsWith('$')) cls = 'tok-sys';
    else if (/^[0-9]/.test(tok)) cls = 'tok-num';
    else if (KEYWORDS.has(tok)) cls = 'tok-kw';
    if (cls) {
      out.push(
        <span key={key++} className={cls}>
          {tok}
        </span>,
      );
    } else {
      out.push(tok);
    }
    last = m.index + tok.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function CodeBlock({
  code,
  lang = 'systemverilog',
  title,
}: {
  code: string;
  lang?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const nodes = useMemo(() => highlight(code), [code]);

  async function copy() {
    const ok = await copyText(code);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="code-block">
      <div className="code-head">
        <div className="code-head-left">
          <span className="code-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="code-title">{title ?? lang}</span>
        </div>
        <button type="button" className="code-copy" onClick={copy} aria-label="Copy code">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {/* tabIndex lets keyboard users scroll long lines inside the code block. */}
      <pre className="code-pre" tabIndex={0}>
        <code>{nodes}</code>
      </pre>
    </div>
  );
}
