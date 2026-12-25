import type { Lesson } from '../../types';

export const LESSONS_PHASE_0_1: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'lab-first-simulation',
    phaseId: 'p0',
    order: 0,
    title: 'Your Lab & First Simulation',
    subtitle: 'What verification engineers do — and how to run your first testbench today',
    minutes: 12,
    tags: ['Orientation', 'Tooling'],
    blocks: [
      {
        type: 'p',
        text: "Welcome to VerifQuest. By the end of this lesson you'll know exactly what a verification engineer does and you'll have simulated real hardware for the first time.",
      },
      { type: 'h', text: 'What a verification engineer actually does' },
      {
        type: 'p',
        text: "Design engineers write **RTL** — the logic of a chip. Verification engineers try to prove that RTL is wrong *before* the chip is manufactured. A bug that escapes to silicon can cost millions of dollars and months of delay, so verification teams are often as large as design teams.",
      },
      {
        type: 'list',
        items: [
          'Read specs and write a **verification plan** (what must be tested).',
          'Build testbenches in **SystemVerilog / UVM** that stimulate the design and check its outputs.',
          'Measure **coverage** and close the holes.',
          'Write **assertions (SVA)** that catch protocol violations cycle by cycle.',
          'Run **regressions**, debug failures with waveforms, and report clear bugs.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'The one-line job description',
        text: 'The design engineer writes the RTL. **You write the testbench that tries to break it.**',
      },
      { type: 'h', text: 'The simulation loop' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Write RTL (the **DUT** — Design Under Test).',
          'Write a **testbench** that drives inputs and checks outputs.',
          'Run a **simulator**.',
          'Read the log and inspect the **waveform**.',
          'Compare actual vs expected behaviour.',
          'If it fails: is it an RTL bug or a testbench bug? Fix it and add a test.',
        ],
      },
      { type: 'h', text: 'Your two labs' },
      {
        type: 'table',
        headers: ['Option', 'Setup', 'Best for'],
        rows: [
          ['EDA Playground', 'Browser at edaplayground.com — free account', 'Zero install, start in 2 minutes, great for SV/UVM'],
          ['Local tools', 'Icarus Verilog + GTKWave (or Verilator)', 'Offline work, bigger projects, faster iteration'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'On EDA Playground',
        text: 'Pick **Icarus Verilog** (or a SystemVerilog simulator), paste the design + testbench, and press **Run**. The log shows `$display` output. You can tick "Open EPWave after run" to see waveforms.',
      },
      { type: 'h', text: 'Your first testbench' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'half_adder_tb.sv',
        code: `module half_adder (
    input  logic a,
    input  logic b,
    output logic sum,
    output logic carry
);
    assign sum   = a ^ b;   // XOR  -> sum bit
    assign carry = a & b;   // AND  -> carry bit
endmodule

module tb_half_adder;
    logic a, b;
    logic sum, carry;

    half_adder dut (.a(a), .b(b), .sum(sum), .carry(carry));

    initial begin
        for (int i = 0; i < 4; i++) begin
            {a, b} = i[1:0];
            #1;                              // let the logic settle
            $display("a=%b b=%b | sum=%b carry=%b", a, b, sum, carry);
            if (sum !== (a ^ b) || carry !== (a & b))
                $error("Mismatch for a=%b b=%b", a, b);
        end
        $display("PASS: half adder verified");
        $finish;
    end
endmodule`,
      },
      {
        type: 'p',
        text: 'The `initial` block runs once at time 0. The loop visits all four input combinations; `#1` advances simulation time by 1 unit so the combinational gates settle before we check; `$display` prints a line; `!==` catches even `X`/`Z` mismatches; `$finish` ends the simulation.',
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Expected output',
        text: '`a=0 b=0 | sum=0 carry=0` … `a=1 b=1 | sum=0 carry=1` followed by `PASS: half adder verified`.',
      },
      { type: 'h', text: 'Habits that make great verification engineers' },
      {
        type: 'list',
        items: [
          '**Read the spec before the code.** Know what "correct" means.',
          '**Be skeptical.** If a test passes instantly, suspect the test before celebrating.',
          '**Automate everything you do twice.**',
          '**Keep runs reproducible.** Log the seed, keep logs and versions.',
          '**Write a short note every day.** Future-you will thank you.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q0-1',
        q: 'In one sentence, what is the main job of a Design Verification (DV) engineer?',
        options: [
          'Write the RTL for the chip',
          'Prove the RTL matches its specification before fabrication',
          'Design the printed circuit board',
          'Run synthesis and place-and-route',
        ],
        answer: 1,
        explain:
          'Design engineers write RTL; DV engineers build testbenches, assertions and coverage to prove the RTL behaves as specified — before expensive silicon is manufactured.',
      },
      {
        id: 'q0-2',
        q: 'Which equation does the half adder use for the carry output?',
        options: ['carry = a ^ b', 'carry = a & b', 'carry = a | b', 'carry = ~a'],
        answer: 1,
        explain: 'Carry is 1 only when both inputs are 1, which is the AND operation. Sum is the XOR.',
      },
      {
        id: 'q0-3',
        q: 'Why is `#1;` placed before `$display` in the testbench?',
        options: [
          'To toggle the clock',
          'To advance simulation time so combinational outputs settle before being checked',
          'To reset the DUT',
          'To end the simulation',
        ],
        answer: 1,
        explain:
          'When inputs change, the gates need a delta cycle to propagate. Advancing time with #1 lets the outputs settle so the printed/checked values are valid.',
      },
      {
        id: 'q0-4',
        q: 'Why use `!==` instead of `!=` when checking outputs in a testbench?',
        options: [
          '`!==` is faster',
          '`!==` treats X/Z as real values, so an unknown output is flagged as a mismatch instead of silently passing',
          'There is no difference',
          '`!==` works only on integers',
        ],
        answer: 1,
        explain:
          'With `!=`, comparing against X/Z yields X, which does not count as true in an if condition, so an unknown output could slip through. `!==` performs a case comparison including X and Z.',
      },
      {
        id: 'q0-5',
        q: 'What does DUT stand for?',
        options: ['Design Under Test', 'Data Unit Table', 'Debug Utility Tool', 'Driver Under Test'],
        answer: 0,
        explain: 'DUT = Design Under Test — the RTL block your testbench is verifying.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'numbers-gates-boolean',
    phaseId: 'p1',
    order: 1,
    title: 'Number Systems, Gates & Boolean Algebra',
    subtitle: 'Binary, hex, logic gates, De Morgan — and the half adder in Verilog',
    minutes: 20,
    tags: ['Foundations', 'Boolean', 'Verilog'],
    blocks: [
      {
        type: 'p',
        text: 'Every digital circuit is built from transistors acting as switches: **ON (1)** or **OFF (0)**. Binary is not optional trivia — two well-separated states give noise immunity and let us pack millions of gates on one chip. So everything, from numbers to signals, is encoded in binary.',
      },
      { type: 'h', text: 'Binary, decimal, octal and hex' },
      {
        type: 'table',
        headers: ['System', 'Base', 'Digits', 'Where you see it'],
        rows: [
          ['Binary', '2', '0, 1', 'Hardware, bit-level thinking'],
          ['Octal', '8', '0–7', 'File permissions, occasional addressing'],
          ['Decimal', '10', '0–9', 'Humans, testbench counters'],
          ['Hexadecimal', '16', '0–9, A–F', 'Addresses, data values in Verilog every day'],
        ],
      },
      {
        type: 'list',
        items: [
          '**Binary → decimal:** sum bit × 2^position. `1011₂ = 8 + 2 + 1 = 11₁₀`.',
          '**Decimal → binary:** divide by 2 repeatedly, read remainders bottom-up. `13 → 1101₂`.',
          '**Binary ↔ hex:** group **4 bits per hex digit**. `1011 1101₂ = BD₁₆`, `2F₁₆ = 0010 1111₂`.',
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Verilog literals',
        text: "`4'b1010` is a 4-bit binary value, `8'hFF` is an 8-bit hex value, `8'd255` is decimal. You'll type these thousands of times.",
      },
      { type: 'h', text: 'Logic gates' },
      {
        type: 'table',
        headers: ['Gate', 'Expression', 'Output for AB = 00, 01, 10, 11'],
        rows: [
          ['AND', 'Y = A · B', '0 0 0 1'],
          ['OR', 'Y = A + B', '0 1 1 1'],
          ['NOT', "Y = A'", '1 0 (single input)'],
          ['NAND', "Y = (A · B)'", '1 1 1 0'],
          ['NOR', "Y = (A + B)'", '1 0 0 0'],
          ['XOR', 'Y = A ⊕ B', '0 1 1 0'],
          ['XNOR', "Y = (A ⊕ B)'", '1 0 0 1'],
        ],
      },
      {
        type: 'list',
        items: [
          '**NAND and NOR are universal** — any circuit can be built from only NANDs (or only NORs). CMOS standard cells are mostly NAND/NOR for this reason.',
          '**XOR = "inputs differ"** — it is the *sum* bit of binary addition.',
          '**XNOR = equality detector.**',
        ],
      },
      { type: 'h', text: 'Boolean algebra rules you will use daily' },
      {
        type: 'table',
        headers: ['Law', 'AND form', 'OR form'],
        rows: [
          ['Identity', 'A · 1 = A', 'A + 0 = A'],
          ['Null', 'A · 0 = 0', 'A + 1 = 1'],
          ['Idempotent', 'A · A = A', 'A + A = A'],
          ['Complement', "A · A' = 0", "A + A' = 1"],
          ['Distributive', 'A(B + C) = AB + AC', 'A + BC = (A + B)(A + C)'],
          ['Absorption', 'A(A + B) = A', 'A + AB = A'],
          ['De Morgan', "(A · B)' = A' + B'", "(A + B)' = A' · B'"],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: "De Morgan's theorem",
        text: "`(A · B)' = A' + B'` and `(A + B)' = A' · B'`. Swap AND ↔ OR and invert every literal. This is how NAND-only and NOR-only designs are derived.",
      },
      {
        type: 'p',
        text: "Example simplification: `Y = A'B + AB = B(A' + A) = B(1) = B`. The circuit collapses to a single wire.",
      },
      { type: 'h', text: 'The half adder' },
      {
        type: 'p',
        text: 'Adding two 1-bit numbers A and B produces a **sum** bit and a **carry** bit:',
      },
      {
        type: 'table',
        headers: ['A', 'B', 'Sum', 'Carry'],
        rows: [
          ['0', '0', '0', '0'],
          ['0', '1', '1', '0'],
          ['1', '0', '1', '0'],
          ['1', '1', '0', '1'],
        ],
      },
      { type: 'p', text: 'So `Sum = A ⊕ B` and `Carry = A · B`. Now describe it in Verilog:' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Dataflow style — equations',
        code: `module half_adder (
    input  logic a,
    input  logic b,
    output logic sum,
    output logic carry
);
    assign sum   = a ^ b;   // XOR
    assign carry = a & b;   // AND
endmodule`,
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Gate-level style — gates',
        code: `module half_adder_gate (
    input  logic a, b,
    output logic sum, carry
);
    xor u1 (sum, a, b);
    and u2 (carry, a, b);
endmodule`,
      },
      { type: 'h', text: 'Verilog operators to memorise now' },
      {
        type: 'list',
        items: [
          '`&` AND, `|` OR, `^` XOR, `~` NOT',
          '`~&` NAND, `~|` NOR, `~^` XNOR',
          '`assign` drives a net continuously — combinational logic',
          '`//` single-line comment, `/* ... */` block comment',
        ],
      },
      { type: 'h', text: 'Practice (write your answers down)' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Convert `45₁₀` to binary and hex.',
          'Convert `1101 0110₂` to decimal and hex.',
          "Prove De Morgan's `(A·B)' = A' + B'` with a truth table.",
          'Realise `Y = A + B` using only NAND gates. (Hint: `A + B = (A\' · B\')`. Push the inversion through with De Morgan.)',
          "Simplify `Y = AB + AB' + A'B`.",
          "Half subtractor: `Diff = A ⊕ B`, `Borrow = A'·B`. Write the Verilog module and a testbench.",
        ],
      },
    ],
    quiz: [
      {
        id: 'q1-1',
        q: 'Convert `45₁₀` to hexadecimal.',
        options: ['2B', '2D', '35', 'D2'],
        answer: 1,
        explain: '45 = 2×16 + 13, and 13 is D in hex, so 45₁₀ = 2D₁₆ (binary 10 1101).',
      },
      {
        id: 'q1-2',
        q: 'Convert `1101 0110₂` to hexadecimal.',
        options: ['D6', 'B6', 'D5', '6D'],
        answer: 0,
        explain: 'Group 4 bits per hex digit: 1101 = D, 0110 = 6 → D6₁₆ (= 214₁₀).',
      },
      {
        id: 'q1-3',
        q: 'Which of these is a universal gate set?',
        options: ['AND and OR', 'NAND alone', 'XOR alone', 'AND and NOT'],
        answer: 1,
        explain: 'NAND (and NOR) alone can implement NOT, AND, OR and therefore any Boolean function.',
      },
      {
        id: 'q1-4',
        q: "Using De Morgan's theorem, `(A + B)'` equals:",
        options: ["A' + B'", "A' · B'", 'A · B', "(A · B)'"],
        answer: 1,
        explain: "De Morgan: invert the operation (OR → AND) and invert each input: (A + B)' = A' · B'.",
      },
      {
        id: 'q1-5',
        q: "Simplify `Y = AB + AB' + A'B`.",
        options: ['A + B', 'AB', 'A', 'B'],
        answer: 0,
        explain: "AB + AB' = A; then A + A'B = (A + A')(A + B) = A + B.",
      },
      {
        id: 'q1-6',
        q: 'An XOR gate outputs 1 when:',
        options: ['Both inputs are 1', 'The inputs are different', 'Both inputs are 0', 'Always'],
        answer: 1,
        explain: 'XOR is the inequality detector: 0⊕0 = 0, 1⊕0 = 1, 0⊕1 = 1, 1⊕1 = 0.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'k-maps-combinational',
    phaseId: 'p1',
    order: 2,
    title: 'K-Maps & Combinational Blocks',
    subtitle: 'Simplify logic by hand, then build adders, multiplexers, decoders and comparators',
    minutes: 22,
    tags: ['Combinational', 'K-map'],
    blocks: [
      { type: 'h', text: 'From truth table to circuit' },
      {
        type: 'p',
        text: 'A truth table is a complete specification of a combinational function. The naive implementation ORs together one minterm (AND of literals) per 1-row — correct but rarely minimal. A **Karnaugh map** (K-map) is a visual way to find the simplest SOP (sum of products) expression.',
      },
      { type: 'h', text: 'K-map rules' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Draw a grid of 2^n cells labelled in **Gray code** order (00, 01, 11, 10) so adjacent cells differ in exactly one bit.',
          'Fill each cell with the output (1, 0, or X for don’t-care) from the truth table.',
          'Group 1s in rectangles of size 1, 2, 4 or 8. Groups may wrap around edges. Make each group **as large as possible**, and reuse 1s freely.',
          'Each group gives one product term: keep variables that are constant within the group (1 → unprimed, 0 → primed) and drop the variables that change.',
          'OR the product terms together. For POS form, group the 0s instead and apply De Morgan.',
          'Don’t-cares (X) can be treated as 1 or 0 — use them to enlarge groups when it helps.',
        ],
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Worked example',
        text: 'For `f(A,B,C) = Σm(0,1,2,3,4,6)`: the group of m0–m3 (A=0) gives `A\'`; the group m0,m2,m4,m6 (C=0) gives `C\'`. So **`f = A\' + C\'`** — two terms instead of six minterms.',
      },
      { type: 'h', text: 'Standard combinational blocks' },
      {
        type: 'table',
        headers: ['Block', 'Function', 'Key facts'],
        rows: [
          ['Half adder', '2 bits → sum, carry', 'Sum = A ⊕ B, Carry = A·B'],
          ['Full adder', '3 bits → sum, carry', 'Sum = A ⊕ B ⊕ Cin, Cout = AB + Cin(A ⊕ B)'],
          ['MUX 2ⁿ:1', 'Selects 1 of 2ⁿ inputs', 'n select bits; `Y = S ? B : A` for 2:1'],
          ['Decoder n:2ⁿ', 'One-hot output per input code', 'Address decoding; add enable'],
          ['Encoder 2ⁿ:n', 'Inverse of decoder', 'Priority encoder resolves simultaneous requests'],
          ['Comparator', 'A>B, A=B, A<B', 'Cascade to larger widths'],
          ['Half subtractor', 'Diff, Borrow', "Diff = A ⊕ B, Borrow = A'·B"],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'MUX = universal logic block',
        text: 'A 2ⁿ:1 MUX can implement any n-variable function: wire the truth-table output column straight into the data inputs and use the variables as select lines.',
      },
      { type: 'h', text: 'Full adder in Verilog' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'full_adder.sv',
        code: `module full_adder (
    input  logic a,
    input  logic b,
    input  logic cin,
    output logic sum,
    output logic cout
);
    assign sum  = a ^ b ^ cin;
    assign cout = (a & b) | (cin & (a ^ b));   // or: a&b | a&cin | b&cin
endmodule`,
      },
      { type: 'h', text: '4:1 MUX in Verilog (behavioral)' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'mux4.sv',
        code: `module mux4 (
    input  logic [3:0] d,
    input  logic [1:0] sel,
    output logic       y
);
    always_comb begin
        case (sel)
            2'b00: y = d[0];
            2'b01: y = d[1];
            2'b10: y = d[2];
            2'b11: y = d[3];
        endcase
    end
endmodule`,
      },
      {
        type: 'p',
        text: 'A 4-bit ripple-carry adder simply chains four full adders: the carry-out of bit *i* feeds carry-in of bit *i+1*. You will build one as a Verilog project in Phase 2.',
      },
      { type: 'h', text: 'Practice' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Simplify `f(A,B,C) = Σm(0,2,4,6)` with a K-map.',
          'Implement a 2:1 MUX with AND/OR/NOT gates: `Y = S\'B + SA`.',
          'Sketch a 4-bit ripple-carry adder from full adders. How many full adders does it need?',
          'Implement `f(A,B) = A + B` using a 4:1 MUX.',
          'Design a 2-bit comparator from gates (outputs GT, EQ, LT).',
        ],
      },
    ],
    quiz: [
      {
        id: 'q2-1',
        q: 'In a K-map, the cells are labelled in which order so adjacent cells differ by one bit?',
        options: ['Natural binary order', 'Gray code order (00, 01, 11, 10)', 'Octal order', 'Random order'],
        answer: 1,
        explain: 'Gray code ensures neighbouring cells differ in exactly one variable, which is what makes grouping work.',
      },
      {
        id: 'q2-2',
        q: 'Which group sizes are valid in a K-map?',
        options: ['1, 2, 3, 4', '1, 2, 4, 8', 'Any size', 'Only 2 and 4'],
        answer: 1,
        explain: 'Groups must contain a power of two number of cells: 1, 2, 4, 8, … and can wrap around edges.',
      },
      {
        id: 'q2-3',
        q: 'Which equation is correct for the carry-out of a full adder?',
        options: ['Cout = AB + Cin(A ⊕ B)', 'Cout = A ⊕ B ⊕ Cin', 'Cout = A · B', 'Cout = A + B + Cin'],
        answer: 0,
        explain: 'Carry-out is the majority function: it is 1 if both A and B are 1, or if Cin is 1 and exactly one of A, B is 1.',
      },
      {
        id: 'q2-4',
        q: 'A 4:1 multiplexer requires how many select lines?',
        options: ['1', '2', '3', '4'],
        answer: 1,
        explain: '2 select bits encode 2² = 4 choices. In general an n-bit select line addresses a 2ⁿ:1 MUX.',
      },
      {
        id: 'q2-5',
        q: 'For a half subtractor (A − B), the borrow output is:',
        options: ["A' · B", "A · B'", 'A ⊕ B', 'A + B'],
        answer: 0,
        explain: "Borrow happens only when A=0 and B=1, so Borrow = A'·B. The difference is A ⊕ B.",
      },
      {
        id: 'q2-6',
        q: 'Simplify `f(A,B,C) = Σm(0,1,2,3,4,6)`.',
        options: ["A' + B'", "A' + C'", 'C + A', "A'B' + C"],
        answer: 1,
        explain: "m0–m3 group into A' (A is constantly 0); m0,2,4,6 group into C' (C is constantly 0). So f = A' + C'.",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'latches-flip-flops-timing',
    phaseId: 'p1',
    order: 3,
    title: 'Latches, Flip-Flops & Timing',
    subtitle: 'How circuits remember — and why setup and hold times rule the clock',
    minutes: 22,
    tags: ['Sequential', 'Timing'],
    blocks: [
      { type: 'h', text: 'Combinational vs sequential' },
      {
        type: 'p',
        text: 'A combinational circuit’s output depends only on its current inputs. A **sequential** circuit has **memory**: its output depends on the inputs and the stored state. Storage is created by feeding outputs back to inputs through cross-coupled gates or inverters.',
      },
      {
        type: 'compare',
        leftTitle: 'Latch',
        rightTitle: 'Flip-flop',
        left: ['Level-sensitive: transparent while enable is active', 'Output can change any time enable is open', 'Cheaper / smaller', 'Used carefully inside custom designs and clock gating'],
        right: ['Edge-triggered: samples only on a clock edge', 'Output changes only at the clock edge', 'The foundation of synchronous design', 'All registers, counters, FSMs use flip-flops'],
      },
      { type: 'h', text: 'The latch family' },
      {
        type: 'table',
        headers: ['Device', 'Behaviour'],
        rows: [
          ['SR latch (NOR)', 'S=1 sets Q=1; R=1 resets Q=0; S=R=1 is forbidden (both outputs 0, race when released)'],
          ['Gated SR latch', 'Adds an enable: transparent only while EN=1'],
          ['Gated D latch', 'D passes to Q while EN=1; holds when EN=0; no forbidden state because S = D and R = D\'' ],
        ],
      },
      { type: 'h', text: 'The flip-flop family' },
      {
        type: 'table',
        headers: ['Flip-flop', 'Inputs', 'Behaviour / characteristic equation'],
        rows: [
          ['D', 'D', 'Q(next) = D — one-cycle delay; the workhorse of synchronous design'],
          ['JK', 'J, K', "00 hold, 01 reset, 10 set, 11 toggle; Q(next) = JQ' + K'Q"],
          ['T', 'T', 'Q(next) = T ⊕ Q — toggle when T=1'],
          ['SR', 'S, R', "Q(next) = S + R'Q; S=R=1 forbidden"],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        text: 'Almost every storage element in a chip is a **D flip-flop** plus a small mux for load-enable/reset. Master the D flip-flop and its timing and you can read 90% of RTL.',
      },
      { type: 'h', text: 'Timing: four numbers that define speed' },
      {
        type: 'list',
        items: [
          '**Setup time (t_su):** data must be stable *before* the active clock edge for the flip-flop to capture it.',
          '**Hold time (t_h):** data must stay stable *after* the active clock edge.',
          '**Clock-to-Q (t_cq):** delay from the clock edge until the output shows the new value.',
          '**Critical path:** the longest combinational delay between two registers. It limits the clock period: `T_clk ≥ t_cq + t_comb + t_su` (ignoring skew and jitter).',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Setup vs hold violations',
        text: '**Setup violation:** data arrives too late — slow the clock, shorten the logic, or add pipeline stages. **Hold violation:** new data races into the launch edge — add delay buffers on the path. Setup is checked across one full clock cycle; hold is checked at the same edge and is independent of clock frequency.',
      },
      { type: 'h', text: 'Metastability and synchronizers' },
      {
        type: 'p',
        text: 'If setup or hold is violated, a flip-flop output can hang at an intermediate voltage and resolve to 0 or 1 unpredictably — **metastability**. A signal coming from another clock domain must be synchronized: single-bit level signals go through a **two-flop synchronizer**; multi-bit data uses an asynchronous FIFO (gray-coded pointers) or a handshake.',
      },
      { type: 'h', text: 'D flip-flop in Verilog' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'd_ff.sv',
        code: `module d_ff (
    input  logic clk,
    input  logic rst_n,
    input  logic d,
    output logic q
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) q <= 1'b0;
        else        q <= d;
    end
endmodule`,
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Verification angle',
        text: 'In testbenches and assertions you will check: reset values, behaviour during reset, enable/no-enable cycles, that the output only changes on the correct clock edge, and that no X escapes after reset.',
      },
    ],
    quiz: [
      {
        id: 'q3-1',
        q: 'Which device is edge-triggered?',
        options: ['D latch', 'D flip-flop', 'SR latch', 'Gated SR latch'],
        answer: 1,
        explain: 'A flip-flop samples its input only at the active clock edge; latches are transparent while their enable is active.',
      },
      {
        id: 'q3-2',
        q: 'What is the characteristic equation of a T flip-flop?',
        options: ['Q(next) = T', 'Q(next) = T ⊕ Q', 'Q(next) = T · Q', "Q(next) = Q'"],
        answer: 1,
        explain: 'When T=0 the flip-flop holds (Q), when T=1 it toggles (Q\'). That is Q(next) = T ⊕ Q.',
      },
      {
        id: 'q3-3',
        q: 'Which input combination is forbidden for an SR latch?',
        options: ['S=0, R=0', 'S=1, R=1', 'S=1, R=0', 'S=0, R=1'],
        answer: 1,
        explain: 'S=R=1 forces both Q and Q\' to 0, and the output becomes unpredictable (race) when both inputs are released together.',
      },
      {
        id: 'q3-4',
        q: 'The minimum time data must remain stable AFTER the active clock edge is called:',
        options: ['Setup time', 'Hold time', 'Clock-to-Q delay', 'Propagation delay'],
        answer: 1,
        explain: 'Hold time is the post-edge stability requirement; setup time is the pre-edge requirement.',
      },
      {
        id: 'q3-5',
        q: 'Which technique synchronizes a single-bit level signal crossing into another clock domain?',
        options: ['Two-flop synchronizer', 'A big OR gate', 'A long buffer chain', 'Async reset'],
        answer: 0,
        explain: 'Two flip-flops in series give the metastable output a full cycle to resolve. Multi-bit data needs an async FIFO or handshake.',
      },
      {
        id: 'q3-6',
        q: 'Maximum clock frequency is limited by:',
        options: [
          'The number of flip-flops in the chip',
          'The critical path: t_cq + t_comb + t_su must fit within one clock period',
          'The supply voltage only',
          'How fast the testbench runs',
        ],
        answer: 1,
        explain: 'Data launched at an edge must propagate through the longest combinational path and meet the next flip-flop’s setup time before the next edge.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'registers-counters-shift',
    phaseId: 'p1',
    order: 4,
    title: 'Registers, Counters & Shift Registers',
    subtitle: 'Storage banks, counting and moving bits around',
    minutes: 18,
    tags: ['Sequential', 'Registers'],
    blocks: [
      { type: 'h', text: 'Registers' },
      {
        type: 'p',
        text: 'An **n-bit register** is n D flip-flops sharing a clock. Adding a mux at each input gives a **load enable**; an asynchronous or synchronous **reset** puts it in a known state. Registers are used as pipeline stages, state registers and data holders.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'reg4.sv — 4-bit register with enable and async reset',
        code: `module reg4 (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       en,
    input  logic [3:0] d,
    output logic [3:0] q
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n)   q <= 4'd0;
        else if (en)  q <= d;
    end
endmodule`,
      },
      { type: 'h', text: 'Counters' },
      {
        type: 'compare',
        leftTitle: 'Synchronous counter',
        rightTitle: 'Asynchronous (ripple) counter',
        left: ['All flip-flops share the clock', 'All bits that toggle do so together', 'Fast; no accumulated ripple delay', 'Standard choice for RTL'],
        right: ['Each flip-flop output clocks the next', 'Delay accumulates through the chain', 'Simple, used for low-power clock dividers', 'Transitions glitch briefly while bits ripple'],
      },
      {
        type: 'list',
        items: [
          '**Modulo-N counter:** counts 0…N−1 then wraps. A BCD decade counter is a modulo-10 example.',
          '**Up/down counter:** a direction input selects increment or decrement.',
          '**Ring counter:** an n-bit circular shift register initialised with one 1 → n states, one-hot decoded outputs.',
          '**Johnson counter:** feeds back the inverted last bit → 2n states, adjacent states differ in exactly one bit.',
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'counter4.sv — 4-bit synchronous up-counter',
        code: `module counter4 (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       en,
    output logic [3:0] count,
    output logic       wrap
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n)   count <= 4'd0;
        else if (en)  count <= count + 4'd1;
    end

    assign wrap = (count == 4'hF) && en;   // terminal count indicator
endmodule`,
      },
      { type: 'h', text: 'Shift registers' },
      {
        type: 'table',
        headers: ['Type', 'Data path', 'Typical use'],
        rows: [
          ['SISO', 'Serial in → serial out', 'Delay line, bit stream'],
          ['SIPO', 'Serial in → parallel out', 'Deserializer (UART/SPI receiver)'],
          ['PISO', 'Parallel in → serial out', 'Serializer (UART/SPI transmitter)'],
          ['PIPO', 'Parallel in → parallel out', 'Simple register/buffer'],
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'shift_reg.sv — 4-bit serial-in parallel-out',
        code: `module shift_reg (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       en,
    input  logic       din,
    output logic [3:0] q
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n)  q <= 4'b0000;
        else if (en) q <= {q[2:0], din};   // shift left, new bit enters at LSB
    end
endmodule`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Verification checklist for counters',
        text: 'Check the reset value, that enable gating really holds the value, wrap-around from max to 0, direction changes for up/down counters, and that the counter never enters an illegal state (e.g., a BCD counter above 9).',
      },
    ],
    quiz: [
      {
        id: 'q4-1',
        q: 'How many bits can an n-bit register store?',
        options: ['n', '2ⁿ', 'n²', '1'],
        answer: 0,
        explain: 'An n-bit register is n flip-flops, so it stores n bits (2ⁿ possible values).',
      },
      {
        id: 'q4-2',
        q: 'What is the main disadvantage of an asynchronous (ripple) counter?',
        options: [
          'It uses too much power',
          'Propagation delays accumulate so it is slower and outputs glitch during transitions',
          'It cannot count',
          'It needs no flip-flops',
        ],
        answer: 1,
        explain: 'Each stage is clocked by the previous stage, so the delay ripples through and intermediate states appear briefly.',
      },
      {
        id: 'q4-3',
        q: 'An n-bit Johnson counter has how many states?',
        options: ['n', '2n', '2ⁿ', 'n − 1'],
        answer: 1,
        explain: 'The inverted feedback gives 2n states; an n-bit ring counter has only n states.',
      },
      {
        id: 'q4-4',
        q: 'An n-bit ring counter has how many states?',
        options: ['n', '2n', '2ⁿ', '1'],
        answer: 0,
        explain: 'A single 1 circulates through n positions → n states. It is one-hot decoded.',
      },
      {
        id: 'q4-5',
        q: 'Which shift register converts serial data into parallel data?',
        options: ['SISO', 'SIPO', 'PISO', 'PIPO'],
        answer: 1,
        explain: 'Serial-In Parallel-Out collects incoming bits one by one and exposes them together on the parallel output.',
      },
      {
        id: 'q4-6',
        q: 'A 4-bit synchronous binary counter has how many distinct states?',
        options: ['8', '16', '4', '10'],
        answer: 1,
        explain: '4 bits give 2⁴ = 16 states, counting 0 through 15.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'finite-state-machines',
    phaseId: 'p1',
    order: 5,
    title: 'Finite State Machines',
    subtitle: 'Design controllers the way real hardware does: states, transitions, outputs',
    minutes: 22,
    tags: ['Sequential', 'FSM'],
    blocks: [
      { type: 'h', text: 'What is an FSM?' },
      {
        type: 'p',
        text: 'A **finite state machine** is a sequential circuit whose behaviour is described by a finite set of states. For each (state, input) pair, the machine produces a next state and an output. The state lives in flip-flops; the next-state and output logic are combinational.',
      },
      {
        type: 'compare',
        leftTitle: 'Mealy machine',
        rightTitle: 'Moore machine',
        left: ['Output depends on state AND current input', 'Reacts in the same cycle as the input', 'Can glitch when inputs change', 'Often needs fewer states'],
        right: ['Output depends only on state', 'Output changes only with the clock edge', 'Clean, glitch-free timing', 'May need extra state; outputs are effectively registered'],
      },
      { type: 'h', text: 'The design flow' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Draw the **state diagram** (states as circles, transitions labelled with input / output).',
          'Write the **state transition table**.',
          'Choose an encoding: binary (fewest bits), gray, or one-hot (fast, more flops).',
          'Derive next-state and output logic (K-map, or let synthesis do it after you write clean RTL).',
          'Implement in Verilog using the two-process style.',
          'Verify every state and transition — including recovery from illegal states.',
        ],
      },
      { type: 'h', text: 'Example: traffic-light controller (Moore)' },
      {
        type: 'p',
        text: 'A simple two-road intersection cycles through four states. A timer counter holds each state for T clock cycles.',
      },
      {
        type: 'table',
        headers: ['State', 'North–South', 'East–West', 'Next state (after timer)'],
        rows: [
          ['NS_G', 'Green', 'Red', 'NS_Y'],
          ['NS_Y', 'Yellow', 'Red', 'EW_G'],
          ['EW_G', 'Red', 'Green', 'EW_Y'],
          ['EW_Y', 'Red', 'Yellow', 'NS_G'],
        ],
      },
      { type: 'h', text: 'Example: vending machine (Mealy)' },
      {
        type: 'p',
        text: 'Inputs are nickel (5) and dime (10) pulses; dispense when the total reaches 15. States track the current total: 0, 5, 10. From state 10, a nickel pulse produces **dispense = 1 during that transition** and returns to state 0 — a Mealy output that depends on the input immediately.',
      },
      { type: 'h', text: 'FSM in Verilog — two-process Moore style' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fsm_template.sv',
        code: `module fsm_template (
    input  logic clk,
    input  logic rst_n,
    input  logic go,
    output logic busy
);
    typedef enum logic [1:0] {IDLE, RUN, DONE} state_t;
    state_t state, next;

    // Next-state logic (combinational)
    always_comb begin
        next = state;              // default avoids latches
        case (state)
            IDLE: if (go)  next = RUN;
            RUN:  if (!go) next = DONE;
            DONE:          next = IDLE;
            default:       next = IDLE;
        endcase
    end

    // State register (sequential)
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) state <= IDLE;
        else        state <= next;
    end

    // Moore output: depends only on state
    assign busy = (state == RUN);
endmodule`,
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Where you meet FSMs in DV',
        text: 'Protocol controllers, arbiters, cache controllers and most DUT internals are FSMs. When you open an RTL file, first find the **state register** and the **next-state logic** — then the rest of the design makes sense.',
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Illegal states',
        text: 'Always include a `default` branch that returns to a safe state (e.g., IDLE) so a corrupted state machine can recover. In verification, add assertions that the state encoding is always legal and that outputs are valid in every reachable state.',
      },
    ],
    quiz: [
      {
        id: 'q5-1',
        q: 'The output of a Mealy machine depends on:',
        options: ['The state only', 'The state and the current input', 'The input only', 'The clock only'],
        answer: 1,
        explain: 'Mealy outputs are a combinational function of state and current input; Moore outputs depend on state only.',
      },
      {
        id: 'q5-2',
        q: 'Which FSM type typically produces glitch-free, registered outputs?',
        options: ['Mealy', 'Moore', 'Both', 'Neither'],
        answer: 1,
        explain: 'Because a Moore output depends only on the state register, it changes only after clock edges.',
      },
      {
        id: 'q5-3',
        q: 'With 4 flip-flops, what is the maximum number of states a binary-encoded FSM can represent?',
        options: ['4', '8', '16', '2'],
        answer: 2,
        explain: '4 flip-flops store 4 bits → 2⁴ = 16 distinct encodings.',
      },
      {
        id: 'q5-4',
        q: 'In the two-process FSM style, where does the state register update happen?',
        options: ['In always_comb', 'In always_ff @(posedge clk or negedge rst_n)', 'In assign', 'In initial only'],
        answer: 1,
        explain: 'The sequential always_ff block copies next into state on the clock edge; always_comb computes next.',
      },
      {
        id: 'q5-5',
        q: 'A binary-encoded FSM with 3 states needs at least how many state bits?',
        options: ['1', '2', '3', '4'],
        answer: 1,
        explain: '1 bit gives 2 states, which is not enough; 2 bits give 4 encodings, enough for 3 states.',
      },
      {
        id: 'q5-6',
        q: 'Why include `default: next = IDLE;` in the next-state `case`?',
        options: [
          'It makes the FSM faster',
          'It prevents an inferred latch and gives safe recovery from illegal states',
          'It adds a clock edge',
          'It reduces the number of flip-flops',
        ],
        answer: 1,
        explain: 'Covering all cases — including the unused encodings — keeps the always_comb block latch-free and sends corrupted states back to a known state.',
      },
    ],
  },
];
