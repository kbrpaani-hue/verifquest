import type { Lesson } from '../../types';

export const LESSONS_DEEPDIVE_FOUNDATION: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'sva-coverage-deep-dive',
    phaseId: 'p3',
    order: 13,
    title: 'SVA & Coverage in Practice',
    subtitle: 'Write real properties, close coverage holes and debug assertions like a DV engineer',
    minutes: 26,
    tags: ['SystemVerilog', 'SVA', 'Coverage'],
    blocks: [
      { type: 'h', text: 'From syntax to a working assertion library' },
      {
        type: 'p',
        text: 'The previous lesson showed you the shape of a property and a covergroup. On a real project you need more than syntax: you need to know **when** a property is sampled, **why** an assertion can pass silently, and **how** to turn a coverage hole into a concrete test or constraint change. This lesson is the working engineer’s version.',
      },
      { type: 'h', text: 'Where assertions live' },
      {
        type: 'list',
        items: [
          '**Concurrent assertions** live in modules, interfaces, checkers or `bind` files. They are clocked, sampled, and can span many cycles.',
          '**Immediate assertions** live inside procedural code (`always_comb`, `initial`, tasks, classes). They run once where they execute and are perfect for sanity checks in a testbench or sequence.',
          '**Bind** attaches a checker module to a DUT instance without editing the RTL. Keep checkers in their own files and bind them from the testbench top.',
          '**Assume** states an input constraint for formal tools, **cover** records that something interesting happened, **assert** says it must never fail.',
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Binding a checker to a FIFO without touching its RTL',
        code: `// fifo_sva.sv — a standalone checker module
module fifo_sva #(parameter int DEPTH = 8, parameter int AW = $clog2(DEPTH)) (
    input logic          clk,
    input logic          rst_n,
    input logic          wr_en,
    input logic          rd_en,
    input logic          full,
    input logic          empty,
    input logic [AW:0]   count
);
    import uvm_pkg::*;
    \`include "uvm_macros.svh"

    // Structural invariants: checked on every clock, not just on transfers
    a_not_full_and_empty: assert property (@(posedge clk) disable iff (!rst_n)
        !(full && empty))
        else \`uvm_error("FIFO_SVA", "full and empty asserted together")

    a_count_range: assert property (@(posedge clk) disable iff (!rst_n)
        count <= DEPTH)
        else \`uvm_error("FIFO_SVA", $sformatf("count %0d exceeds DEPTH", count))

    a_full_means_count: assert property (@(posedge clk) disable iff (!rst_n)
        full == (count == DEPTH))
        else \`uvm_error("FIFO_SVA", "full flag does not match count")

    a_empty_means_count: assert property (@(posedge clk) disable iff (!rst_n)
        empty == (count == 0))
        else \`uvm_error("FIFO_SVA", "empty flag does not match count")
endmodule

// In tb_top.sv — bind every fifo instance to the checker:
// bind fifo fifo_sva #(.DEPTH(DEPTH)) u_fifo_sva (.*);`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Why bind beats copy-paste',
        text: 'Your checker stays attached to the DUT interface, not to one testbench. When the RTL is replaced or wrapped, the same `bind` statement still checks it.',
      },
      { type: 'h', text: 'The sampling model (the source of most SVA confusion)' },
      {
        type: 'p',
        text: 'A concurrent assertion samples its signals in the **preponed region** just before each clock edge. That means the values seen by the property are stable, race-free values from the moment before the edge — not whatever a testbench just drove in the active region. Use `$sampled(expr)` when you need the sampled value inside procedural code, and `$past(expr, n)` when you need an earlier tick.',
      },
      {
        type: 'list',
        items: [
          '`$rose(x)` / `$fell(x)` compare the current sample with the previous clock tick.',
          '`$stable(x)` is true when `x` equals its previous sampled value (including the first cycle, where SVA considers it stable unless you guard it).',
          '`$past(x, n)` returns the sampled value `n` clocks ago; it returns X before enough history exists, so protect it with a reset or `##n` guard.',
          '`disable iff (!rst_n)` turns checking off asynchronously while reset is active. Without it, every property fails during reset.',
          '`valid |-> ...` is **vacuously true** when `valid` is 0. That is correct, but it means an assertion that never triggers proves nothing — pair it with covers.',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'No X/Z on control signals',
        text: 'Protocol checkers should reject unknown control values explicitly: `valid |-> !$isunknown({ready, payload})` and a separate `!$isunknown({valid, ready})`. X-pessimism bugs are real RTL bugs, and they are easy to miss in waveforms.',
      },
      { type: 'h', text: 'Sequence operators you will actually use' },
      {
        type: 'table',
        headers: ['Operator', 'Meaning', 'Typical use'],
        rows: [
          ['`##n`', 'Wait exactly n clock ticks', '`req |-> ##2 ack` (two-cycle latency)'],
          ['`##[m:n]`', 'Wait between m and n ticks', '`req |-> ##[1:8] ack` (bounded response)'],
          ['`[*n]`', 'Repeat the preceding expression n times', '`valid[*3]` (three consecutive cycles)'],
          ['`[->n]`', 'n non-consecutive occurrences, ending at the last', '`req[->2] ##1 ack` (second request then ack)'],
          ['`[=n]`', 'n occurrences, not necessarily ending at the last', 'Rare; prefer explicit state checks'],
          ['`throughout`', 'The left sequence holds for the entire right sequence', '`!rst_n` not needed if using `disable iff`'],
          ['`within`', 'One sequence completes inside another', 'A byte transfer inside a frame'],
          ['`first_match`', 'Take only the first matching thread', 'Avoid multiple-attempt explosion'],
          ['`s_eventually`', 'Strong eventual: must become true in a finite time', 'Fairness-style liveness under assumptions'],
        ],
      },
      { type: 'h', text: 'A reusable VALID/READY checker' },
      {
        type: 'p',
        text: 'Almost every on-chip bus uses a VALID/READY handshake. Build the checker once, parameterize the payload width, and bind it to each channel. The two safety rules are: **VALID must not drop before READY**, and **the payload must stay stable while stalled**.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'ready_valid_checker.sv',
        code: `module ready_valid_checker #(
    parameter int    W    = 8,
    parameter string NAME = "rv"
) (
    input logic         clk,
    input logic         rst_n,
    input logic         valid,
    input logic         ready,
    input logic [W-1:0] payload
);
    import uvm_pkg::*;
    \`include "uvm_macros.svh"

    // 1. Control signals must be known after reset
    a_ctrl_known: assert property (@(posedge clk) disable iff (!rst_n)
        !$isunknown(valid) && !$isunknown(ready))
        else \`uvm_error("RV_SVA", $sformatf("%s: valid/ready is X/Z", NAME))

    // 2. A source must not withdraw VALID before the handshake completes
    a_valid_held: assert property (@(posedge clk) disable iff (!rst_n)
        valid && !ready |=> valid)
        else \`uvm_error("RV_SVA", $sformatf("%s: VALID dropped before READY", NAME))

    // 3. Payload must stay stable while stalled, and known when valid
    a_payload_stable: assert property (@(posedge clk) disable iff (!rst_n)
        valid && !ready |=> $stable(payload))
        else \`uvm_error("RV_SVA", $sformatf("%s: payload changed while stalled", NAME))

    a_payload_known: assert property (@(posedge clk) disable iff (!rst_n)
        valid |-> !$isunknown(payload))
        else \`uvm_error("RV_SVA", $sformatf("%s: payload contains X/Z while VALID", NAME))

    // Covers prove the assertions are exercised, not just vacuous.
    // Vacuity: an implication is true when its antecedent is false, so a cover
    // that sees a stalled handshake is the only proof this checker really ran.
    c_handshake: cover property (@(posedge clk) disable iff (!rst_n)
        valid && ready);
    c_stalled_then_accepted: cover property (@(posedge clk) disable iff (!rst_n)
        (valid && !ready) ##[1:4] (valid && ready));
endmodule`,
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Assertions check safety; covers prove they ran',
        text: 'A run with zero assertion failures and zero cover hits is suspicious, not clean. Track assertion cover counts in every regression and fail sign-off if important covers stay at zero.',
      },
      { type: 'h', text: 'Coverage that measures the verification plan' },
      {
        type: 'p',
        text: 'Functional coverage is part of the test plan, not a decoration on the testbench. Every bin should map to a feature or scenario in the plan. Write the covergroup from the plan first, then build stimulus to hit it.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A transaction covergroup with bins, transitions, crosses and exclusions',
        code: `class txn;
    rand bit [31:0] addr;
    rand bit [2:0]  size;
    rand bit        write;
    rand bit [1:0]  burst;
endclass

covergroup cg_txn with function sample(txn t);
    option.per_instance = 1;
    option.goal = 100;

    cp_addr: coverpoint t.addr {
        bins low   = {[32'h0000_0000 : 32'h0000_00FF]};
        bins mid   = {[32'h0000_0100 : 32'h0000_0FFF]};
        bins high  = {[32'h0000_1000 : 32'h0000_FFFF]};
        bins other = default;
    }

    cp_size: coverpoint t.size {
        bins b1 = {0};   // 1 byte
        bins b2 = {1};   // 2 bytes
        bins b4 = {2};   // 4 bytes
        illegal_bins too_big = {[3:7]};  // must never be generated
    }

    cp_write: coverpoint t.write {
        bins read  = {0};
        bins write = {1};
    }

    cp_burst: coverpoint t.burst {
        bins single = {0};
        bins incr   = {1};
        bins wrap   = {2};
        ignore_bins reserved = {3};
    }

    // Every (read/write × address region × size) combination matters...
    x_op_addr_size: cross cp_write, cp_addr, cp_size {
        // ...except 4-byte accesses in the lowest 3 bytes (misaligned by design)
        ignore_bins low_unused = binsof(cp_addr.low) && binsof(cp_size.b4);
    }

    // Transitions are coverage too: back-to-back reads and write→read switches
    cp_op_trans: coverpoint t.write {
        bins read_to_write = (0 => 1);
        bins write_to_read = (1 => 0);
    }
endgroup`,
      },
      {
        type: 'table',
        headers: ['Construct', 'When to use it', 'Gotcha'],
        rows: [
          ['`bins`', 'Name the meaningful ranges/values from the plan', 'Add a `default` or you silently miss everything else'],
          ['`illegal_bins`', 'Values that must never occur (e.g. illegal size)', 'Hitting one is a simulation error — make sure the constraint really forbids it'],
          ['`ignore_bins`', 'Exclude don’t-care combinations from a cross', 'Document every ignore; reviewers will ask'],
          ['Transition bins `(a => b)`', 'Ordering and back-to-back behaviour', 'Covers adjacent samples only'],
          ['`option.per_instance`', 'Separate coverage per covergroup instance', 'Type coverage merges all instances; know which number you report'],
          ['`get_inst_coverage()`', 'Print progress in `report_phase`', 'Returns a real (0..100), not a percentage integer'],
        ],
      },
      { type: 'h', text: 'Closing a coverage hole: a worked loop' },
      {
        type: 'p',
        text: 'Suppose the FIFO covergroup reports 78%, with three holes. Do not add random seeds and hope. For each hole, ask **why** it is missing, then change the plan, constraint, or test.',
      },
      {
        type: 'table',
        headers: ['Hole', 'Likely root cause', 'Fix'],
        rows: [
          ['`full` never hit', 'Random `wr_en`/`rd_en` balanced, so occupancy stays near half-full', 'Bias the generator: long write bursts, or a directed fill-to-full test'],
          ['Simultaneous read+write at `full` never hit', 'Constraint excludes read when full, or both never high together', 'Add an explicit constraint mode for same-cycle read+write and a coverpoint for it'],
          ['Wrap-around not hit', 'Queue depth never reaches the pointer wrap boundary', 'Push/pop more than DEPTH times in one test and cover the pointer MSB transition'],
          ['Error response never hit', 'Stimulus only uses legal addresses', 'Add negative tests: unaligned address, out-of-range address, illegal size'],
          ['100% but bug still escaped', 'Coverage model is too coarse, or checking is missing', 'Add bins for the untested behaviour and pair every scenario with a scoreboard/assertion'],
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: '100% coverage is not 100% verified',
        text: 'Coverage shows you ran the scenario; only a checker shows the DUT behaved correctly. A hole is a question, not automatically a bug: answer it with data (a cover hit, a waived bin with a reason, or a new test).',
      },
      { type: 'h', text: 'Debugging a failing assertion' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Read the first failure, not the last.** Assertions cascade: a reset problem or a single protocol glitch produces hundreds of failures after the root cause.',
          '**Check reset and time zero.** Is `disable iff (!rst_n)` active during reset? Are `$past`/`$rose` used before enough history exists?',
          '**Confirm what was sampled.** In the waveform, inspect the clock edge and the preponed values; add `$sampled(...)` or `$display` in the action block if needed.',
          '**Reproduce with the same seed.** Then identify the exact cycle where expected and observed diverge.',
          '**Classify the bug:** RTL bug, testbench/stimulus bug (e.g. driver changed payload too early), or assertion bug (wrong clock/sampling/reset).',
          '**Fix and add a cover or directed test** so this scenario stays exercised in every future regression.',
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A diagnostic action block',
        code: `a_setup_to_access: assert property (@(posedge pclk) disable iff (!preset_n)
    (psel && !penable) |=> (psel && penable))
    else $error("APB setup→access failed at %0t: psel=%b penable=%b pready=%b",
                $time, $sampled(psel), $sampled(penable), $sampled(pready));`,
      },
      { type: 'h', text: 'Practice: write these three checks' },
      {
        type: 'list',
        ordered: true,
        items: [
          'A round-robin arbiter grants at most one requester per cycle: write an assertion for one-hot grant and a cover for a request that waits more than two cycles.',
          'A FIFO must never be both full and empty: write a concurrent assertion and a cover for full → not-full.',
          'An APB master must hold PADDR, PWRITE and PWDATA stable while PSEL && PENABLE && !PREADY: write the property, and explain why `$stable` must be checked on the next cycle with `|=>`.',
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Model answers',
        code: `// 1. One-hot grant, and no grant when nobody requests
a_grant_onehot: assert property (@(posedge clk) disable iff (!rst_n)
    $onehot0(gnt))
    else $error("grant is not one-hot: %b", gnt);
a_grant_has_request: assert property (@(posedge clk) disable iff (!rst_n)
    |gnt |-> |req)
    else $error("grant without request");
c_long_wait: cover property (@(posedge clk) disable iff (!rst_n)
    (|req && !(|gnt)) [*3] ##1 (|gnt));

// 2. FIFO flags
a_full_not_empty: assert property (@(posedge clk) disable iff (!rst_n)
    !(full && empty));
c_full_to_not_full: cover property (@(posedge clk) disable iff (!rst_n)
    full ##1 !full);

// 3. APB stable during wait states
property p_apb_stable_in_wait;
    @(posedge pclk) disable iff (!preset_n)
    (psel && penable && !pready) |=>
        ($stable(paddr) && $stable(pwrite) && (!pwrite || $stable(pwdata)));
endproperty
a_apb_stable_in_wait: assert property (p_apb_stable_in_wait);
// |=> is required because SVA samples before the clock edge: the values held
// during the stalled cycle must still be present at the next sampled edge.`,
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'What to take to your next testbench',
        text: 'Bind standalone checkers, guard with reset, check control X/Z and payload stability, cover every assertion, map covergroups to the plan, and treat each hole as a question with a concrete root cause.',
      },
    ],
    quiz: [
      {
        id: 'q18-1',
        q: 'When does a concurrent assertion sample the signals in its property?',
        options: [
          'In the active region after testbench drives',
          'In the preponed region just before the clock edge',
          'Only when the action block runs',
          'At the end of the simulation',
        ],
        answer: 1,
        explain: 'Concurrent assertions use sampled values from the preponed region, which makes them race-free with respect to testbench and RTL activity in the same time step.',
      },
      {
        id: 'q18-2',
        q: 'What does `valid && !ready |=> $stable(payload)` check?',
        options: [
          'On a stalled cycle, the payload must be unchanged at the next clock tick',
          'The payload must change every cycle',
          'VALID must drop when READY is low',
          'The handshake completed this cycle',
        ],
        answer: 0,
        explain: 'When VALID is high and READY is low, the transfer is stalled. `|=>` moves to the next tick and requires the payload to equal its previous sampled value.',
      },
      {
        id: 'q18-3',
        q: 'What is the difference between `illegal_bins` and `ignore_bins` in a covergroup?',
        options: [
          'They are identical',
          'Hitting `illegal_bins` causes an error; `ignore_bins` excludes values from coverage calculation',
          '`ignore_bins` causes an error; `illegal_bins` is just a label',
          'Both only work in crosses',
        ],
        answer: 1,
        explain: '`illegal_bins` flags a forbidden value when sampled (usually a simulation error). `ignore_bins` removes unwanted combinations (often from a cross) from the coverage score.',
      },
      {
        id: 'q18-4',
        q: 'An assertion `valid |-> !$isunknown(payload)` passes every cycle but `cover property (valid)` is never hit. What does that mean?',
        options: [
          'The payload is proven correct',
          'The assertion is only passing vacuously because `valid` never occurred',
          'The clock is missing',
          'Cover properties cannot be used with assertions',
        ],
        answer: 1,
        explain: 'Implications are true when the antecedent is false. Without a cover hit for `valid`, there is no evidence the assertion body was ever exercised.',
      },
      {
        id: 'q18-5',
        q: 'A coverpoint for `full` never hits. What is the best next step?',
        options: [
          'Raise the random seed count and hope',
          'Delete the coverpoint so coverage reads 100%',
          'Find the cause (constraints, test scenario or unreachable state) and add a directed test or bias the generator',
          'Disable the assertions',
        ],
        answer: 2,
        explain: 'Coverage holes are investigated, not hidden. Determine whether the scenario is reachable and missing from stimulus, or unreachable and should be documented as an exclusion.',
      },
      {
        id: 'q18-6',
        q: 'Which statement is true about `disable iff (!rst_n)`?',
        options: [
          'It resets the DUT when an assertion fails',
          'It turns off checking while reset is active so protocol rules do not falsely fail',
          'It turns an assert into a cover',
          'It delays the assertion by one clock',
        ],
        answer: 1,
        explain: 'Reset makes normal protocol behaviour undefined. `disable iff` asynchronously disables the property while reset is asserted, preventing false failures during reset.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'fifo-verification-project',
    phaseId: 'p4',
    order: 15,
    title: 'Project: Verify a Synchronous FIFO',
    subtitle: 'A complete self-checking SystemVerilog testbench with a reference model, SVA and coverage',
    minutes: 30,
    tags: ['Project', 'FIFO', 'Scoreboard', 'Coverage'],
    blocks: [
      { type: 'h', text: 'Why a FIFO is the perfect first project' },
      {
        type: 'p',
        text: 'A synchronous FIFO is small enough to understand completely, yet it has pointers, flags, simultaneous read/write, full/empty corner cases and data ordering — every ingredient of a real verification problem. Build this once and you can reuse the architecture for almost any block.',
      },
      { type: 'h', text: 'The spec we are verifying' },
      {
        type: 'table',
        headers: ['Signal', 'Direction', 'Meaning'],
        rows: [
          ['`clk`', 'Input', 'Rising-edge clock'],
          ['`rst_n`', 'Input', 'Asynchronous active-low reset — empties the FIFO'],
          ['`wr_en`', 'Input', 'Request to write `wdata`'],
          ['`rd_en`', 'Input', 'Request to read `rdata`'],
          ['`wdata`', 'Input', '8-bit write data'],
          ['`rdata`', 'Output', '8-bit read data, valid when a read is accepted'],
          ['`full`', 'Output', 'High when `count == DEPTH`'],
          ['`empty`', 'Output', 'High when `count == 0`'],
        ],
      },
      {
        type: 'list',
        items: [
          '`DEPTH = 8`, data width 8 bits. `full` and `empty` are combinational from the occupancy count.',
          'A write is **accepted** when `wr_en && !full`; a read is **accepted** when `rd_en && !empty`.',
          'Accepted write only: push `wdata`; count + 1. Accepted read only: pop the oldest entry; count − 1.',
          'Both accepted in the same cycle: push and pop together; count unchanged; `rdata` is the oldest entry (read-before-write when full? See below).',
          'When full and both `wr_en` and `rd_en` are high: the read is accepted, the write is **ignored** (the FIFO was full at the start of the cycle).',
          'When empty and both are high: the write is accepted, the read is ignored (nothing to read at the start of the cycle).',
          'A read when empty returns undefined data and leaves the FIFO unchanged; a write when full is ignored.',
          'Reset clears count and pointers; `full = 0`, `empty = 1`.',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Write down ambiguous corner cases first',
        text: '“Simultaneous read and write” can mean different things at full/empty. The rules above are our contract. If the RTL disagrees, that is either a DUT bug or a spec discussion — never guess silently.',
      },
      { type: 'h', text: 'Reference model in 20 lines' },
      {
        type: 'p',
        text: 'The reference model is plain SystemVerilog code with no DUT dependencies. It tells the scoreboard what the FIFO should contain after every accepted operation.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fifo_model.sv',
        code: `class fifo_model #(parameter int DEPTH = 8);
    bit [7:0] q[$];

    function bit full();  return q.size() == DEPTH; endfunction
    function bit empty(); return q.size() == 0;     endfunction

    // Returns the expected read data (or null if no read was accepted)
    function void step(input bit wr_en, input bit rd_en,
                       input bit [7:0] wdata, output bit rd_accepted,
                       output bit [7:0] rdata);
        bit wr_accepted = wr_en && !full();
        rd_accepted     = rd_en && !empty();
        rdata           = 8'h00;
        if (rd_accepted) rdata = q.pop_front();
        if (wr_accepted) q.push_back(wdata);
    endfunction

    function void reset(); q.delete(); endfunction
endclass`,
      },
      { type: 'h', text: 'Step 1 — The DUT (so you have something to verify)' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'sync_fifo.sv',
        code: `module sync_fifo #(parameter int DEPTH = 8, parameter int AW = $clog2(DEPTH)) (
    input  logic          clk,
    input  logic          rst_n,
    input  logic          wr_en,
    input  logic          rd_en,
    input  logic [7:0]    wdata,
    output logic [7:0]    rdata,
    output logic          full,
    output logic          empty
);
    logic [7:0] mem [0:DEPTH-1];
    logic [AW-1:0] wr_ptr, rd_ptr;
    logic [AW:0]   count;

    wire wr_acc = wr_en && !full;
    wire rd_acc = rd_en && !empty;

    assign full  = (count == DEPTH);
    assign empty = (count == 0);

    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            wr_ptr <= '0;
            rd_ptr <= '0;
            count  <= '0;
        end else begin
            if (wr_acc) begin
                mem[wr_ptr] <= wdata;
                wr_ptr      <= wr_ptr + 1'b1;
            end
            if (rd_acc) begin
                rdata  <= mem[rd_ptr];
                rd_ptr <= rd_ptr + 1'b1;
            end
            case ({wr_acc, rd_acc})
                2'b10:   count <= count + 1'b1;
                2'b01:   count <= count - 1'b1;
                default: count <= count;
            endcase
        end
    end
endmodule`,
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Notice the read data timing',
        text: 'This DUT registers `rdata` on the clock edge where the read is accepted, so it is valid in the cycle **after** the handshake. Your scoreboard must sample it on the next clock, not the same cycle. Always confirm output timing against the spec or SVA.',
      },
      { type: 'h', text: 'Step 2 — Interface, driver and monitor' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fifo_if.sv — interface with a clocking block',
        code: `interface fifo_if (input logic clk);
    logic       rst_n;
    logic       wr_en, rd_en;
    logic [7:0] wdata, rdata;
    logic       full, empty;
    logic       wr_acc, rd_acc;   // driven by monitor for coverage/scoreboard

    clocking drv_cb @(posedge clk);
        default input #1step output #0;
        output wr_en, rd_en, wdata;
    endclocking

    clocking mon_cb @(posedge clk);
        default input #1step;
        input rst_n, wr_en, rd_en, wdata, rdata, full, empty;
    endclocking
endinterface`,
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fifo_monitor.sv — reconstruct accepted operations',
        code: `class fifo_monitor extends uvm_monitor;
    \`uvm_component_utils(fifo_monitor)
    virtual fifo_if vif;
    uvm_analysis_port #(fifo_obs) ap;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        ap = new("ap", this);
    endfunction

    task run_phase(uvm_phase phase);
        forever begin
            @(vif.mon_cb);
            if (!vif.mon_cb.rst_n) continue;
            // Publish every cycle after reset: the scoreboard needs idle cycles too
            // so it can compare rdata from a read accepted on the previous cycle.
            fifo_obs o = fifo_obs::type_id::create("o");
            o.wr_en    = vif.mon_cb.wr_en;
            o.rd_en    = vif.mon_cb.rd_en;
            o.wdata    = vif.mon_cb.wdata;
            o.rdata    = vif.mon_cb.rdata;
            o.full     = vif.mon_cb.full;
            o.empty    = vif.mon_cb.empty;
            ap.write(o);
        end
    endtask
endclass`,
      },
      {
        type: 'p',
        text: 'Because `rdata` appears one cycle after a read is accepted, the monitor can also carry a one-cycle-delayed `rd_accepted` flag and publish a separate “read data observed” transaction. Pick one convention and document it so expected and actual stay aligned.',
      },
      { type: 'h', text: 'Step 3 — Directed corner cases first' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Reset:** assert `rst_n = 0`, check `empty = 1`, `full = 0`, no writes accepted while in reset.',
          '**Single push/pop:** write `0xA5`, read it back, check the value and that `empty` returns high.',
          '**Fill to full:** write DEPTH values, check `full` after the last accepted write; attempt one extra write and confirm it is ignored.',
          '**Drain to empty:** read all values in FIFO order; check `empty`; attempt an extra read and confirm it is ignored.',
          '**Pointer wrap:** push/pop at least 2 × DEPTH items so both pointers wrap past the end of the memory array.',
          '**Simultaneous operations:** at empty (read ignored, write accepted), at full (write ignored, read accepted), and mid-occupancy (both accepted, count unchanged, data order preserved).',
          '**Reset with data inside:** fill halfway, assert reset, confirm the FIFO is empty and no stale data leaks out.',
        ],
      },
      {
        type: 'p',
        text: 'Write each directed test as a short sequence of `push`/`pop` driver tasks and a scoreboard check. Every test must end with a summary: `matched=… mismatched=…` and a non-zero exit if anything failed.',
      },
      { type: 'h', text: 'Step 4 — Constrained-random stress with a scoreboard' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fifo_scoreboard.sv (sketch)',
        code: `class fifo_scoreboard extends uvm_scoreboard;
    \`uvm_component_utils(fifo_scoreboard)
    uvm_analysis_imp #(fifo_obs, fifo_scoreboard) imp;
    fifo_model #(8) model = new();
    int matched, mismatched;
    bit pending_rd;
    bit [7:0] pending_exp;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        imp = new("imp", this);
    endfunction

    function void write(fifo_obs o);
        bit rd_acc;
        bit [7:0] exp_rdata;
        bit pre_full  = model.full();   // flags sampled before this cycle's update
        bit pre_empty = model.empty();

        // 1. Compare the DUT's visible flags with the pre-cycle model state
        if (o.full !== pre_full || o.empty !== pre_empty) begin
            mismatched++;
            \`uvm_error("FIFO_SCB", $sformatf("flags full=%b empty=%b, expected full=%b empty=%b",
                       o.full, o.empty, pre_full, pre_empty))
        end

        // 2. Advance the model with this cycle's accepted operations
        rd_acc = o.rd_en && !pre_empty;
        model.step(o.wr_en, o.rd_en, o.wdata, rd_acc, exp_rdata);

        // 3. rdata was registered: compare it one cycle after an accepted read.
        if (pending_rd) begin
            if (o.rdata !== pending_exp) begin
                mismatched++;
                \`uvm_error("FIFO_SCB", $sformatf("rdata=0x%02h expected 0x%02h", o.rdata, pending_exp))
            end else matched++;
        end
        pending_rd  = rd_acc;
        pending_exp = exp_rdata;
    endfunction

    function void report_phase(uvm_phase phase);
        \`uvm_info("FIFO_SCB", $sformatf("matched=%0d mismatched=%0d", matched, mismatched), UVM_LOW)
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Modeling the output timing is half the scoreboard',
        text: 'If your DUT registers `rdata`, comparing it in the same cycle as the read handshake creates false mismatches. Either align with a pending-read slot (as above) or add a monitor output transaction delayed by one clock.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Random test loop (in the test)',
        code: `task run_phase(uvm_phase phase);
    phase.raise_objection(this);
    reset_dut();

    // 10,000 random cycles: heavy on writes, reads, and bursts of each
    repeat (10000) begin
        @(vif.drv_cb);
        vif.drv_cb.wr_en <= ($urandom_range(0, 99) < 55);
        vif.drv_cb.rd_en <= ($urandom_range(0, 99) < 45);
        vif.drv_cb.wdata <= $urandom_range(0, 255);
    end

    // Drain whatever is left so the scoreboard checks the tail too
    drain();
    phase.drop_objection(this);
endtask`,
      },
      { type: 'h', text: 'Step 5 — Bind SVA invariants' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fifo_invariants.sv (bind to sync_fifo)',
        code: `module fifo_invariants #(parameter int DEPTH = 8, parameter int AW = $clog2(DEPTH)) (
    input logic clk, input logic rst_n,
    input logic wr_en, input logic rd_en, input logic full, input logic empty,
    input logic [AW:0] count
);
    import uvm_pkg::*;
    \`include "uvm_macros.svh"
    wire wr_acc = wr_en && !full;
    wire rd_acc = rd_en && !empty;

    a_not_both_flags: assert property (@(posedge clk) disable iff (!rst_n)
        !(full && empty))
        else \`uvm_error("FIFO_INV", "full and empty both high")
    a_count_bound: assert property (@(posedge clk) disable iff (!rst_n)
        count <= DEPTH)
        else \`uvm_error("FIFO_INV", "count out of range")
    a_flags_match_count: assert property (@(posedge clk) disable iff (!rst_n)
        (full == (count == DEPTH)) && (empty == (count == 0)))
        else \`uvm_error("FIFO_INV", "flag mismatch with count")
    a_count_write: assert property (@(posedge clk) disable iff (!rst_n)
        wr_acc && !rd_acc |=> count == $past(count) + 1)
        else \`uvm_error("FIFO_INV", "count did not increment on write")
    a_count_read: assert property (@(posedge clk) disable iff (!rst_n)
        rd_acc && !wr_acc |=> count == $past(count) - 1)
        else \`uvm_error("FIFO_INV", "count did not decrement on read")
    a_count_both: assert property (@(posedge clk) disable iff (!rst_n)
        wr_acc && rd_acc |=> count == $past(count))
        else \`uvm_error("FIFO_INV", "count changed on simultaneous read+write")
endmodule
// bind sync_fifo fifo_invariants #(.DEPTH(DEPTH)) u_inv (.*);`,
      },
      { type: 'h', text: 'Step 6 — Coverage model' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'fifo_coverage — occupancy, simultaneous operations and flag transitions',
        code: `covergroup cg_fifo with function sample(bit wr_acc, bit rd_acc, int count, bit full, bit empty);
    option.per_instance = 1;
    cp_wr: coverpoint wr_acc { bins no = {0}; bins yes = {1}; }
    cp_rd: coverpoint rd_acc { bins no = {0}; bins yes = {1}; }
    cp_occ: coverpoint count {
        bins empty      = {0};
        bins one        = {1};
        bins low_mid    = {[2:3]};
        bins high_mid   = {[4:5]};
        bins nearly_full = {[6:7]};
        bins full       = {8};
    }
    x_op_occ: cross cp_wr, cp_rd, cp_occ {
        // At full, a write is never accepted; at empty, a read is never accepted.
        ignore_bins full_no_read  = binsof(cp_occ.full) && binsof(cp_rd.no);
        ignore_bins empty_no_write = binsof(cp_occ.empty) && binsof(cp_wr.no);
    }
    cp_full_trans: coverpoint full { bins enter = (0 => 1); bins leave = (1 => 0); }
    cp_empty_trans: coverpoint empty { bins leave = (0 => 1); bins enter = (1 => 0); }
endgroup`,
      },
      {
        type: 'p',
        text: 'Sample the covergroup on every clock using accepted operations and the visible count, and print `get_inst_coverage()` in the report phase. You should see the cross drive you to fill, drain and run simultaneous operations at every occupancy level.',
      },
      { type: 'h', text: 'Step 7 — Inject bugs and prove the bench catches them' },
      {
        type: 'table',
        headers: ['Bug you inject in the DUT', 'What should catch it'],
        rows: [
          ['`full = (count == DEPTH-1)` (off-by-one)', 'Count/flag invariant, fill-to-full directed test, coverage never reaches full'],
          ['Write accepted when full (overwrite oldest entry)', 'Scoreboard rdata mismatch on the next reads, count invariant'],
          ['`rd_ptr` wraps at DEPTH-1 instead of DEPTH (e.g. 3-bit pointer on DEPTH=8)', 'Pointer-wrap test and random stress produce wrong order'],
          ['Simultaneous read+write drops the write at mid-occupancy', 'Count invariant and scoreboard data mismatch'],
          ['Reset leaves `full` high', 'Reset directed test, flag invariant after reset'],
          ['`rdata` not registered (combinational read)', 'Pending-read alignment in scoreboard (or a timing assertion) fails'],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'A testbench is only as good as the bugs it catches',
        text: 'Injecting deliberate bugs is the fastest way to find holes in your checker. If a mutant survives your regression, your testbench has a blind spot — not the mutant.',
      },
      { type: 'h', text: 'Deliverables and self-review' },
      {
        type: 'list',
        items: [
          'RTL (`sync_fifo.sv`), interface, transaction, driver, monitor, scoreboard, coverage, SVA checker and tests.',
          'A one-command regression that runs directed + random tests across at least 10 seeds and exits non-zero on any mismatch or assertion failure.',
          'Printed scoreboard summary (`matched`, `mismatched=0`) and coverage report for each seed.',
          'A short README explaining the spec decisions (full/empty simultaneous rules), the scoreboard timing convention, and the bug-injection results.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q19-1',
        q: 'In the FIFO spec above, what happens when the FIFO is full and both `wr_en` and `rd_en` are high?',
        options: [
          'The write is accepted and the read is ignored',
          'Both are accepted and count stays the same',
          'The read is accepted and the write is ignored',
          'Neither is accepted',
        ],
        answer: 2,
        explain: 'Acceptance is decided from the state at the start of the cycle: the FIFO is full, so the write is not accepted, but it is not empty, so the read is accepted. Count decreases by one.',
      },
      {
        id: 'q19-2',
        q: 'Why must the scoreboard compare registered `rdata` one cycle after the read handshake?',
        options: [
          'Because the DUT registers `rdata` on the read-accepted clock edge, so new data appears after that edge',
          'Because SVA samples signals one cycle late',
          'Because the monitor adds a delay',
          'Because read data is always X in the same cycle',
        ],
        answer: 0,
        explain: 'A registered output updates on the clock edge of the accepted read, so it is visible in the following cycle. Comparing in the same cycle would always look like a mismatch.',
      },
      {
        id: 'q19-3',
        q: 'During random stress, why drain the FIFO before dropping the objection?',
        options: [
          'To make the simulation faster',
          'So every entry written is eventually read and checked by the scoreboard',
          'To reset the pointer to zero',
          'To avoid running assertions after the test',
        ],
        answer: 1,
        explain: 'Data still sitting in the FIFO when the test ends is never observed on `rdata`; draining turns it into checkable output and also exercises the tail of the queue.',
      },
      {
        id: 'q19-4',
        q: 'Which check best catches a DUT where `full` is asserted one entry too early?',
        options: [
          'A check that `rdata` is 8 bits wide',
          'An invariant comparing `full` with the reference count, plus coverage that full is reachable',
          'Disabling the write enable after 8 cycles',
          'Only running the simulation longer',
        ],
        answer: 1,
        explain: 'A reference-model flag comparison detects the mismatch immediately, and the directed fill test or coverage check exposes that the real full state is never reached.',
      },
      {
        id: 'q19-5',
        q: 'What does bug injection (mutating the DUT on purpose) tell you?',
        options: [
          'Whether the testbench detects realistic failures, revealing blind spots',
          'That the DUT is synthesizable',
          'How fast the simulator runs',
          'Whether coverage is 100%',
        ],
        answer: 0,
        explain: 'A mutant that survives without any scoreboard mismatch or assertion failure means the testbench does not check that behaviour yet. It is a direct measure of checker quality.',
      },
      {
        id: 'q19-6',
        q: 'What is the correct order of checking a FIFO burst with simultaneous `wr_en` and `rd_en` in the reference model?',
        options: [
          'Push `wdata` first, then pop — so at full the write is accepted',
          'Pop first (if not empty), then push (if the FIFO was not full at the start of the cycle)',
          'Ignore both whenever both are requested',
          'Clear the model and restart from empty',
        ],
        answer: 1,
        explain: 'Acceptance uses the pre-cycle full/empty flags: pop the old value first for an accepted read, then push the new value only if the FIFO was not full at the start of the cycle. That preserves read-before-write ordering.',
      },
    ],
  },
];
