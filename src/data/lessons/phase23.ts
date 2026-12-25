import type { Lesson } from '../../types';

export const LESSONS_PHASE_2_3: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'verilog-fundamentals',
    phaseId: 'p2',
    order: 6,
    title: 'Verilog Fundamentals',
    subtitle: 'Modules, data types, operators, assign and always — how to speak hardware',
    minutes: 22,
    tags: ['Verilog', 'RTL'],
    blocks: [
      { type: 'h', text: 'Verilog is hardware, not software' },
      {
        type: 'p',
        text: 'An `assign` or an `always` block describes **concurrent hardware**, not a sequence of CPU instructions. The order of statements inside a module does not decide execution order — everything runs at the same time. Time only advances through delays in testbenches, clock edges, or events.',
      },
      { type: 'h', text: 'A module is a black box with pins' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'and2.sv',
        code: `module and2 (
    input  logic a,
    input  logic b,
    output logic y
);
    assign y = a & b;
endmodule`,
      },
      {
        type: 'p',
        text: 'Ports are `input`, `output` or `inout`. You connect them by name when instantiating: `.a(x)` — much safer than positional connections. A module can contain other modules (hierarchy) and is the unit of reuse.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Instantiating a module inside a testbench',
        code: `and2 u_and (.a(in1), .b(in2), .y(out));`,
      },
      { type: 'h', text: 'Data types: nets vs variables' },
      {
        type: 'table',
        headers: ['Type', 'Kind', 'Assigned by', 'Notes'],
        rows: [
          ['wire', 'Net', 'Continuous assign / module port', 'No storage; classic Verilog'],
          ['reg', 'Variable', 'always / initial (procedural)', 'Classic Verilog; not always a real register!'],
          ['logic', 'Variable', 'assign or always (single driver)', 'SystemVerilog — use this everywhere in RTL'],
          ['bit / int', 'Variable', 'Procedural', '2-state; fast, mostly for testbench'],
          ['integer', 'Variable', 'Procedural', '32-bit 4-state; loop counters'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'In SystemVerilog, default to `logic` for RTL signals. A `reg` does not necessarily become a flip-flop, and `logic` does not always mean combinational — the **always block** determines the hardware.',
      },
      { type: 'h', text: 'Vectors and literals' },
      {
        type: 'list',
        items: [
          '`logic [7:0] data;` — 8-bit vector, `data[0]` is the LSB, `data[7]` the MSB.',
          'Literals: `4\'b1010` (4-bit binary), `8\'hFF` (8-bit hex), `8\'d255` (decimal), `1\'b1`, `\'0` (all zeros).',
          'Slicing `data[7:4]`, concatenation `{a, b}`, replication `{4{a}}`.',
        ],
      },
      { type: 'h', text: 'Operators' },
      {
        type: 'table',
        headers: ['Category', 'Operators'],
        rows: [
          ['Arithmetic', '`+` `-` `*` `/` `%` `**`'],
          ['Bitwise', '`&` `|` `^` `~` `~^`'],
          ['Logical', '`&&` `||` `!`'],
          ['Reduction', '`&a` `|a` `^a` (single-bit result)'],
          ['Equality', '`==` `!=` (4-state result)  `===` `!==` (case equality)'],
          ['Relational', '`<` `>` `<=` `>=`'],
          ['Shift', '`<<` `>>` `<<<` `>>>`'],
          ['Conditional', '`cond ? a : b`'],
          ['Concatenation', '`{a, b}` `{n{a}}`'],
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: '== vs ===',
        text: '`==` returns X if either operand contains X or Z, which can hide bugs. `===` / `!==` compare X and Z as ordinary values. Use `===`/`!==` in testbench checks; avoid them in synthesizable RTL.',
      },
      { type: 'h', text: 'Continuous vs procedural assignment' },
      {
        type: 'compare',
        leftTitle: 'assign / always_comb — combinational',
        rightTitle: 'always_ff — sequential',
        left: ['`assign y = a & b;`', '`always_comb begin ... end`', 'Blocking assignments `=`', 'Every output must be assigned on every path', 'No memory, no clock'],
        right: ['`always_ff @(posedge clk or negedge rst_n)`', 'Non-blocking assignments `<=`', 'Models flip-flops', 'Assigns on clock edges (and async reset)', 'Never use for pure combinational equations'],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'The three styles side by side',
        code: `logic [3:0] y;

assign y = a + b;                    // dataflow (continuous)

always_comb begin                     // procedural combinational
    case (sel)
        2'b00: y = a;
        2'b01: y = b;
        2'b10: y = a & b;
        2'b11: y = a | b;
    endcase
end

always_ff @(posedge clk or negedge rst_n) begin   // sequential
    if (!rst_n) q <= '0;
    else        q <= d;
end`,
      },
      { type: 'h', text: 'The golden rule: blocking vs non-blocking' },
      {
        type: 'table',
        headers: ['Where', 'Use', 'Why'],
        rows: [
          ['`always_comb`', '`=` blocking', 'Temporary variables and combinational equations evaluate in order'],
          ['`always_ff`', '`<=` non-blocking', 'RHS is sampled at the start of the time step; updates commit together, modelling real flip-flops and preventing races'],
          ['Never', 'mixing both for flops', 'Causes simulation/synthesis mismatch and race conditions'],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        text: 'If it has a clock edge → use `<=`. If it is combinational → use `=`. Say it until it is automatic.',
      },
    ],
    quiz: [
      {
        id: 'q6-1',
        q: 'Which statement best describes Verilog modules?',
        options: [
          'Statements run top-to-bottom like C',
          'Continuous assignments and always blocks describe hardware that operates concurrently',
          'Only functions execute',
          'Time advances after every statement',
        ],
        answer: 1,
        explain: 'Hardware is parallel. Verilog describes structure and behaviour concurrently; simulation time advances via delays and events, not statement order.',
      },
      {
        id: 'q6-2',
        q: 'What is the value of the literal `8\'hA5` in decimal?',
        options: ['105', '165', '175', '425'],
        answer: 1,
        explain: 'A5₁₆ = 10×16 + 5 = 165.',
      },
      {
        id: 'q6-3',
        q: 'Which operator performs a logical AND (producing a 1-bit true/false result)?',
        options: ['`&`', '`&&`', '`|`', '`!`'],
        answer: 1,
        explain: '`&` is bitwise AND; `&&` is logical AND.',
      },
      {
        id: 'q6-4',
        q: 'What is the difference between `===` and `==`?',
        options: [
          '`===` is faster',
          '`===` is case equality: it also matches X and Z values, while `==` yields X if an operand contains X/Z',
          'No difference',
          '`===` works only in testbenches and `==` only in RTL',
        ],
        answer: 1,
        explain: 'Case equality compares the full 4-state value, including X and Z. Testbenches use `!==`/`===` to catch unknown values.',
      },
      {
        id: 'q6-5',
        q: 'Which assignment should be used inside `always_ff`?',
        options: ['Blocking `=`', 'Non-blocking `<=`', 'Either is fine', 'Only `assign`'],
        answer: 1,
        explain: 'Together with an edge-triggered sensitivity list, `<=` models the simultaneous update of flip-flops and avoids read/write races.',
      },
      {
        id: 'q6-6',
        q: 'What does `{a, b}` do?',
        options: ['Repeats `a` `b` times', 'Concatenates `a` and `b` into a wider vector', 'Subtracts `b` from `a`', 'Selects the larger of `a` and `b`'],
        answer: 1,
        explain: 'Concatenation joins bit vectors, with the left-most operand becoming the most significant bits.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'combinational-verilog',
    phaseId: 'p2',
    order: 7,
    title: 'Combinational Verilog: always_comb, case & if',
    subtitle: 'Write latch-free multiplexers, decoders and ALUs',
    minutes: 18,
    tags: ['Verilog', 'Combinational'],
    blocks: [
      { type: 'h', text: 'Two ways to write combinational logic' },
      {
        type: 'list',
        items: [
          '**Dataflow:** `assign y = ...;` — perfect for equations and one-liners.',
          '**Procedural:** `always_comb begin ... end` with `if/else`, `case` and `for` — perfect for decisions and tables.',
          'Synthesis produces the same gates either way; choose the style that is clearest.',
        ],
      },
      { type: 'h', text: 'always_comb vs always @(*)' },
      {
        type: 'p',
        text: '`always @(*)` is the classic Verilog form: the simulator automatically includes every signal read in the block in the sensitivity list. SystemVerilog’s `always_comb` is preferred: it does the same, **and** executes once at time 0 (so combinational outputs are valid from the start), and tools warn if another process also drives the same variable.',
      },
      { type: 'h', text: 'The latch-free checklist' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Assign default values to every output at the top of the block.',
          'Cover every branch: complete `if/else` chains, and `case` with a `default`.',
          'Drive each signal from exactly one `always` block (or one `assign`).',
          'Keep combinational and sequential logic in separate blocks.',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Inferred latches',
        text: 'If an output is not assigned on some path, synthesis must *remember* its old value — that is a latch. Read the synthesis/lint warnings; a latch is almost never what you meant in an always_comb block.',
      },
      { type: 'h', text: 'Example: 4:1 MUX with case' },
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
      { type: 'h', text: 'Example: 2:4 decoder with enable' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'decoder2to4.sv',
        code: `module decoder2to4 (
    input  logic       en,
    input  logic [1:0] in,
    output logic [3:0] y
);
    always_comb begin
        y = 4'b0000;                 // safe default
        if (en) begin
            case (in)
                2'd0: y = 4'b0001;
                2'd1: y = 4'b0010;
                2'd2: y = 4'b0100;
                2'd3: y = 4'b1000;
            endcase
        end
    end
endmodule`,
      },
      { type: 'h', text: 'Example: a tiny ALU' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'alu4.sv',
        code: `module alu4 (
    input  logic [3:0] a,
    input  logic [3:0] b,
    input  logic [1:0] op,
    output logic [3:0] y,
    output logic       zero
);
    always_comb begin
        case (op)
            2'b00: y = a + b;
            2'b01: y = a - b;
            2'b10: y = a & b;
            2'b11: y = a ^ b;
        endcase
    end

    assign zero = (y == 4'd0);
endmodule`,
      },
      { type: 'h', text: 'if/else vs case: which to use?' },
      {
        type: 'compare',
        leftTitle: 'if / else if',
        rightTitle: 'case',
        left: ['Priority logic — conditions are checked in order', 'Perfect for priority encoders and range checks', 'The first true branch wins'],
        right: ['Parallel decode of a selector value', 'Perfect for MUX, decoder, ALU opcode', 'Use `unique case` so simulation flags overlapping or missing items'],
      },
      { type: 'h', text: 'Parameters for reusable widths' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Parameterised adder',
        code: `module adder #(parameter int W = 8) (
    input  logic [W-1:0] a,
    input  logic [W-1:0] b,
    output logic [W:0]   sum
);
    assign sum = a + b;     // W+1 bits keep the carry
endmodule`,
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Use `parameter int W = 8` instead of copying a module for 4-bit, 8-bit and 32-bit versions. Instantiate with `adder #(.W(16)) u_add (...)`; engineers love this in code review.',
      },
    ],
    quiz: [
      {
        id: 'q7-1',
        q: 'What hardware is inferred if an output is not assigned on every path of an `always_comb` block?',
        options: ['A flip-flop', 'A latch', 'A multiplexer', 'Nothing'],
        answer: 1,
        explain: 'The block must remember the old value on the unassigned path, so synthesis infers level-sensitive storage — a latch.',
      },
      {
        id: 'q7-2',
        q: 'Which statement about `always_comb` is true?',
        options: [
          'It executes only on clock edges',
          'Sensitivity is derived automatically and it executes once at time 0',
          'It requires non-blocking assignments',
          'It can only be used in testbenches',
        ],
        answer: 1,
        explain: 'always_comb runs once at time 0 and whenever any read signal changes, with tool checks for multiple drivers.',
      },
      {
        id: 'q7-3',
        q: 'Which construct naturally implements priority logic?',
        options: ['case', 'An if / else if chain', 'assign', 'unique case'],
        answer: 1,
        explain: 'An if/else-if chain evaluates conditions in order, so earlier conditions have priority.',
      },
      {
        id: 'q7-4',
        q: 'Why is `y = 4\'b0000;` placed at the start of the decoder always_comb block?',
        options: [
          'To make the simulation faster',
          'It provides a default so y is defined even when en=0, avoiding a latch',
          'To set the clock',
          'It is required syntax',
        ],
        answer: 1,
        explain: 'Assigning a default before the if ensures every path assigns y; when en=0 the output is simply 0.',
      },
      {
        id: 'q7-5',
        q: 'What does `unique case` do in simulation?',
        options: [
          'Runs the case faster',
          'Reports an error or warning if case items overlap or no item matches',
          'Adds a clock edge',
          'Randomises the selector',
        ],
        answer: 1,
        explain: 'unique/priority keywords tell the simulator (and synthesis) about intent, so dubious case behaviour is flagged during simulation.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'sequential-verilog-testbenches',
    phaseId: 'p2',
    order: 8,
    title: 'Sequential Verilog & Testbenches',
    subtitle: 'Clocks, resets, and building a testbench that checks itself',
    minutes: 22,
    tags: ['Verilog', 'Testbench'],
    blocks: [
      { type: 'h', text: 'Modelling flip-flops' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'd_ff.sv — async active-low reset',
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
        type: 'table',
        headers: ['Reset style', 'Code event list', 'Behaviour', 'Trade-off'],
        rows: [
          ['Asynchronous', '`@(posedge clk or negedge rst_n)`', 'Responds immediately when rst_n goes low', 'Works without a clock; needs recovery/removal timing checks'],
          ['Synchronous', '`@(posedge clk)`', 'Takes effect at the next active clock edge', 'Simpler timing; the clock must be running'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Two things every sequential block needs: an **edge-triggered** event list, and **non-blocking** assignments (`<=`).',
      },
      { type: 'h', text: 'Anatomy of a testbench' },
      {
        type: 'list',
        items: [
          '**Clock generator:** `always #5 clk = ~clk;` gives a 10 ns period.',
          '**Reset task:** assert reset, wait a few clocks, release.',
          '**DUT instantiation:** connect signals by name.',
          '**Stimulus:** `initial` block, tasks and loops that drive inputs.',
          '**Checking:** compare outputs against expected values (`!==`).',
          '**Reporting:** `$display`, `$error`, `$fatal`.',
          '**Waveforms:** `$dumpfile`, `$dumpvars`.',
        ],
      },
      {
        type: 'callout',
        variant: 'info',
        text: 'A testbench module has no ports and is never synthesized. It is just a module that drives the DUT inputs and observes the outputs.',
      },
      { type: 'h', text: 'A self-checking testbench for a 4-bit counter' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'tb_counter4.sv',
        code: `module tb_counter4;
    logic       clk = 0;
    logic       rst_n = 0;
    logic       en = 0;
    logic [3:0] count;
    logic [3:0] held;

    always #5 clk = ~clk;                     // 10 ns clock

    counter4 dut (.clk(clk), .rst_n(rst_n), .en(en), .count(count));

    task automatic tick(int n = 1);
        repeat (n) @(posedge clk);
        #1;                                    // let outputs settle
    endtask

    initial begin
        $dumpfile("counter4.vcd");
        $dumpvars(0, tb_counter4);

        // 1. Reset value check
        tick(2);
        if (count !== 4'd0) $error("Reset failed: count=%0d", count);

        // 2. Count through the full wrap-around
        rst_n = 1; en = 1;
        for (int i = 1; i <= 16; i++) begin
            tick();
            if (count !== (i % 16))
                $error("Expected %0d, got %0d", i % 16, count);
        end

        // 3. Enable low must hold the value
        en = 0;
        held = count;
        tick(3);
        if (count !== held) $error("Counter changed while en=0");

        $display("PASS: counter test complete");
        $finish;
    end
endmodule`,
      },
      { type: 'h', text: 'Testbench system tasks you will use constantly' },
      {
        type: 'table',
        headers: ['Task', 'Purpose'],
        rows: [
          ['`$display(...)`', 'Print a formatted line when executed'],
          ['`$write(...)`', 'Like $display but without a newline'],
          ['`$monitor(...)`', 'Automatically print whenever any argument changes'],
          ['`$error(...)` / `$fatal(...)`', 'Report a failure; `$fatal` ends the simulation'],
          ['`$dumpfile` + `$dumpvars`', 'Record a VCD waveform for GTKWave/EPWave'],
          ['`$finish`', 'End the simulation'],
          ['`$time`', 'Current simulation time'],
          ['`$urandom` / `$urandom_range`', 'Random numbers (SystemVerilog)'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Small example of checking with !==',
        text: '`if (count !== expected) $error("Expected %0d, got %0d", expected, count);` — `!==` ensures an X or Z output counts as a failure rather than slipping through.',
      },
      { type: 'h', text: 'Debugging habits to build now' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Print expected vs actual — never just "FAIL".',
          'Test reset first, then normal operation, then edge cases (enable=0, wrap, max/min).',
          'Always log the random seed so failures are reproducible.',
          'Look at the waveform at the *first* mismatch, not where the error was printed.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q8-1',
        q: 'Which sensitivity list models an asynchronous active-low reset?',
        options: ['`@(posedge clk)`', '`@(posedge clk or negedge rst_n)`', '`@(negedge clk)`', '`@(*)`'],
        answer: 1,
        explain: 'The block triggers on the rising clock edge for normal operation and immediately on the falling edge of rst_n, i.e. when reset asserts.',
      },
      {
        id: 'q8-2',
        q: 'Which assignment is preferred inside `always_ff`?',
        options: ['Blocking `=`', 'Non-blocking `<=`', '`assign`', 'Either, always'],
        answer: 1,
        explain: 'Non-blocking assignments model flip-flop updates correctly and avoid race conditions in simulation.',
      },
      {
        id: 'q8-3',
        q: 'Why add `#1` after `@(posedge clk)` before sampling DUT outputs in a testbench?',
        options: [
          'To make the clock slower',
          'To avoid race conditions and sample after the DUT outputs have updated for that edge',
          'To reset the DUT',
          'It is required to compile',
        ],
        answer: 1,
        explain: 'Sampling exactly at the posedge can race with the DUT’s non-blocking updates. A small delay lets outputs settle before they are checked.',
      },
      {
        id: 'q8-4',
        q: 'What do `$dumpfile` and `$dumpvars` do?',
        options: [
          'Print to the console',
          'Record signal changes into a VCD waveform file you can open in a waveform viewer',
          'End the simulation',
          'Reset the DUT',
        ],
        answer: 1,
        explain: 'They create a VCD dump that GTKWave, EPWave or a commercial waveform viewer can display.',
      },
      {
        id: 'q8-5',
        q: 'How does a synchronous reset differ from an asynchronous reset?',
        options: [
          'It takes effect at the next active clock edge, while async reset reacts immediately',
          'It is not synthesizable',
          'It has no sensitivity list',
          'There is no difference',
        ],
        answer: 0,
        explain: 'A synchronous reset is sampled by the flip-flop on the clock edge, so it needs a running clock to take effect.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'sv-data-types-arrays',
    phaseId: 'p3',
    order: 9,
    title: 'SystemVerilog Data Types & Arrays',
    subtitle: 'The toolbox you will use in every testbench',
    minutes: 20,
    tags: ['SystemVerilog', 'Data types'],
    blocks: [
      { type: 'h', text: 'Why SystemVerilog over Verilog?' },
      {
        type: 'p',
        text: 'Verilog was designed for hardware. **SystemVerilog** is a superset that adds what verification needs: richer data types, dynamic arrays and queues, classes and OOP, randomisation, coverage, assertions and interfaces. Every Verilog design is legal SystemVerilog, and the new features are where the productivity comes from.',
      },
      { type: 'h', text: '4-state vs 2-state types' },
      {
        type: 'table',
        headers: ['Type', 'States', 'Width', 'Typical use'],
        rows: [
          ['`logic`', '4-state (0,1,X,Z)', '1+', 'DUT signals and interfaces'],
          ['`reg` / `integer`', '4-state', '1+ / 32', 'Classic Verilog / loop variables'],
          ['`bit`', '2-state (0,1)', '1', 'Testbench flags and config'],
          ['`byte` / `shortint` / `int` / `longint`', '2-state', '8 / 16 / 32 / 64', 'Transactions, counters, scores'],
          ['`string`', '—', 'dynamic', 'Messages and names'],
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        text: 'X and Z on a 2-state variable collapse to 0. That is why DUT interfaces use 4-state `logic` — you want to see X/Z when something is undriven or conflicting.',
      },
      { type: 'h', text: 'Arrays: pick the right container' },
      {
        type: 'table',
        headers: ['Kind', 'Declaration', 'Key operations'],
        rows: [
          ['Fixed-size', '`int a[4];`', '`a[0]` … `a[3]`'],
          ['Dynamic', '`int d[]; d = new[10];`', 'Size fixed at runtime, resizable with `new[n]`'],
          ['Queue', '`int q[$];`', '`push_back`, `push_front`, `pop_front`, `pop_back`, `q[0]`, `q[$]`, `size()`'],
          ['Associative', '`int aa[string];`', '`aa["key"] = 1;` hash lookup, `exists()`'],
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Arrays and queues in action',
        code: `int fixed[4] = '{0, 1, 2, 3};
int dyn[];
int q[$];
int aa[string];

initial begin
    dyn = new[3];
    dyn = '{10, 20, 30};

    q.push_back(100);
    q.push_back(200);
    void'(q.pop_front());          // returns 100

    aa["addr"] = 32'hDEAD_BEEF;
    aa["data"] = 32'h1234_5678;

    $display("q size=%0d first=%0d", q.size(), q[0]);
    if (aa.exists("addr")) $display("addr=%0h", aa["addr"]);
end`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Queues are the workhorse',
        text: 'Scoreboards, monitors and drivers pass transactions through queues. `push_back` on the expected side and `pop_front` on the actual side is the classic scoreboard pattern.',
      },
      { type: 'h', text: 'Structs and enums' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'typedef enum and packed struct',
        code: `typedef enum bit [1:0] {IDLE, RUN, DONE, ERR = 2'b11} state_e;

typedef struct packed {
    bit [31:0] addr;
    bit [31:0] data;
    bit        write;
} apb_item_t;`,
      },
      {
        type: 'p',
        text: 'An `enum` gives readable names to state or opcode values; a `struct` bundles related fields into one type. `typedef` names the new type so you can declare variables with it.',
      },
      { type: 'h', text: 'Interfaces: bundle the wires' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_if.sv',
        code: `interface apb_if (input logic pclk);
    logic        preset_n;
    logic        psel, penable, pwrite, pready, pslverr;
    logic [31:0] paddr, pwdata, prdata;

    clocking drv_cb @(posedge pclk);
        default input #1step output #1ns;
        output psel, penable, pwrite, paddr, pwdata;
        input  pready, prdata, pslverr;
    endclocking

    modport master (clocking drv_cb, input pclk, preset_n);
    modport slave  (input pclk, preset_n, psel, penable, pwrite, paddr, pwdata,
                    output pready, prdata, pslverr);
endinterface`,
      },
      {
        type: 'list',
        items: [
          'An **interface** groups related signals so the DUT and testbench can never disagree about wiring.',
          'A **modport** fixes signal directions for each user (master vs slave).',
          'A **clocking block** defines when signals are sampled and driven, eliminating races between the testbench and DUT.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q9-1',
        q: 'A 2-state data type can hold which values?',
        options: ['0, 1, X, Z', 'Only 0 and 1', 'Only 0', 'Any voltage'],
        answer: 1,
        explain: '2-state types hold 0 and 1 only; X/Z become 0. Use 4-state `logic` for DUT signals.',
      },
      {
        id: 'q9-2',
        q: 'Which container is best for a FIFO in a scoreboard?',
        options: ['Fixed-size array', 'Queue', 'Enum', 'Packed struct'],
        answer: 1,
        explain: 'A queue supports push_back/pop_front and a dynamic size — exactly FIFO semantics.',
      },
      {
        id: 'q9-3',
        q: 'The declaration `q[$]` declares:',
        options: ['A dynamic array', 'A queue', 'An associative array', 'A struct'],
        answer: 1,
        explain: '`type name[$];` is a queue. `[]` is a dynamic array and `[string]` would be an associative array.',
      },
      {
        id: 'q9-4',
        q: 'Which 4-state type is recommended for DUT signals in SystemVerilog?',
        options: ['int', 'bit', 'logic', 'byte'],
        answer: 2,
        explain: '`logic` is a 4-state variable that can be driven by assign or a single always block — the standard choice for RTL.',
      },
      {
        id: 'q9-5',
        q: 'What is the purpose of a modport in an interface?',
        options: [
          'It declares signal directions for a particular user (e.g., master or slave)',
          'It simulates the interface',
          'It generates a clock',
          'It randomises the signals',
        ],
        answer: 0,
        explain: 'A modport groups signals with directions so each component sees the interface from its own perspective.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'sv-oop',
    phaseId: 'p3',
    order: 10,
    title: 'Object-Oriented Programming for Verification',
    subtitle: 'Classes, inheritance and polymorphism — the backbone of UVM',
    minutes: 22,
    tags: ['SystemVerilog', 'OOP'],
    blocks: [
      { type: 'h', text: 'Why OOP in verification?' },
      {
        type: 'p',
        text: 'A testbench models **transactions** (packets), **components** (drivers, monitors) and **tests** (sequences). Classes give you reusable, extensible blueprints; inheritance lets one base testbench work with many derived tests without editing the components. UVM is built entirely on these ideas.',
      },
      { type: 'h', text: 'Class vs object' },
      {
        type: 'p',
        text: 'A **class** is a blueprint (a type). An **object** is an instance created at runtime with `new()`. Class variables are **handles** that point to objects: `Packet p;` creates only a handle; `p = new();` creates the object. Copying a handle (`p = q;`) makes both point to the same object.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A simple class',
        code: `class Packet;
    bit [31:0] addr;
    bit [31:0] data;
    bit        write;

    function new(bit [31:0] addr = 0, bit [31:0] data = 0, bit write = 1);
        this.addr  = addr;
        this.data  = data;
        this.write = write;
    endfunction

    virtual function string convert2string();
        return $sformatf("%s addr=0x%08h data=0x%08h",
                         write ? "WR" : "RD", addr, data);
    endfunction
endclass`,
      },
      {
        type: 'list',
        items: [
          '`this` refers to the current object — it disambiguates a member from a same-named argument.',
          '`function new(...)` is the constructor; default arguments let callers omit values.',
          '`virtual` before a method means derived classes may override it and calls resolve at runtime.',
        ],
      },
      { type: 'h', text: 'Inheritance and polymorphism' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Extending a class and calling overrides',
        code: `class PacketV2 extends Packet;
    bit [2:0] size;

    function new(bit [31:0] addr = 0, bit [31:0] data = 0, bit write = 1);
        super.new(addr, data, write);     // call parent constructor first
        size = 3'd4;
    endfunction

    virtual function string convert2string();
        return {super.convert2string(), $sformatf(" size=%0d", size)};
    endfunction
endclass

module top;
    initial begin
        Packet   p  = new(32'h1000, 32'hCAFE, 1);
        PacketV2 v2 = new(32'h2000, 32'hBEEF, 0);
        Packet   list[$];

        list.push_back(p);
        list.push_back(v2);

        foreach (list[i])
            $display("%s", list[i].convert2string());  // v2 prints size too
    end
endmodule`,
      },
      {
        type: 'p',
        text: '`PacketV2 extends Packet` inherits every member. `super.new()` calls the parent constructor and `super.convert2string()` calls the parent method. The queue holds `Packet` handles, but the second element is really a `PacketV2` — because `convert2string` is `virtual`, the derived version runs.',
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Polymorphism in one sentence',
        text: 'A base-class handle can point to any derived object, and a virtual method call dispatches to the object’s real type.',
      },
      { type: 'h', text: 'Static members and safe casts' },
      {
        type: 'list',
        items: [
          '`static int count;` is shared by every instance; `static function` can be called without an object.',
          '`$cast(derived_handle, base_handle)` converts a base handle to a derived one and returns 0 if the object is not of that type — always check or use it in an `if`.',
          'Shallow copy duplicates handles; use `clone()`/`copy()` (UVM objects) when you need an independent deep copy of an object’s fields.',
        ],
      },
      { type: 'h', text: 'Why UVM depends on this' },
      {
        type: 'compare',
        leftTitle: 'Without OOP',
        rightTitle: 'With OOP',
        left: ['Every new test copies and edits the driver/monitor', 'Duplicated code, inconsistent fixes', 'Hard to add protocols or scenarios'],
        right: ['Base environment + derived tests and sequences', 'Override only what changes', 'Reusable verification components (VIP)'],
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Interview tip',
        text: 'Be ready to explain the difference between **overriding** (a derived class redefines a virtual method) and **overloading** (not supported by name in SystemVerilog — default argument values are used instead).',
      },
    ],
    quiz: [
      {
        id: 'q10-1',
        q: 'Which statement actually creates an object in SystemVerilog?',
        options: ['`Packet p;`', '`Packet p = new();`', '`Packet::new;`', '`new Packet()`'],
        answer: 1,
        explain: '`Packet p;` declares only a handle (null by default). `new()` allocates and initialises the object.',
      },
      {
        id: 'q10-2',
        q: 'After `p = q;` where both are class handles, what happens?',
        options: [
          'The object contents are copied into a new object',
          'Both handles now point to the same object',
          'Memory is freed',
          'Nothing — handles cannot be assigned',
        ],
        answer: 1,
        explain: 'Class assignment copies the handle, not the object. Modifying through one handle is visible through the other.',
      },
      {
        id: 'q10-3',
        q: 'What does `class PacketV2 extends Packet;` do?',
        options: [
          'Creates a new unrelated class',
          'Makes PacketV2 inherit all members of Packet so it can add or override behaviour',
          'Deletes Packet',
          'Randomises Packet',
        ],
        answer: 1,
        explain: '`extends` establishes inheritance: PacketV2 is-a Packet and gets its properties and methods.',
      },
      {
        id: 'q10-4',
        q: 'Why mark a method `virtual`?',
        options: [
          'To make it run faster',
          'So calls through a base-class handle dispatch to the derived class override at runtime',
          'To make it static',
          'To hide it from derived classes',
        ],
        answer: 1,
        explain: 'Virtual dispatch is polymorphism: the object’s actual type decides which implementation runs.',
      },
      {
        id: 'q10-5',
        q: 'How does a derived class constructor call the parent constructor?',
        options: ['`base.new();`', '`super.new();`', '`parent.new();`', 'Automatically, no call needed'],
        answer: 1,
        explain: '`super.new(...)` invokes the immediate parent’s constructor, usually as the first statement in the derived constructor.',
      },
      {
        id: 'q10-6',
        q: 'SystemVerilog does not support method overloading by signature. What is commonly used instead?',
        options: ['Default argument values', 'Multiple inheritance', 'String method names', '`$cast`'],
        answer: 0,
        explain: 'Default argument values let one method serve several calling patterns, e.g. `function new(addr = 0, data = 0, write = 1)`.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'sv-randomization',
    phaseId: 'p3',
    order: 11,
    title: 'Randomization & Constraints',
    subtitle: 'Generate legal, diverse stimulus without writing a thousand tests',
    minutes: 20,
    tags: ['SystemVerilog', 'Randomization'],
    blocks: [
      { type: 'h', text: 'Directed vs constrained-random' },
      {
        type: 'compare',
        leftTitle: 'Directed tests',
        rightTitle: 'Constrained-random tests',
        left: ['Hand-written stimulus for known scenarios', 'Predictable and easy to debug', 'Essential for bring-up and reproducing bugs'],
        right: ['Random legal transactions under constraints', 'Run many seeds to hit corner cases you did not imagine', 'Needs coverage to prove what was exercised'],
      },
      { type: 'h', text: 'rand and randc' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Random fields',
        code: `class Transaction;
    rand  bit [31:0] addr;
    rand  bit [31:0] data;
    randc bit [2:0]  id;       // 0..7 in random order, repeats only after all used
    rand  bit        write;
    bit              is_error; // not random unless declared rand
endclass`,
      },
      {
        type: 'list',
        items: [
          'Only fields declared `rand` or `randc` are randomised by `randomize()`.',
          '`rand` may repeat values; `randc` cycles through all values in its range before repeating.',
          '`obj.rand_mode(0)` disables randomisation of one field; `obj.constraint_mode(0)` disables one or all constraints.',
        ],
      },
      { type: 'h', text: 'Constraints' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A constrained transaction',
        code: `class Transaction;
    rand bit [31:0] addr;
    rand bit [31:0] data;
    rand bit        write;
    rand bit [2:0]  size;

    constraint c_addr  { addr inside {[32'h0000_0000 : 32'h0000_0FFF]}; }
    constraint c_legal { size inside {3'd1, 3'd2, 3'd4}; }
    constraint c_align { (size == 3'd4) -> (addr[1:0] == 2'b00); }
    constraint c_data  { data dist {32'h0 := 1, [32'h1 : 32'hFFFE] :/ 8, 32'hFFFF := 1}; }
    constraint c_order { solve size before addr; }
endclass`,
      },
      {
        type: 'table',
        headers: ['Constraint idiom', 'Meaning'],
        rows: [
          ['`inside {[lo:hi]}`', 'Range or set membership'],
          ['`a -> b`', 'Implication: if a is true, b must be true'],
          ['`dist { v := w, [a:b] :/ w }`', 'Weighted distribution: `:=` sets weight per value, `:/` spreads weight across a range'],
          ['`solve a before b`', 'Pick a first so b’s distribution is not skewed by the solver'],
          ['`foreach (arr[i]) ...`', 'Per-element constraints on an array'],
          ['`x.randomize() with { ... }`', 'Adds extra constraints just for that one call'],
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        text: 'Beware conflicting constraints: when no solution exists, `randomize()` returns **0**. Always check the return value in your tests.',
      },
      { type: 'h', text: 'Pre- and post-randomize hooks' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Derived fields and logging',
        code: `function void pre_randomize();
    $display("about to randomize");
endfunction

function void post_randomize();
    $display("addr=0x%0h data=0x%0h write=%0b", addr, data, write);
endfunction`,
      },
      {
        type: 'p',
        text: 'A very common pattern: randomise the transaction, then compute derived fields (CRC, parity, expected response) in `post_randomize()` so they always match the random fields.',
      },
      { type: 'h', text: 'Using randomisation in a test' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Inline constraints at the call site',
        code: `initial begin
    Transaction t = new();
    repeat (10) begin
        if (!t.randomize() with { write == 1; addr inside {[32'h100:32'h1FF]}; })
            $fatal(1, "Randomization failed");
        // drive t ...
    end
end`,
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Log the simulator seed (`+ntb_random_seed=123`) with every regression run. When a random test fails, re-run with the same seed to reproduce it deterministically.',
      },
    ],
    quiz: [
      {
        id: 'q11-1',
        q: 'How does `randc` differ from `rand`?',
        options: [
          'It never repeats any value',
          'It cycles through all values in its range once before repeating any of them',
          'It is faster',
          'It is a constraint keyword',
        ],
        answer: 1,
        explain: 'randc provides random cyclic behaviour: every value in the range is used once before any repeats.',
      },
      {
        id: 'q11-2',
        q: 'Which constraint expresses "if size is 4 bytes, the address must be 4-byte aligned"?',
        options: [
          '`size == 4 && addr[1:0] == 0`',
          "`(size == 3'd4) -> (addr[1:0] == 2'b00)`",
          '`addr inside {[0:3]}`',
          '`solve size before addr`',
        ],
        answer: 1,
        explain: '`->` is implication: the alignment requirement only applies when size equals 4.',
      },
      {
        id: 'q11-3',
        q: 'What does `dist {0 := 1, [1:9] :/ 9}` mean?',
        options: [
          'Only 0 is allowed',
          '0 gets weight 1 and the range 1..9 gets total weight 9 — roughly 10% and 90%',
          'All values have equal weight',
          'It is a compile error',
        ],
        answer: 1,
        explain: '`:=` assigns weight per value; `:/` distributes the total weight across the range. Here the range total is 9, so 0 has weight 1 out of 10.',
      },
      {
        id: 'q11-4',
        q: 'What does `randomize()` return?',
        options: [
          'Always 1',
          '0 if the constraints cannot be satisfied, 1 on success',
          'A random integer',
          'The seed used',
        ],
        answer: 1,
        explain: 'A return value of 0 means no legal solution exists. Check it and fail loudly rather than silently continuing.',
      },
      {
        id: 'q11-5',
        q: 'Which hook runs immediately after the random values are chosen?',
        options: ['`new()`', '`pre_randomize()`', '`post_randomize()`', '`build_phase()`'],
        answer: 2,
        explain: 'post_randomize() is the place to compute derived fields that depend on the randomised values.',
      },
      {
        id: 'q11-6',
        q: 'What does `t.randomize() with { addr > 32\'h100; }` do?',
        options: [
          'Disables all class constraints',
          'Adds an extra constraint only for this randomize() call',
          'Deletes the class constraint on addr',
          'Randomises static fields only',
        ],
        answer: 1,
        explain: 'Inline `with` constraints are combined with the class constraints for that single call.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'sv-coverage-assertions',
    phaseId: 'p3',
    order: 12,
    title: 'Functional Coverage & Assertions',
    subtitle: 'Prove your tests hit the right scenarios — and that the protocol never breaks',
    minutes: 24,
    tags: ['SystemVerilog', 'Coverage', 'SVA'],
    blocks: [
      { type: 'h', text: 'Two questions every verification project must answer' },
      {
        type: 'list',
        items: [
          '**Did we test the right things?** → functional coverage (covergroups).',
          '**Did anything illegal happen on the pins?** → assertions (SVA).',
          'Code coverage answers a third question: which RTL lines, branches and toggles were actually executed.',
        ],
      },
      { type: 'h', text: 'Functional coverage: covergroups' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A covergroup for a transaction',
        code: `class Transaction;
    rand bit [31:0] addr;
    rand bit [7:0]  data;
    rand bit        write;
    rand bit [2:0]  size;
endclass

covergroup cg_txn;
    option.per_instance = 1;

    cp_addr:  coverpoint addr {
        bins low  = {[0:255]};
        bins mid  = {[256:1023]};
        bins high = {[1024:4095]};
    }
    cp_write: coverpoint write;
    cp_size:  coverpoint size { bins b1 = {1}; bins b2 = {2}; bins b4 = {4}; }

    x_rw_size: cross cp_write, cp_size;
endgroup`,
      },
      {
        type: 'list',
        items: [
          'Define the covergroup once, instantiate it (`cg_txn cg = new();`) and call `cg.sample()` whenever a transaction is observed — or attach a sampling clock event.',
          '`bins` name the buckets you care about. `cross` measures combinations (e.g., read/write × size).',
          'Read coverage with `cg.get_inst_coverage()` or from the simulator’s coverage report.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Coverage closure',
        text: 'Define a model of what must be tested (coverpoints, crosses, transitions). Run random seeds until coverage stops increasing, then add directed tests or tighten constraints for the holes.',
      },
      { type: 'h', text: 'Assertions: immediate vs concurrent' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Immediate and concurrent assertions',
        code: `// Immediate: checked where it executes (testbench or always block)
always_comb begin
    if (!rst_n) a_no_write_in_reset: assert (!(write && psel))
        else $error("write during reset");
end

// Concurrent: sampled on clock edges, can span cycles
property p_valid_stable;
    @(posedge clk) disable iff (!rst_n)
    (valid && !ready) |=> $stable(payload);
endproperty
a_valid_stable: assert property (p_valid_stable)
    else $error("payload changed while stalled");`,
      },
      {
        type: 'table',
        headers: ['SVA operator', 'Meaning'],
        rows: [
          ['`|->`', 'Overlapping implication: consequent checked on the same clock tick'],
          ['`|=>`', 'Non-overlapping implication: consequent checked on the next clock tick'],
          ['`##n` / `##[min:max]`', 'Delay of n cycles (or within a range)'],
          ['`$rose(x)` / `$fell(x)`', 'x changed 0→1 / 1→0 since the previous tick'],
          ['`$stable(x)` / `$past(x, n)`', 'x equals its previous value / its value n ticks ago'],
          ['`disable iff (rst)`', 'Property is disabled while reset is active'],
          ['`cover property`', 'Records that a sequence occurred (assertion coverage)'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Bind assertions to any DUT',
        text: 'You can attach an assertion module to an existing DUT instance without touching the RTL: `bind dut apb_sva u_sva (.pclk(clk), ...);`',
      },
      { type: 'h', text: 'Describing the VALID/READY handshake' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Hold-until-ready property',
        code: `// Once valid is asserted, it must stay asserted with stable payload until accepted
property p_hold_until_ready;
    @(posedge clk) disable iff (!rst_n)
    (valid && !ready) |=> (valid && $stable(payload));
endproperty`,
      },
      { type: 'h', text: 'The coverage-driven verification loop' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Write the verification plan: features and scenarios.',
          'Build the testbench and agents.',
          'Write covergroups and assertions.',
          'Run constrained-random seeds.',
          'Merge coverage and analyze the holes.',
          'Adjust constraints or add directed tests.',
          'Repeat until coverage goals are met and all assertions are clean.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q12-1',
        q: 'Functional coverage measures:',
        options: [
          'Which RTL lines were executed',
          'Whether the intended scenarios, values and combinations were exercised',
          'How fast the simulation runs',
          'The number of bugs found',
        ],
        answer: 1,
        explain: 'Functional coverage is user-defined (covergroups) and reflects the verification plan’s intent, independent of the RTL implementation.',
      },
      {
        id: 'q12-2',
        q: 'What does `cross cp_write, cp_size;` create?',
        options: [
          'A new coverpoint',
          'Cross coverage over the combinations of the two coverpoints',
          'A constraint',
          'An assertion',
        ],
        answer: 1,
        explain: 'Cross coverage records which value combinations were hit, e.g. write×1-byte, read×4-byte, etc.',
      },
      {
        id: 'q12-3',
        q: 'What is the difference between `|=>` and `|->` in SVA?',
        options: [
          '`|=>` checks the consequent on the next clock tick; `|->` checks it on the same tick',
          '`|=>` is faster',
          'They are identical',
          '`|=>` is only for cover properties',
        ],
        answer: 0,
        explain: '`|=>` is non-overlapping (one-cycle later); `|->` is overlapping (same cycle).',
      },
      {
        id: 'q12-4',
        q: 'Which SVA system function is true when a signal transitioned from 0 to 1?',
        options: ['`$fell(x)`', '`$rose(x)`', '`$stable(x)`', '`$past(x)`'],
        answer: 1,
        explain: '$rose(x) detects a 0→1 transition relative to the previous clock tick.',
      },
      {
        id: 'q12-5',
        q: 'What does `disable iff (!rst_n)` do in a property?',
        options: [
          'Disables checking while reset is active',
          'Resets the DUT',
          'Disables the clock',
          'Turns the assertion into a cover',
        ],
        answer: 0,
        explain: 'It prevents false failures while the design is in reset, when normal protocol rules do not apply.',
      },
      {
        id: 'q12-6',
        q: 'What is `cover property` used for?',
        options: [
          'To fail the simulation on a mismatch',
          'To record that a sequence occurred and collect assertion coverage',
          'To drive signals',
          'To define a constraint',
        ],
        answer: 1,
        explain: 'cover property observes success: it increments a coverage count when the sequence happens.',
      },
    ],
  },
];
