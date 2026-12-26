import type { Lesson } from '../../types';

export const LESSONS_DEEPDIVE_CAREER: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'interview-coding-drills',
    phaseId: 'p7',
    order: 25,
    title: 'Interview Coding Drills',
    subtitle: 'Live SystemVerilog drills — FSMs, constraints, SVA, scoreboards and debugging answers',
    minutes: 30,
    tags: ['Interview', 'SystemVerilog', 'Coding'],
    blocks: [
      { type: 'h', text: 'What a live coding round is really testing' },
      {
        type: 'p',
        text: 'Interviewers do not expect a perfect, synthesizable production block in 20 minutes. They watch how you **clarify the problem, choose a structure, write legal SystemVerilog, handle edge cases, and check your own work**. Think out loud, name your assumptions, and test your code with a tiny example before you declare it done.',
      },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Clarify:** input types (2-state or 4-state?), reset style, latency, clocking, and what must happen on illegal or idle inputs.',
          '**Plan out loud:** “I’ll use a 4-state Mealy FSM because the output depends on the current input.”',
          '**Write the simplest legal code first**, then optimise or parameterise if asked.',
          '**Handle corners:** reset, idle cycles, simultaneous events, overflow, backpressure, X on control.',
          '**Self-test:** walk through two or three input sequences and state the expected outputs and cycles.',
        ],
      },
      { type: 'h', text: 'Drill 1 — SystemVerilog semantics rapid-fire' },
      {
        type: 'table',
        headers: ['Question', 'Answer in one line'],
        rows: [
          ['`=` vs `<=`', 'Blocking for combinational code; non-blocking for sequential clocked code — it models flip-flops and prevents races. Never mix both on the same variable.'],
          ['`==` vs `===`', '`==` is logical equality and returns X if an operand has X/Z; `===` is case equality and treats X and Z as literal values (not synthesizable — for testbench checks).'],
          ['`logic` vs `wire`', 'In SV, `logic` is a variable (procedural assignment) or a single-driver net-like signal; `wire` is a net for multiple/continuous drivers. A `logic` cannot have multiple drivers.'],
          ['`always_comb` vs `always @(*)`', '`always_comb` runs at time 0, has automatic sensitivity, and checks single-driver rules for tool-friendly combinational logic.'],
          ['Why does a race happen when two `always` blocks write the same variable on posedge?', 'Execution order is nondeterministic; reading the variable may see the old or new value. Use non-blocking assignments in clocked blocks so updates land in the NBA region.'],
          ['`static` vs `automatic` lifetime', '`static` variables keep their value between calls and have one instance; `automatic` variables are created fresh per call/activation. Class methods are automatic by default; tasks/functions in modules are static unless declared automatic.'],
          ['`unique case` vs `priority case`', '`unique` asserts that exactly one branch matches; `priority` ensures the first matching branch wins. Simulators can flag violations of `unique`, which helps catch X or missing cases.'],
          ['`fork…join` vs `join_any` vs `join_none`', '`join` waits for all child processes; `join_any` waits for the first to finish; `join_none` continues parent immediately while children run in the background.'],
          ['`rand` vs `randc`', '`rand` picks any value each randomize() call; `randc` cycles through every value once before repeating.'],
          ['`solve a before b`', 'Constrains the solver to choose `a` first, then `b` — important when a dependency like alignment depends on size.'],
          ['Shallow copy vs deep copy', 'Shallow copy copies handles/values so nested objects are shared; deep copy recreates nested objects. Use `do_copy()` or `clone()` with registered fields for a deep copy.'],
          ['`$cast`', 'Checks a downcast at runtime: `if (!$cast(derived, base)) …` returns 0 and leaves the handle null on failure instead of causing a fatal error.'],
          ['2-state `bit`/`int` vs 4-state `logic`/`integer`', '2-state types cannot hold X/Z (they map to 0), so use 4-state types for DUT pins and scoreboards that must detect X/Z; 2-state is faster for random testbench data.'],
          ['`uvm_object` vs `uvm_component`', 'Components form the fixed testbench hierarchy and have phases; objects are transient items/sequences created and discarded at runtime.'],
        ],
      },
      { type: 'h', text: 'Drill 2 — FSM from a word problem' },
      {
        type: 'p',
        text: 'Classic prompt: “Write a SystemVerilog FSM that detects the overlapping sequence **1011** on a serial input `din`. The output `match` is high in the cycle the final 1 of the sequence arrives.” A **Mealy** FSM needs four states, one for each matched prefix (empty, `1`, `10`, `101`), and the output depends on the state and `din`.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'seq_det_1011.sv — overlapping Mealy sequence detector',
        code: `module seq_det_1011 (
    input  logic clk,
    input  logic rst_n,
    input  logic din,
    output logic match
);
    typedef enum logic [1:0] {
        S0 = 2'd0,   // no prefix matched
        S1 = 2'd1,   // "1"
        S2 = 2'd2,   // "10"
        S3 = 2'd3    // "101"
    } state_t;

    state_t state, next_state;

    always_comb begin
        next_state = state;        // default: hold state (no latches)
        case (state)
            S0: next_state = din ? S1 : S0;
            S1: next_state = din ? S1 : S2;   // "11" ends in "1"; "10" gives "10"
            S2: next_state = din ? S3 : S0;   // "101" gives "101"; "100" resets
            S3: next_state = din ? S1 : S2;   // "1011" is a match, new prefix "1";
                                              // "1010" ends with "10"
            default: next_state = S0;
        endcase
    end

    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) state <= S0;
        else        state <= next_state;
    end

    // Mealy output: high in S3 when the arriving bit is 1
    assign match = (state == S3) && din;
endmodule

// Self-check idea: drive 1,0,1,1,0,1,1 and expect match in cycles 4 and 7.
// The second match overlaps the first: positions 1..4 are 1011, and
// positions 4..7 are also 1011 (sharing the final 1 of the first match).`,
      },
      {
        type: 'list',
        items: [
          '**Why Mealy?** The prompt asks for the output in the cycle the final bit arrives; a Moore machine would need a fifth state (`MATCH`) and would output one cycle later.',
          '**Overlap:** after a match on `1011`, the final `1` is also the start of the next possible match, so `S3` goes to `S1` on `din=1`, not `S0`.',
          '**Idle/reset:** `rst_n` forces `S0`; `match` is 0 during reset because `state` is `S0`.',
          '**Latches:** assigning a default `next_state = state` at the top of `always_comb` and using `default` in the `case` gives full coverage of all paths.',
          '**Testbench check:** drive one bit per clock using a small task or shift register; compare against a golden queue/expected match count rather than printing waveforms.',
        ],
      },
      { type: 'h', text: 'Drill 3 — Constrained-random transaction class' },
      {
        type: 'p',
        text: 'Prompt: “Write a randomizable AXI4-Lite/AXI4 write transaction for a 64-bit bus. Addresses must be aligned to the transfer size, no burst may cross 4 KB, WRAP bursts may only use legal lengths, and WSTRB must match the byte lanes.” Write constraints separately and name them so you can disable or override one at a time.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axi_txn.sv — constraints with a dependency and derived strobes',
        code: `class axi_txn extends uvm_sequence_item;
    rand bit [31:0] addr;
    rand bit [2:0]  size;       // log2(bytes per beat), 0..3 on a 64-bit bus
    rand bit [1:0]  burst;      // 00 FIXED, 01 INCR, 10 WRAP
    rand bit [7:0]  len;        // beats - 1
    rand bit [63:0] data;
    rand bit [7:0]  strb;
    rand bit        idle_after;

    \`uvm_object_utils_begin(axi_txn)
        \`uvm_field_int(addr,  UVM_ALL_ON)
        \`uvm_field_int(size,  UVM_ALL_ON)
        \`uvm_field_int(burst, UVM_ALL_ON)
        \`uvm_field_int(len,   UVM_ALL_ON)
        \`uvm_field_int(data,  UVM_ALL_ON)
        \`uvm_field_int(strb,  UVM_ALL_ON)
    \`uvm_object_utils_end

    function new(string name = "axi_txn");
        super.new(name);
    endfunction

    constraint c_size  { size dist { 0 := 20, 1 := 20, 2 := 30, 3 := 30 }; }
    constraint c_burst { burst inside {2'b00, 2'b01, 2'b10}; }

    constraint c_len {
        len dist {
            8'd0               := 35,
            [8'd1  : 8'd3]     :/ 30,
            [8'd4  : 8'd15]    :/ 25,
            [8'd16 : 8'd63]    :/ 8,
            8'd255             := 2
        };
    }

    // WRAP is only legal for 2, 4, 8 or 16 beats
    constraint c_wrap_len {
        burst == 2'b10 -> len inside {8'd1, 8'd3, 8'd7, 8'd15};
    }

    // Start address must be aligned to the transfer size.
    // size is solved before addr so the modulus uses the chosen size.
    constraint c_align {
        solve size before addr;
        addr % (32'd1 << size) == 0;
    }

    // The whole burst must fit inside one 4 KB page
    constraint c_no_4kb_cross {
        (int'(addr[11:0]) + ((int'(len) + 1) << size)) <= 4096;
    }

    // Byte strobes must match the addressed byte lanes (full-width writes here).
    // size 0: 1 lane at lane offset addr[2:0]; size 1: 2 lanes aligned; etc.
    constraint c_strb {
        (size == 3'd0) -> strb == (8'h01 << addr[2:0]);
        (size == 3'd1) -> strb == (8'h03 << addr[2:0]);
        (size == 3'd2) -> strb == (8'h0F << addr[2:0]);
        (size == 3'd3) -> strb == 8'hFF;
    }

    constraint c_idle { idle_after dist { 0 := 60, 1 := 40 }; }
endclass

// In a test or sequence:
// if (!txn.randomize() with { burst == 2'b01; addr inside {[32'h1000:32'h1FFF]}; })
//     \`uvm_fatal("RAND", "randomize failed")`,
      },
      {
        type: 'list',
        items: [
          '**Always check the return value of `randomize()`** — a failed randomize leaves variables unchanged or unspecified and silently ruins the test.',
          '**Named constraints can be disabled:** `txn.c_no_4kb_cross.constraint_mode(0)` or `txn.constraint_mode(0)` for directed override tests.',
          '**`dist` uses `:=` for weights per value and `:/` for weights per range.** `[1:3] :/ 30` splits 30 across the range, not 30 each.',
          '**`solve … before`** matters when the solver would otherwise pick `addr` first and make the alignment constraint hard to satisfy. It does not force a particular distribution.',
          '**For sparse WSTRB tests,** disable `c_strb` and add a directed constraint that clears a subset of the active lanes.',
        ],
      },
      { type: 'h', text: 'Drill 4 — Write a covergroup and two SVA properties' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Model answer: covergroup + handshake assertions',
        code: `// 1. Covergroup for read/write x burst type x response
covergroup cg_txn with function sample(bit write, bit [1:0] burst, bit [1:0] resp);
    option.per_instance = 1;
    cp_rw:    coverpoint write;
    cp_burst: coverpoint burst {
        bins fixed = {2'b00};
        bins incr  = {2'b01};
        bins wrap  = {2'b10};
        illegal_bins reserved = {2'b11};
    }
    cp_resp:  coverpoint resp {
        bins okay   = {2'b00};
        bins slverr = {2'b10};
    }
    x_rw_burst: cross cp_rw, cp_burst;
    x_rw_resp:  cross cp_rw, cp_resp;
endgroup

// 2. Two properties for a VALID/READY channel
property p_valid_held;
    @(posedge clk) disable iff (!rst_n)
    valid && !ready |=> valid;
endproperty
a_valid_held: assert property (p_valid_held);

property p_payload_stable;
    @(posedge clk) disable iff (!rst_n)
    valid && !ready |=> $stable({addr, len, size, burst});
endproperty
a_payload_stable: assert property (p_payload_stable);

// 3. Cover that the stall actually happened
c_stalled: cover property (@(posedge clk) disable iff (!rst_n) valid && !ready);`,
      },
      { type: 'h', text: 'Drill 5 — Small functions, arrays and scoreboard data structures' },
      {
        type: 'p',
        text: 'You may be asked to write a helper function, count duplicates using an associative array, or compare expected and actual queues. Keep the code short, use `automatic` functions, and state what happens for the empty or all-zero input.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Data-structure drills you should be able to write cold',
        code: `// Count the 1s in a 32-bit word
function automatic int count_ones(bit [31:0] x);
    int n = 0;
    for (int i = 0; i < 32; i++) n += x[i];
    return n;
endfunction

// Reverse the bits
function automatic bit [31:0] reverse_bits(bit [31:0] x);
    bit [31:0] y;
    for (int i = 0; i < 32; i++) y[i] = x[31 - i];
    return y;
endfunction

// Index of the least-significant set bit, or -1 if x == 0
function automatic int first_one(bit [31:0] x);
    for (int i = 0; i < 32; i++) if (x[i]) return i;
    return -1;
endfunction

// Count duplicate addresses in a queue using an associative array
function automatic int count_duplicates(bit [31:0] addrs[$]);
    int unsigned seen[bit [31:0]];
    int dups = 0;
    foreach (addrs[i]) begin
        if (seen.exists(addrs[i])) dups++;
        seen[addrs[i]] = 1;
    end
    return dups;
endfunction

// Compare an expected queue with actual received items
// (return the index of the first mismatch, or -1 if everything matches)
function automatic int first_mismatch(bit [31:0] exp[$], bit [31:0] act[$]);
    int n = (exp.size() < act.size()) ? exp.size() : act.size();
    for (int i = 0; i < n; i++)
        if (exp[i] !== act[i]) return i;
    if (exp.size() != act.size()) return n;   // length mismatch
    return -1;
endfunction`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Scoreboard pattern you can write from memory',
        text: 'On write: push the expected value into an associative array or queue keyed by order/ID. On read: pop or look up the expected value and compare with `!==` so X/Z mismatches are caught. Count `matched` and `mismatched`, and report both in `report_phase`.',
      },
      { type: 'h', text: 'Drill 6 — Debugging questions: answer out loud' },
      {
        type: 'table',
        headers: ['Scenario', 'A strong answer'],
        rows: [
          ['Scoreboard mismatch after 10,000 random cycles', 'Reproduce with the same seed; find the first mismatch; dump the last few monitored transactions; decide whether the DUT, predictor or timing alignment is wrong; fix; add a directed test for that scenario.'],
          ['Simulation ends at time 0', 'No objection was raised in run_phase, or the test name was wrong / the interface config_db lookup fataled. Check the log for UVM_FATAL and the phase summary.'],
          ['DUT output is X right after reset', 'Reset may be synchronous or not yet released; a register without reset; an uninitialised memory read; or the testbench is sampling before reset completes. Check the waveform at the first active clock after reset.'],
          ['Directed tests pass, random tests fail', 'Directed tests cover the easy path; random finds simultaneous or back-to-back cases. Find the exact transaction pair, check for a missing corner-case rule in the spec or a race in the testbench.'],
          ['Coverage plateaus at 85%', 'List each hole, decide if it is reachable; if reachable, add a constraint bias or directed sequence; if not, add a documented ignore/waiver. Never delete coverpoints silently.'],
          ['Testbench drives DUT inputs on posedge with blocking assignments', 'Race between DUT sampling and testbench driving. Drive on the clocking block / negedge or use non-blocking assignments, and sample with `#1step` or a monitor clocking block.'],
          ['A test hangs waiting for a response', 'Add a watchdog timeout; check the driver is calling item_done(), the sequence is on the right sequencer, and the slave is not waiting for a signal the master never sends (e.g. missing WLAST).'],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Closing checklist for any live coding answer',
        text: 'Legal syntax · reset handled · no inferred latches · no race between clocked blocks · corner cases stated · a quick mental test walked through · and a sentence about how you would verify it.',
      },
    ],
    quiz: [
      {
        id: 'q25-1',
        q: 'Two `always_ff` blocks read and write the same variable on the same clock edge. What is the safest fix?',
        options: [
          'Make both blocks use blocking assignments',
          'Keep a single driver per variable and use non-blocking assignments in clocked blocks',
          'Add `#1` delays inside both blocks',
          'Move both blocks to `always_comb`',
        ],
        answer: 1,
        explain: 'Non-blocking assignments update in the NBA region, so all clocked blocks sample the pre-edge value regardless of execution order. A variable should also have only one driver to avoid races.',
      },
      {
        id: 'q25-2',
        q: 'In a Mealy sequence detector for an overlapping `1011` pattern, after a match the last input bit is `1`. Which state should the FSM move to?',
        options: [
          'The idle state, because the sequence is finished',
          'The state representing the prefix `1`, because that last 1 can start the next match',
          'The state representing `10`',
          'A dedicated match state that only exits on reset',
        ],
        answer: 1,
        explain: 'Overlapping detection reuses the final bits of one match as the prefix of the next. After `1011`, the trailing `1` is the prefix `1`, so the next state is S1.',
      },
      {
        id: 'q25-3',
        q: 'Why add `solve size before addr;` to a constraint where `addr % (1 << size) == 0`?',
        options: [
          'It makes the address distribution uniform',
          'It tells the solver to choose `size` first so the alignment constraint on `addr` is applied using the chosen size',
          'It disables the alignment constraint',
          'It converts `size` into a 2-state variable',
        ],
        answer: 1,
        explain: 'Without ordering, the solver can pick `addr` and `size` jointly in a way that skews or fails the intended distribution. `solve size before addr` makes `size` the independent choice and `addr` constrained relative to it.',
      },
      {
        id: 'q25-4',
        q: 'What does `if (!$cast(derived_h, base_h))` do when `base_h` actually points to an object of an incompatible type?',
        options: [
          'Causes a fatal simulation error',
          'Returns 0 and leaves `derived_h` null so the caller can handle the failure',
          'Silently returns the base handle without checking the type',
          'Compile-time error',
        ],
        answer: 1,
        explain: '`$cast` performs a runtime type check. In an `if` condition it returns 0 on failure without a fatal error, letting the testbench report a controlled error and continue.',
      },
      {
        id: 'q25-5',
        q: 'Given `int unsigned seen[bit [31:0]];`, what does `seen.exists(addr)` tell you?',
        options: [
          'Whether the associative array has an entry with key `addr`',
          'Whether `addr` is zero',
          'The number of entries in the array',
          'Whether the array is empty',
        ],
        answer: 0,
        explain: 'An associative array indexed by `bit [31:0]` stores values keyed by address. `exists(key)` checks for a key; `num()` or `size()` gives the count.',
      },
      {
        id: 'q25-6',
        q: 'A random test fails, but rerunning it without the same seed passes. What should you do first?',
        options: [
          'Assume it was a simulator glitch and move on',
          'Rerun with the original failing seed to reproduce it, then debug the first mismatch',
          'Delete the failing seed from the regression list',
          'Increase the number of random tests until it passes',
        ],
        answer: 1,
        explain: 'Random failures are still real failures. A logged seed lets you reproduce deterministically; only then can you inspect the waveform and fix the root cause.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'capstone-uvm-axi-lite',
    phaseId: 'p7',
    order: 26,
    title: 'Capstone: UVM AXI4-Lite Register Block',
    subtitle: 'A complete, interview-ready UVM project — spec, RAL, scoreboard, SVA, coverage, regression and bug injection',
    minutes: 35,
    tags: ['Capstone', 'UVM', 'AXI4-Lite', 'RAL', 'Project'],
    blocks: [
      { type: 'h', text: 'The project that proves you can do the job' },
      {
        type: 'p',
        text: 'Build a UVM testbench for a memory-mapped **AXI4-Lite control/status register block**. It combines everything: an agent with a real protocol driver and monitor, a register model, a scoreboard with a reference model, protocol assertions, functional coverage, a multi-seed regression and deliberate bug injection. When you can explain and demo this project, you can answer most entry-level DV interview questions with evidence.',
      },
      {
        type: 'list',
        items: [
          '**DUT:** an AXI4-Lite slave with a small register file (spec below), written by you in ~150 lines of SystemVerilog.',
          '**Environment:** UVM agent (driver, sequencer, monitor), RAL model + adapter + predictor, scoreboard with a reference model, coverage subscriber, SVA checker bound to the interface.',
          '**Tests:** reset, RAL built-in reset/bit-bash, directed corner cases, constrained-random stress, error/injection tests, reset-in-the-middle stress.',
          '**Evidence:** regression log (all tests, multiple seeds), coverage report with holes explained, bug-injection table, README and a 5-minute demo/walkthrough.',
        ],
      },
      { type: 'h', text: 'The DUT specification' },
      {
        type: 'table',
        headers: ['Offset', 'Register', 'Fields', 'Access and behaviour'],
        rows: [
          ['`0x00`', '`CTRL`', '`[0]` EN, `[1]` IRQ_EN, `[7:4]` MODE', 'RW, reset 0. MODE resets to 0. Other bits RAZ/WI (read as zero, writes ignored).'],
          ['`0x04`', '`STATUS`', '`[0]` BUSY, `[1]` DONE, `[7:4]` CNT', 'RO, volatile. Writes are accepted (OKAY) but ignored. Updated by DUT internal logic.'],
          ['`0x08`', '`DATA`', '`[31:0]` DATA', 'RW, reset `0x0000_0000`. Byte write strobes (`WSTRB`) must be honoured: only strobed bytes change.'],
          ['`0x0C`', '`IRQ`', '`[0]` DONE_IRQ, `[1]` ERR_IRQ', 'W1C (write 1 to clear), reset 0. Writing 0 has no effect; writing 1 clears that bit. Set by DUT events.'],
          ['`0x10`', '`COUNT`', '`[31:0]` COUNT', 'RO, volatile free-running cycle counter. Writes are OKAY but ignored.'],
          ['`0x14`', '`ID`', '`[31:0]` ID', 'RO constant `0x5645_5246` ("VERF"). Writes are OKAY but ignored.'],
          ['other', '—', '—', 'Unmapped offset: read returns `0` with `SLVERR`; write is ignored with `SLVERR`. No side effects.'],
        ],
      },
      {
        type: 'list',
        items: [
          '**Bus:** AXI4-Lite, 32-bit data, 32-bit address, no bursts, no IDs, single outstanding transaction.',
          '**Reset:** active-low synchronous or asynchronous per your RTL — document which and make the testbench and SVA agree with it. All RW/W1C registers reset to 0; `ID` reads its constant; `STATUS.BUSY/DONE` reset to 0.',
          '**Wait states:** the slave may insert 0–3 cycles of backpressure on AWREADY/WREADY/ARREADY and 0–3 cycles before BVALID/RVALID (driven by an internal counter or a config input). It must never hang.',
          '**Events (to make volatile/status coverage meaningful):** provide a simple trigger — e.g. a `start` pulse input or a write to `CTRL.EN` sets BUSY for N cycles, then sets DONE and `IRQ.DONE_IRQ`, increments `STATUS.CNT`. The exact trigger is yours; write it down in the spec and test it.',
          '**Error rule:** accesses to unmapped offsets return `SLVERR`; no side effects occur. All mapped registers return `OKAY`.',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Write the spec decisions down before coding',
        text: 'What happens if `CTRL` is written while BUSY? Is `WSTRB` applied to `CTRL` and `IRQ` too? Does a write to an unmapped address change any register? Choose an answer, put it in the README, and make RTL, RAL, scoreboard and tests agree. Interviewers love asking “what does your spec say for X?”',
      },
      { type: 'h', text: 'Four-week plan' },
      {
        type: 'table',
        headers: ['Week', 'Goal', 'Done when'],
        rows: [
          ['1', 'RTL + spec + simple SystemVerilog smoke test', 'Direct APB-style tasks in a plain testbench read/write every register; RTL passes reset and basic RW'],
          ['2', 'UVM agent + sequences + smoke test', 'Driver, sequencer, monitor, agent and env compile and run; a sequence writes and reads DATA; monitor publishes transactions'],
          ['3', 'RAL + scoreboard + coverage + SVA', 'RAL reset/bit-bash sequences run; scoreboard checks random traffic; covergroups reach >90%; SVA bound to interface'],
          ['4', 'Stress, bug injection, regression, README, demo', '10 seeds × 10k random items pass with zero UVM_ERROR; bug injection table filled; regression script exits non-zero on failure; 5-minute walkthrough recorded'],
        ],
      },
      { type: 'h', text: 'Project structure' },
      {
        type: 'code',
        lang: 'text',
        title: 'axil_project layout',
        code: `axil_project/
├── rtl/
│   └── axil_regs.sv          // AXI4-Lite slave + register file + small event sequencer
├── tb/
│   ├── axil_if.sv            // interface + drv_cb / mon_cb clocking blocks
│   ├── axil_pkg.sv           // includes all class files in order
│   ├── axil_item.sv          // transaction: write, addr, data, strb, resp, prot
│   ├── axil_sequencer.sv
│   ├── axil_driver.sv
│   ├── axil_monitor.sv
│   ├── axil_agent.sv
│   ├── axil_regs_ral.sv      // register classes, block, adapter, predictor hookup
│   ├── axil_scoreboard.sv    // reference model + comparison
│   ├── axil_coverage.sv
│   ├── axil_sequences.sv
│   ├── axil_tests.sv
│   ├── axil_sva.sv           // ready/valid checker instances + AXI4-Lite rules
│   └── tb_top.sv
├── regress/
│   ├── run_regression.py     // or .ps1/.sh: tests × seeds, log parsing, coverage merge
│   └── bugs.md               // bug-injection table and results
└── README.md                 // spec, architecture, how to run, results, what you learned`,
      },
      { type: 'h', text: 'The interface and clocking blocks' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axil_if.sv',
        code: `interface axil_if (input logic aclk);
    logic aresetn;

    // Write address channel
    logic [31:0] awaddr;
    logic [2:0]  awprot;
    logic        awvalid;
    logic        awready;

    // Write data channel
    logic [31:0] wdata;
    logic [3:0]  wstrb;
    logic        wvalid;
    logic        wready;

    // Write response channel
    logic [1:0]  bresp;
    logic        bvalid;
    logic        bready;

    // Read address channel
    logic [31:0] araddr;
    logic [2:0]  arprot;
    logic        arvalid;
    logic        arready;

    // Read data channel
    logic [31:0] rdata;
    logic [1:0]  rresp;
    logic        rvalid;
    logic        rready;

    // Driver clocking block: sample just before the edge, drive on the edge
    clocking drv_cb @(posedge aclk);
        default input #1step output #0;
        output awaddr, awprot, awvalid, wdata, wstrb, wvalid, bready, araddr, arprot, arvalid, rready;
        input  awready, wready, bresp, bvalid, arready, rdata, rresp, rvalid;
    endclocking

    // Monitor clocking block: sample all pins just before the edge
    clocking mon_cb @(posedge aclk);
        default input #1step;
        input aresetn;
        input awaddr, awprot, awvalid, awready;
        input wdata, wstrb, wvalid, wready;
        input bresp, bvalid, bready;
        input araddr, arprot, arvalid, arready;
        input rdata, rresp, rvalid, rready;
    endclocking
endinterface`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Drive through the clocking block, sample through the monitor block',
        text: 'Driving with `vif.drv_cb.awvalid <= ...` and waiting on `@(vif.drv_cb)` avoids races with the DUT. The monitor uses `mon_cb` so the handshake it observes is exactly the pre-edge value the DUT saw.',
      },
      { type: 'h', text: 'Driver: four channels, one transaction at a time' },
      {
        type: 'p',
        text: 'AXI4-Lite allows the AW and W channels to complete in either order. A robust master driver presents both and waits for each channel’s handshake independently with a fork, then waits for B. For reads, it presents AR and waits for R. A watchdog timeout turns a deadlocked DUT into a clear test failure instead of a hang.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axil_driver.sv (core tasks)',
        code: `class axil_driver extends uvm_driver #(axil_item);
    \`uvm_component_utils(axil_driver)
    virtual axil_if vif;

    function new(string name, uvm_component parent);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        if (!uvm_config_db #(virtual axil_if)::get(this, "", "vif", vif))
            \`uvm_fatal("NOVIF", "axil_driver did not get a virtual interface")
    endfunction

    task run_phase(uvm_phase phase);
        reset_outputs();
        forever begin
            seq_item_port.get_next_item(req);
            if (req.write) drive_write(req);
            else           drive_read(req);
            seq_item_port.item_done();
        end
    endtask

    task reset_outputs();
        vif.drv_cb.awvalid <= 1'b0; vif.drv_cb.wvalid <= 1'b0; vif.drv_cb.bready <= 1'b0;
        vif.drv_cb.arvalid <= 1'b0; vif.drv_cb.rready <= 1'b0;
    endtask

    task drive_write(axil_item tr);
        bit aw_done = 0, w_done = 0;
        vif.drv_cb.awaddr  <= tr.addr;
        vif.drv_cb.awprot  <= tr.prot;
        vif.drv_cb.awvalid <= 1'b1;
        vif.drv_cb.wdata   <= tr.data;
        vif.drv_cb.wstrb   <= tr.strb;
        vif.drv_cb.wvalid  <= 1'b1;

        // Wait for AW and W handshakes independently (either may complete first)
        fork
            begin
                while (!aw_done) begin
                    @(vif.drv_cb);
                    if (vif.drv_cb.awvalid && vif.drv_cb.awready) begin
                        aw_done = 1;
                        vif.drv_cb.awvalid <= 1'b0;
                    end
                end
            end
            begin
                while (!w_done) begin
                    @(vif.drv_cb);
                    if (vif.drv_cb.wvalid && vif.drv_cb.wready) begin
                        w_done = 1;
                        vif.drv_cb.wvalid <= 1'b0;
                    end
                end
            end
        join

        // Wait for the write response
        vif.drv_cb.bready <= 1'b1;
        do @(vif.drv_cb); while (!(vif.drv_cb.bvalid && vif.drv_cb.bready));
        tr.resp = vif.drv_cb.bresp;
        vif.drv_cb.bready <= 1'b0;
    endtask

    task drive_read(axil_item tr);
        vif.drv_cb.araddr  <= tr.addr;
        vif.drv_cb.arprot  <= tr.prot;
        vif.drv_cb.arvalid <= 1'b1;

        do @(vif.drv_cb); while (!(vif.drv_cb.arvalid && vif.drv_cb.arready));
        vif.drv_cb.arvalid <= 1'b0;

        vif.drv_cb.rready <= 1'b1;
        do @(vif.drv_cb); while (!(vif.drv_cb.rvalid && vif.drv_cb.rready));
        tr.data = vif.drv_cb.rdata;
        tr.resp = vif.drv_cb.rresp;
        vif.drv_cb.rready <= 1'b0;
    endtask
endclass`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Driver subtleties to test deliberately',
        text: '(1) Drive AW and W with different delays so one waits for the other; the driver must not deadlock. (2) Verify the first handshake is detected on the correct clock, not one cycle late. (3) Make sure signals are deasserted after the last item so the next test starts clean. (4) Add a timeout (e.g. 1000 clocks) around each wait so failures are reported as `UVM_FATAL` rather than hanging the regression.',
      },
      { type: 'h', text: 'Monitor and scoreboard: a reference model per register' },
      {
        type: 'p',
        text: 'The monitor publishes one `axil_item` per completed bus transaction: a write after the B handshake, a read after the R handshake. The scoreboard keeps a mirror of the registers and predicts read data and responses. Because `STATUS`/`COUNT` are volatile and `IRQ` is W1C with hardware-set bits, the reference model must model each register’s behaviour — a simple memory mirror is not enough.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axil_scoreboard.sv (reference model sketch)',
        code: `class axil_scoreboard extends uvm_scoreboard;
    \`uvm_component_utils(axil_scoreboard)

    uvm_analysis_imp #(axil_item, axil_scoreboard) imp;
    int matched, mismatched;

    bit [31:0] ctrl, data;
    bit        irq_done, irq_err;
    // Volatile registers are sampled from the monitor/DUT-side model or skipped:
    // set this when the test is not exercising hardware-driven status changes.
    bit        check_volatile = 0;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        imp = new("imp", this);
    endfunction

    function bit [31:0] ctrl_mask(bit [3:0] strb);
        // Only byte 0 of CTRL contains defined fields (bits 0,1,7:4)
        return strb[0] ? 32'h0000_00F3 : 32'h0;
    endfunction

    function void write(axil_item tr);
        bit [11:0] off = tr.addr[11:0];
        bit [31:0] exp_data;
        bit [1:0]  exp_resp;

        // Unaligned or unmapped accesses
        if (tr.addr[1:0] != 2'b00 || !(off inside {12'h000, 12'h004, 12'h008, 12'h00C, 12'h010, 12'h014})) begin
            exp_resp = 2'b10; // SLVERR
            exp_data = 32'h0;
            if (tr.write) begin
                // unmapped writes must have no side effects; just check the response
                if (tr.resp !== exp_resp) begin
                    mismatched++;
                    \`uvm_error("AXIL_SCB", $sformatf("write 0x%08h: resp %0b, expected SLVERR", tr.addr, tr.resp))
                end
                return;
            end
        end else begin
            exp_resp = 2'b00; // OKAY
            if (tr.write) begin
                case (off)
                    12'h000: ctrl = (ctrl & ~ctrl_mask(tr.strb)) | (tr.data & ctrl_mask(tr.strb));
                    12'h008: begin
                        if (tr.strb[0]) data[7:0]   = tr.data[7:0];
                        if (tr.strb[1]) data[15:8]  = tr.data[15:8];
                        if (tr.strb[2]) data[23:16] = tr.data[23:16];
                        if (tr.strb[3]) data[31:24] = tr.data[31:24];
                    end
                    12'h00C: begin
                        if (tr.strb[0] && tr.data[0]) irq_done = 0; // W1C
                        if (tr.strb[0] && tr.data[1]) irq_err  = 0;
                    end
                    default: ; // RO registers and unmapped: no change
                endcase
                if (tr.resp !== exp_resp) begin
                    mismatched++;
                    \`uvm_error("AXIL_SCB", $sformatf("write 0x%08h: resp %0b, expected OKAY", tr.addr, tr.resp))
                end
                return;
            end
            case (off)
                12'h000: exp_data = ctrl;
                12'h004: begin
                    if (!check_volatile) return; // status depends on DUT timing; skip or sample from DUT
                    exp_data = {24'h0, 4'h0, 2'b00, 1'b0, 1'b0}; // placeholder, refine with event model
                end
                12'h008: exp_data = data;
                12'h00C: exp_data = {30'h0, irq_err, irq_done};
                12'h010: begin
                    if (!check_volatile) return;
                    exp_data = 32'h0; // placeholder for counter check
                end
                12'h014: exp_data = 32'h5645_5246;
                default: exp_data = 32'h0;
            endcase
        end

        // Compare read data and response
        if (tr.resp !== exp_resp) begin
            mismatched++;
            \`uvm_error("AXIL_SCB", $sformatf("read 0x%08h: resp %0b, expected %0b", tr.addr, tr.resp, exp_resp))
        end else if (tr.data !== exp_data) begin
            mismatched++;
            \`uvm_error("AXIL_SCB", $sformatf("read 0x%08h: data 0x%08h, expected 0x%08h", tr.addr, tr.data, exp_data))
        end else begin
            matched++;
        end
    endfunction

    function void report_phase(uvm_phase phase);
        \`uvm_info("AXIL_SCB", $sformatf("matched=%0d mismatched=%0d", matched, mismatched), UVM_LOW)
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Modelling reset in the scoreboard',
        text: 'The scoreboard must know when reset happens. The cleanest way is to have the monitor detect reset (asserting `aresetn` low) and either publish a reset transaction or have the scoreboard watch the interface’s reset signal directly and restore reset values. Otherwise every test after a reset will mismatch.',
      },
      { type: 'h', text: 'RAL for the same register block' },
      {
        type: 'p',
        text: 'Build the RAL model to match the spec: `CTRL`, `DATA`, `IRQ` fields with RW/W1C access and reset values; `STATUS`, `COUNT`, `ID` as RO with `volatile=1` for `STATUS`/`COUNT`. Use explicit prediction so the mirror follows actual bus traffic. RAL’s built-in sequences (`uvm_reg_hw_reset_seq`, `uvm_reg_bit_bash_seq`) immediately give you reset-value and bit-walk tests for the RW registers.',
      },
      {
        type: 'list',
        items: [
          '**`CTRL`:** EN and IRQ_EN are 1-bit RW at positions 0 and 1; MODE is 4-bit RW at position 4 with reset 0. Mark MODE as `rand` if you want register random tests.',
          '**`DATA`:** 32-bit RW at position 0, reset 0.',
          '**`IRQ`:** DONE_IRQ and ERR_IRQ are 1-bit W1C at positions 0 and 1, reset 0, volatile = 1 (hardware sets them).',
          '**`STATUS` / `COUNT`:** RO, volatile = 1 — RAL bit-bash skips these, which is correct because the testbench cannot write them.',
          '**`ID`:** RO, reset value `32’h5645_5246`; `uvm_reg_hw_reset_seq` checks it.',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'RAL mirror vs hardware-side updates',
        text: 'When the DUT sets `IRQ.DONE_IRQ` on its own, RAL’s predictor only sees bus transactions and does not know the hardware changed the field. For tests that exercise hardware events, either model the event in your own scoreboard or call `predict()` from a monitor-side callback when the event is observed. Do not blindly compare the RAL mirror for volatile bits.',
      },
      { type: 'h', text: 'Coverage plan for the capstone' },
      {
        type: 'table',
        headers: ['Coverage item', 'Bins to hit'],
        rows: [
          ['Register access', 'Every mapped register read and written at least once; unmapped offsets read and written (both SLVERR paths)'],
          ['Access × register', 'Cross of {read, write} with the 6 registers + unmapped'],
          ['WSTRB patterns on `DATA`', 'All 16 strobe values (0000…1111) on a write, so byte-lane logic is fully exercised'],
          ['W1C behaviour on `IRQ`', 'Write 0 (no clear), write 1 to clear DONE_IRQ, write 1 to clear ERR_IRQ, both bits set then cleared'],
          ['Wait states', 'AWREADY/WREADY/ARREADY stalls of 0, 1, 2, 3 cycles; BVALID/RVALID latency of 0, 1, 2, 3 cycles'],
          ['Back-to-back vs idle', 'Transfers with no idle cycle between them and transfers with 1+ idle cycles'],
          ['Reset during traffic', 'Reset asserted while idle, during address phase, during data phase, and while waiting for B/R'],
          ['Volatile status transitions', 'BUSY 0→1, 1→0, DONE 0→1, and the associated IRQ set; if your DUT model allows, observe them with a directed event test'],
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axil_coverage.sv — transaction and strobe coverage',
        code: `class axil_coverage extends uvm_subscriber #(axil_item);
    \`uvm_component_utils(axil_coverage)

    covergroup cg_axil with function sample(axil_item t);
        option.per_instance = 1;

        cp_write: coverpoint t.write;

        cp_reg: coverpoint t.addr[7:0] {
            bins ctrl   = {8'h00};
            bins status = {8'h04};
            bins data   = {8'h08};
            bins irq    = {8'h0C};
            bins count  = {8'h10};
            bins id     = {8'h14};
            bins unmapped = default;
        }

        cp_resp: coverpoint t.resp {
            bins okay   = {2'b00};
            bins slverr = {2'b10};
        }

        cp_strb: coverpoint t.strb iff (t.write && t.addr[7:0] == 8'h08) {
            bins all_zero = {4'h0};
            bins byte0 = {4'h1}; bins byte1 = {4'h2}; bins byte2 = {4'h4}; bins byte3 = {4'h8};
            bins half_lo = {4'h3}; bins half_hi = {4'hC};
            bins all = {4'hF};
            bins others = default;
        }

        cp_wait: coverpoint t.wait_cycles {
            bins zero = {0};
            bins one  = {1};
            bins two  = {2};
            bins three_plus = {[3:$]};
        }

        cp_gap: coverpoint t.idle_gap_before {
            bins back_to_back = {0};
            bins short_gap    = {[1:3]};
            bins long_gap     = {[4:$]};
        }

        x_rw_reg:  cross cp_write, cp_reg;
        x_rw_resp: cross cp_write, cp_resp;
        x_rw_wait: cross cp_write, cp_wait;
    endgroup

    function new(string name, uvm_component parent);
        super.new(name, parent);
        cg_axil = new();
    endfunction

    function void write(axil_item t);
        cg_axil.sample(t);
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Make random traffic hit the corners',
        text: 'Uniform random addresses rarely hit unmapped offsets, sparse strobes or back-to-back transfers. Use weighted distributions in the sequence (`addr dist {valid := 80, unmapped := 20}`, all 16 strobes across a run, random idle gaps 0–5), and add one directed test per coverage bin that random fails to close.',
      },
      { type: 'h', text: 'SVA and tests' },
      {
        type: 'list',
        items: [
          '**Bind the ready/valid checker** to AW, W, B, AR and R, and check valid/ready X, VALID held, payload stable, payload known.',
          '**Add AXI4-Lite rules:** `AxLEN` is absent in a pure AXI4-Lite interface; if your wrapper exposes `len`, assert it is 0. Assert `BRESP`/`RRESP` are known and only OKAY/SLVERR (no EXOKAY/DECERR from this slave). Assert BVALID only after both AW and W handshakes and RVALID only after AR. Assert no BVALID/RVALID during reset.',
          '**Test list:** `axil_reset_test` (reset values + no activity during reset), `axil_ral_test` (hw_reset_seq + bit_bash_seq), `axil_directed_test` (WSTRB on DATA, RO writes ignored, unmapped SLVERR with no side effects, W1C), `axil_random_test` (5–10k random items, all registers, random strobes, gaps), `axil_event_test` (enable → BUSY → DONE → IRQ set → W1C clears), `axil_stress_test` (back-to-back, max wait states, reset mid-traffic and recovery).',
          '**Every test ends with the scoreboard summary** and fails the run on any `UVM_ERROR` or `UVM_FATAL`. Parse the log in the regression script; do not rely on reading logs by eye.',
        ],
      },
      { type: 'h', text: 'Bug injection: prove your testbench can find bugs' },
      {
        type: 'table',
        headers: ['Injected bug in the DUT', 'Expected catcher'],
        rows: [
          ['`DATA` write ignores `WSTRB` and always writes all 4 bytes', 'Directed WSTRB test and random strobe coverage; scoreboard byte-mismatch'],
          ['`CTRL` RW bits implemented read-only', 'RAL bit-bash, directed RW test, scoreboard read of CTRL'],
          ['Writing to `ID` changes the constant', 'RO test / reset-value sequence; scoreboard read of ID'],
          ['Unmapped read returns OKAY instead of SLVERR', 'Error test + response coverage; scoreboard response check'],
          ['Unmapped write changes `DATA` (side effect)', 'Scoreboard checks DATA after unmapped write; directed error test'],
          ['`IRQ` W1C clears on writing 0 instead of 1', 'Directed W1C test: write 0 then read should still show the bit set'],
          ['BVALID asserted in the same cycle as AWVALID before W completes', 'Protocol SVA (BVALID after AW + WLAST) and slow-W test'],
          ['Slave never asserts AWREADY (deadlock)', 'Driver timeout watchdog turns it into UVM_FATAL with a clear message'],
          ['Reset does not clear `DATA` or `IRQ`', 'Reset test + reset-mid-traffic test; scoreboard reset model'],
          ['`RRESP` is X after an unmapped read', 'Known-ness SVA and scoreboard case inequality check'],
        ],
      },
      { type: 'h', text: 'Sign-off checklist' },
      {
        type: 'list',
        items: [
          'Every test passes with 10/10 seeds and zero `UVM_ERROR`/`UVM_FATAL`; regression exits non-zero when any error appears.',
          'RAL reset and bit-bash sequences pass; `STATUS`, `COUNT`, `ID` handled correctly (RO/volatile rules).',
          'Functional coverage > 95% with every remaining hole explained in the README (unreachable-by-spec or waived with reason).',
          'All protocol assertions have covers and all covers were hit during regression.',
          'All bug-injection mutants are caught by at least one test — list the test and the error message for each.',
          'README explains the architecture in one diagram, how to run one test and the regression, the spec decisions, the coverage results and at least three real debugging stories you can tell in an interview.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Why this project wins interviews',
        text: 'It shows the complete loop a verification engineer owns: read a spec, plan coverage, build reusable UVM components, model expected behaviour, write protocol assertions, close coverage, prove the checker catches injected bugs, and communicate results. Be ready to open any file and explain every major decision.',
      },
    ],
    quiz: [
      {
        id: 'q26-1',
        q: 'Why can’t the capstone scoreboard be a simple memory mirror (store on write, compare on read)?',
        options: [
          'Because AXI4-Lite has no read operations',
          'Because RO, volatile (STATUS/COUNT) and W1C (IRQ) registers do not simply store the last written value',
          'Because the DUT has only one register',
          'Because scoreboards only work with APB',
        ],
        answer: 1,
        explain: 'A memory mirror ignores access policies and hardware side effects. RO registers ignore writes, volatile registers change without bus writes, and W1C fields clear only on writing 1. The reference model has to encode each register’s actual behaviour.',
      },
      {
        id: 'q26-2',
        q: 'In the AXIL driver, why are the AW and W handshakes waited on in a `fork … join` instead of waiting for AWREADY and then WREADY sequentially?',
        options: [
          'Because AXI4-Lite requires W data after the B response',
          'Because the slave may accept W before AW (or AW before W), so waiting sequentially for one channel can deadlock the driver',
          'Because `fork … join` makes simulation faster',
          'Because AWREADY is always high',
        ],
        answer: 1,
        explain: 'The AW and W channels are independent; the slave is allowed to assert either READY first. Waiting for both handshakes concurrently handles any ordering without deadlock.',
      },
      {
        id: 'q26-3',
        q: 'What does `uvm_reg_hw_reset_seq` check when run on the capstone RAL model?',
        options: [
          'That every bit of every register can be set and cleared',
          'That registers read back the reset values configured in the model (and that RO/volatile fields are handled per policy)',
          'That the bus has no wait states',
          'That the DUT has no X values on its outputs',
        ],
        answer: 1,
        explain: 'The hardware reset sequence reads registers through the map and compares them with the reset values in the model. The bit-bash sequence is the one that walks 0/1 patterns through writable bits.',
      },
      {
        id: 'q26-4',
        q: 'The DUT sets `IRQ.DONE_IRQ` internally when a hardware event completes. RAL’s mirror still shows 0. What is the best explanation?',
        options: [
          'The adapter has a bug — RAL should detect internal hardware events automatically',
          'The predictor only updates the mirror from observed bus transactions, so a hardware-set bit is not visible until it is included in the reference model or predicted explicitly',
          'The register was not locked',
          'The clock is stopped',
        ],
        answer: 1,
        explain: 'Explicit prediction updates the mirror from monitor traffic. A bit changed by hardware without a bus write is outside that model, so volatile/hardware-set fields need custom prediction or scoreboard modelling.',
      },
      {
        id: 'q26-5',
        q: 'Which coverage cross best proves that the byte-lane logic of `DATA` is fully tested?',
        options: [
          'Read vs write for the `ID` register',
          'All 16 `WSTRB` values on writes to `DATA` combined with read-back checks',
          'A coverage bin for OKAY response only',
          'Counting the number of clock cycles in the simulation',
        ],
        answer: 1,
        explain: 'The `DATA` register honours byte strobes, so the 16 possible 4-bit strobe patterns (including sparse and all-zero) must be exercised and verified by the scoreboard.',
      },
      {
        id: 'q26-6',
        q: 'A deliberate bug-injection mutant survives the whole regression. What does that mean?',
        options: [
          'The DUT is proven correct',
          'The testbench has a blind spot: no test, scoreboard check or assertion detects that behaviour yet',
          'Coverage must already be 100%',
          'The mutant should be removed from the list of bugs',
        ],
        answer: 1,
        explain: 'Surviving mutants reveal missing checks or missing stimulus. Add a directed test, scoreboard rule or assertion that catches it, and keep the mutant in the list as regression evidence for the checker.',
      },
    ],
  },
];
