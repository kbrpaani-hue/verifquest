import type { Lesson } from '../../types';

export const LESSONS_PHASE_4_7: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'testbench-architecture',
    phaseId: 'p4',
    order: 13,
    title: 'Building a Real Testbench',
    subtitle: 'Driver, monitor, scoreboard and the coverage-driven loop',
    minutes: 22,
    tags: ['Methodology', 'Scoreboard'],
    blocks: [
      { type: 'h', text: 'From directed scripts to architecture' },
      {
        type: 'p',
        text: 'A toy testbench prints "PASS" because a human looked at `$display` lines. A real testbench is **layered**: each layer can be reused, constrained and randomised. The key idea is to separate *what* you drive (transactions) from *how* it is driven (pin-level signals).',
      },
      { type: 'h', text: 'Layered testbench architecture' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Transaction / sequence item** — a data object with fields and constraints (e.g., a read request).',
          '**Generator / sequence** — creates transactions.',
          '**Driver** — translates transactions into protocol pin transitions.',
          '**DUT** — the design being verified.',
          '**Monitor** — passively samples the pins and reconstructs transactions.',
          '**Scoreboard** — predicts expected outputs and compares them with the monitor’s transactions.',
          '**Coverage collector** — samples transactions into covergroups.',
          '**Assertions** — check protocol rules cycle by cycle.',
        ],
      },
      { type: 'h', text: 'A tiny scoreboard you can understand' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A FIFO scoreboard using a queue',
        code: `class fifo_scoreboard;
    bit [7:0] expected[$];
    int       matched;
    int       mismatched;

    function void write_in(bit [7:0] data);
        expected.push_back(data);
    endfunction

    function void write_out(bit [7:0] data);
        bit [7:0] exp;
        if (expected.size() == 0) begin
            mismatched++;
            $error("Unexpected output 0x%02h (nothing expected)", data);
            return;
        end
        exp = expected.pop_front();
        if (data !== exp) begin
            mismatched++;
            $error("Mismatch: got 0x%02h, expected 0x%02h", data, exp);
        end else begin
            matched++;
        end
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Self-checking rule',
        text: 'Every test must check itself. If the scoreboard is not reporting pass or fail, you do not have a test — you have a demo.',
      },
      { type: 'h', text: 'Start from a verification plan' },
      {
        type: 'p',
        text: 'Before writing code, list the features from the spec and map each one to a scenario and a coverage item. For a synchronous FIFO:',
      },
      {
        type: 'table',
        headers: ['Feature', 'Scenario', 'How it is checked'],
        rows: [
          ['Push into empty FIFO', 'One write, then read', 'Scoreboard data + count match'],
          ['Pop from empty FIFO', 'Read while empty', 'Underflow flag/assertion (per spec)'],
          ['Fill to full', 'Write DEPTH items', 'Full flag high; extra push rejected'],
          ['Pointer wrap-around', 'Push/pop across the address width', 'Scoreboard ordering, coverage bins'],
          ['Simultaneous read & write', 'Push and pop in the same cycle', 'Scoreboard sequence + count'],
          ['Reset mid-operation', 'Assert reset while non-empty', 'Outputs cleared, pointers at 0'],
        ],
      },
      { type: 'h', text: 'Directed vs random: use both' },
      {
        type: 'list',
        items: [
          '**Directed tests:** reset, bring-up, known bug reproducers, protocol corner cases.',
          '**Random tests:** stress combinations and find corner cases nobody imagined.',
          '**Regression:** run every test with many seeds; a run fails if any scoreboard mismatch or assertion fires. Automate it.',
        ],
      },
      { type: 'h', text: 'The coverage-driven loop' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Plan: what must be tested?',
          'Build: testbench + checks + coverage.',
          'Randomise: run many seeds.',
          'Measure coverage and find holes.',
          'Adjust constraints / add directed tests for the holes.',
          'Repeat until the coverage goal is met and assertions are clean.',
        ],
      },
      { type: 'h', text: 'Debugging a failing test' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Reproduce with the logged seed — never "try another seed until it passes".',
          'Find the **first** time the mismatch or assertion occurs.',
          'Dump waves around that time and trace the transaction from the monitor.',
          'Compare expected vs actual, then decide: DUT bug or testbench bug?',
          'Fix it, then add a regression test so it can never silently return.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q13-1',
        q: 'Which testbench component reconstructs transactions from DUT pins?',
        options: ['Driver', 'Monitor', 'Scoreboard', 'Sequence'],
        answer: 1,
        explain: 'The monitor passively samples the interface pins and publishes reconstructed transactions to the scoreboard and coverage.',
      },
      {
        id: 'q13-2',
        q: 'A scoreboard compares:',
        options: [
          'Coverage percentages',
          'Actual monitored outputs against expected results',
          'The testbench code against the spec',
          'Waveforms against logs',
        ],
        answer: 1,
        explain: 'The scoreboard holds expected values (from a reference model or the stimulus) and compares them to what the monitor observed.',
      },
      {
        id: 'q13-3',
        q: 'Why is a self-checking testbench important?',
        options: [
          'It makes the simulation faster',
          'It lets thousands of random runs be checked automatically instead of a human reading waveforms',
          'It removes the need for a DUT',
          'It replaces the verification plan',
        ],
        answer: 1,
        explain: 'Automatic checking scales. Manual inspection does not, especially across regressions with many seeds.',
      },
      {
        id: 'q13-4',
        q: 'What is a regression?',
        options: [
          'Re-running one test with one seed',
          'Running all tests across many seeds to catch regressions in changes',
          'Compiling the testbench',
          'A waveform viewer',
        ],
        answer: 1,
        explain: 'A regression repeats the full test suite (often many random seeds) and fails if any check or assertion fires.',
      },
      {
        id: 'q13-5',
        q: 'What is the first step when a random test fails?',
        options: [
          'Change the seed until it passes',
          'Reproduce the failure with the same logged seed',
          'Rewrite the DUT',
          'Disable assertions',
        ],
        answer: 1,
        explain: 'Reproducibility comes first: with the same seed and version you can debug deterministically.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'uvm-core',
    phaseId: 'p5',
    order: 14,
    title: 'UVM Core Concepts',
    subtitle: 'Components, phases, factory, config DB and TLM',
    minutes: 24,
    tags: ['UVM', 'Methodology'],
    blocks: [
      { type: 'h', text: 'What is UVM and why does industry use it?' },
      {
        type: 'p',
        text: 'UVM — the **Universal Verification Methodology** — is a SystemVerilog class library plus a set of conventions for building reusable, scalable testbenches. It gives you a standard architecture (agent, env, test), standard mechanisms (factory, config DB, TLM, phases, sequences) and a shared vocabulary, so verification engineers can move between projects and companies quickly.',
      },
      { type: 'h', text: 'uvm_component vs uvm_object' },
      {
        type: 'compare',
        leftTitle: 'uvm_component',
        rightTitle: 'uvm_object',
        left: ['Part of the testbench hierarchy', 'Has a parent and a full name (e.g. `uvm_test_top.env.agent.driver`)', 'Created in build_phase with `type_id::create()`', 'Has phases: build, connect, run, …', 'Lives for the whole simulation'],
        right: ['Transient data or sequence item', 'No hierarchy and no parent', 'Created with `new()` or `type_id::create()`', 'No phases', 'Supports copy, clone, compare and randomisation'],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'The one-question test',
        text: 'Does it live in the testbench (driver, monitor, agent, env, scoreboard, test) → **uvm_component**. Does it flow through the testbench (transactions, sequences, config objects) → **uvm_object**.',
      },
      { type: 'h', text: 'The UVM testbench architecture' },
      {
        type: 'list',
        items: [
          '`uvm_test` — top-level test: configures the env and starts sequences.',
          '`uvm_env` — container for agents, scoreboard and coverage.',
          '`uvm_agent` — driver + sequencer + monitor for one interface (active), or just monitor (passive).',
          '`uvm_sequencer` — arbitrates and routes sequence items to the driver.',
          '`uvm_driver` — drives pin-level signals from transactions.',
          '`uvm_monitor` — passively observes pins and publishes transactions.',
          '`uvm_scoreboard` — compares expected vs actual.',
          '`uvm_sequence_item` — the transaction data.',
        ],
      },
      { type: 'h', text: 'Phases' },
      {
        type: 'table',
        headers: ['Phase', 'Purpose'],
        rows: [
          ['`build_phase`', 'Construct child components (top-down) using `type_id::create()`'],
          ['`connect_phase`', 'Connect TLM ports and exports (bottom-up)'],
          ['`end_of_elaboration_phase`', 'Final topology checks'],
          ['`start_of_simulation_phase`', 'Pre-run setup, print topology'],
          ['`run_phase`', 'Simulation time: stimulus, driving, monitoring — ends when objections drop'],
          ['`extract_phase` / `check_phase` / `report_phase`', 'Collect results, check scoreboards, print summary'],
          ['`final_phase`', 'End-of-test cleanup'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Golden rule of phases',
        text: '`create()` only in `build_phase`; `connect()` only in `connect_phase`; time-consuming code only in `run_phase`. Violating this is a classic interview red flag.',
      },
      { type: 'h', text: 'The factory' },
      {
        type: 'p',
        text: 'Register classes with `` `uvm_component_utils(MyClass) `` or `` `uvm_object_utils(MyClass) ``, then construct them with `type_id::create("name", this)`. The factory lets you **substitute a class without editing the testbench**:',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Factory override in a test',
        code: `class base_test extends uvm_test;
    \`uvm_component_utils(base_test)
    // ...
    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        // Replace every BaseDriver with ErrInjectingDriver
        set_type_override_by_type(BaseDriver::get_type(),
                                  ErrInjectingDriver::get_type());
    endfunction
endclass`,
      },
      { type: 'h', text: 'uvm_config_db' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Passing a virtual interface down the hierarchy',
        code: `// In the test (parent) during build_phase:
uvm_config_db#(virtual apb_if)::set(null, "uvm_test_top.env.agent.*", "vif", vif);
uvm_config_db#(int)::set(this, "env.agent", "is_active", UVM_ACTIVE);

// In the driver or monitor (child) during build_phase:
if (!uvm_config_db#(virtual apb_if)::get(this, "", "vif", vif))
    \`uvm_fatal("NOVIF", "Virtual interface not found in config_db")`,
      },
      {
        type: 'p',
        text: '`set(context, instance_path, field_name, value)` stores a typed value; `get(this, "", field_name, variable)` retrieves it. Prefer relative paths with `this` over `null` + absolute paths.',
      },
      { type: 'h', text: 'TLM: components talking without knowing each other' },
      {
        type: 'list',
        items: [
          '`uvm_analysis_port` — one-to-many broadcast, typically from monitor to scoreboard/coverage via `write()`.',
          '`uvm_analysis_imp` — the receiving end. Declare `` `uvm_analysis_imp_decl(_name) `` when a component implements several `write` functions.',
          '`uvm_tlm_analysis_fifo` — a buffer between an analysis port and an imp when the consumer is slower.',
          '`seq_item_port` / `seq_item_pull_port` — the driver pulls items from the sequencer with `get_next_item()` / `item_done()`.',
        ],
      },
      { type: 'h', text: 'Minimal UVM test' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'hello_test.sv',
        code: `\`include "uvm_macros.svh"
import uvm_pkg::*;

class hello_test extends uvm_test;
    \`uvm_component_utils(hello_test)

    function new(string name = "hello_test", uvm_component parent = null);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        \`uvm_info("TEST", "build_phase: create components here", UVM_LOW)
    endfunction

    task run_phase(uvm_phase phase);
        phase.raise_objection(this);
        #100;
        \`uvm_info("TEST", "Hello from UVM run_phase!", UVM_LOW)
        phase.drop_objection(this);
    endtask
endclass

module tb;
    initial run_test("hello_test");
endmodule`,
      },
      {
        type: 'callout',
        variant: 'info',
        text: 'Run this on EDA Playground with UVM 1.2 or 1800.2 selected. Look for the UVM report summary (UVM_INFO / UVM_ERROR counts) and the topology print from the test.',
      },
    ],
    quiz: [
      {
        id: 'q14-1',
        q: 'Which class extends `uvm_component`?',
        options: ['Sequence item', 'Driver', 'Sequence', 'Transaction'],
        answer: 1,
        explain: 'Drivers live in the testbench hierarchy, so they are uvm_components. Transactions and sequences are uvm_objects.',
      },
      {
        id: 'q14-2',
        q: 'Which phase creates child components?',
        options: ['connect_phase', 'build_phase', 'run_phase', 'report_phase'],
        answer: 1,
        explain: 'build_phase is where components are constructed with type_id::create(), top-down through the hierarchy.',
      },
      {
        id: 'q14-3',
        q: 'Which phase consumes simulation time?',
        options: ['build_phase', 'connect_phase', 'run_phase', 'check_phase'],
        answer: 2,
        explain: 'Only run_phase (and runtime sub-phases) consumes simulation time; objections keep it alive until the test is finished.',
      },
      {
        id: 'q14-4',
        q: 'Which mechanism swaps a component type without editing the testbench code?',
        options: ['Factory override', 'uvm_config_db', 'Analysis port', '`uvm_info`'],
        answer: 0,
        explain: 'The factory registry allows set_type_override / set_inst_override so a derived class is created in place of the base class. config_db passes values, not types.',
      },
      {
        id: 'q14-5',
        q: 'In `uvm_config_db#(virtual apb_if)::get(this, "", "vif", vif)`, why is `this` passed as the context?',
        options: [
          'It makes the lookup relative to this component’s hierarchical path',
          'It creates the object',
          'It starts the phase',
          'It registers the factory',
        ],
        answer: 0,
        explain: 'The context handle anchors the lookup in the hierarchy; `""` means the current component’s own path.',
      },
      {
        id: 'q14-6',
        q: 'What is the purpose of raising an objection in `run_phase`?',
        options: [
          'To report an error',
          'To keep the run phase alive until the test has finished its work',
          'To create a component',
          'To stop the clock',
        ],
        answer: 1,
        explain: 'UVM ends run_phase when no component has an active objection. Without raising one, your stimulus code may never run.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'uvm-sequences-scoreboards',
    phaseId: 'p5',
    order: 15,
    title: 'UVM Sequences, Agents & Scoreboards',
    subtitle: 'From stimulus to checking: the full UVM data path',
    minutes: 24,
    tags: ['UVM', 'Sequences', 'Scoreboard'],
    blocks: [
      { type: 'h', text: 'The UVM data path' },
      {
        type: 'p',
        text: 'Sequence → Sequencer → Driver → DUT → Monitor → Scoreboard/Coverage. Each arrow is a well-defined handshake. Once these are clear, UVM stops feeling like magic.',
      },
      { type: 'h', text: '1. Sequence item' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_item.sv',
        code: `class apb_item extends uvm_sequence_item;
    rand bit [31:0] addr;
    rand bit [31:0] data;
    rand bit        write;

    constraint c_align { addr[1:0] == 2'b00; }

    \`uvm_object_utils_begin(apb_item)
        \`uvm_field_int(addr,  UVM_ALL_ON)
        \`uvm_field_int(data,  UVM_ALL_ON)
        \`uvm_field_int(write, UVM_ALL_ON)
    \`uvm_object_utils_end

    function new(string name = "apb_item");
        super.new(name);
    endfunction
endclass`,
      },
      { type: 'h', text: '2. Sequence' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_write_seq.sv',
        code: `class apb_write_seq extends uvm_sequence#(apb_item);
    \`uvm_object_utils(apb_write_seq)

    rand bit [31:0] addr;
    rand bit [31:0] data;

    function new(string name = "apb_write_seq");
        super.new(name);
    endfunction

    task body();
        apb_item tr = apb_item::type_id::create("tr");
        start_item(tr);
        if (!tr.randomize() with { write == 1; addr == local::addr; data == local::data; })
            \`uvm_fatal("RAND", "Randomization failed")
        finish_item(tr);          // returns when the driver calls item_done()
    endtask
endclass`,
      },
      {
        type: 'list',
        items: [
          '`start_item` waits for the sequencer grant; `finish_item` sends the item and waits for `item_done()`.',
          '`local::addr` refers to the sequence’s member instead of the item’s field of the same name.',
          'Start a sequence from a test with `seq.start(env.agent.sequencer);`. Compose bigger scenarios by calling sub-sequences inside `body()`.',
        ],
      },
      { type: 'h', text: '3. Driver' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_driver.sv',
        code: `class apb_driver extends uvm_driver#(apb_item);
    \`uvm_component_utils(apb_driver)
    virtual apb_if vif;

    function new(string name, uvm_component parent);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        if (!uvm_config_db#(virtual apb_if)::get(this, "", "vif", vif))
            \`uvm_fatal("NOVIF", "vif not found")
    endfunction

    task run_phase(uvm_phase phase);
        apb_item tr;
        vif.psel <= 0; vif.penable <= 0;
        forever begin
            seq_item_port.get_next_item(tr);
            drive_apb(tr);
            seq_item_port.item_done();
        end
    endtask

    task drive_apb(apb_item tr);
        // Setup phase
        @(posedge vif.pclk);
        vif.psel    <= 1; vif.penable <= 0;
        vif.pwrite  <= tr.write; vif.paddr <= tr.addr;
        vif.pwdata  <= tr.data;
        // Access phase
        @(posedge vif.pclk);
        vif.penable <= 1;
        do @(posedge vif.pclk); while (!vif.pready);
        vif.psel <= 0; vif.penable <= 0;
    endtask
endclass`,
      },
      { type: 'h', text: '4. Monitor' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_monitor.sv',
        code: `class apb_monitor extends uvm_monitor;
    \`uvm_component_utils(apb_monitor)
    virtual apb_if vif;
    uvm_analysis_port#(apb_item) ap;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        ap = new("ap", this);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        if (!uvm_config_db#(virtual apb_if)::get(this, "", "vif", vif))
            \`uvm_fatal("NOVIF", "vif not found")
    endfunction

    task run_phase(uvm_phase phase);
        forever begin
            @(posedge vif.pclk);
            if (vif.psel && vif.penable && vif.pready) begin
                apb_item tr = apb_item::type_id::create("tr");
                tr.write = vif.pwrite;
                tr.addr  = vif.paddr;
                tr.data  = vif.pwrite ? vif.pwdata : vif.prdata;
                ap.write(tr);          // broadcast to subscribers
            end
        end
    endtask
endclass`,
      },
      { type: 'h', text: '5. Scoreboard' },
      {
        type: 'p',
        text: 'The scoreboard receives transactions through analysis imps. When a component implements two `write` functions, declare suffixed imps with `` `uvm_analysis_imp_decl ``:',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_scoreboard.sv',
        code: `class apb_scoreboard extends uvm_scoreboard;
    \`uvm_component_utils(apb_scoreboard)
    \`uvm_analysis_imp_decl(_exp)
    \`uvm_analysis_imp_decl(_act)

    uvm_analysis_imp_exp#(apb_item, apb_scoreboard) exp_imp;
    uvm_analysis_imp_act#(apb_item, apb_scoreboard) act_imp;

    apb_item exp_q[$];
    int      matched, mismatched;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        exp_imp = new("exp_imp", this);
        act_imp = new("act_imp", this);
    endfunction

    function void write_exp(apb_item tr);
        exp_q.push_back(tr);
    endfunction

    function void write_act(apb_item tr);
        apb_item exp;
        if (exp_q.size() == 0) begin
            mismatched++;
            \`uvm_error("SCB", "Received output with no expected item")
            return;
        end
        exp = exp_q.pop_front();
        if (tr.addr !== exp.addr || tr.data !== exp.data) begin
            mismatched++;
            \`uvm_error("SCB", $sformatf("Mismatch: exp addr=%0h data=%0h, got addr=%0h data=%0h",
                                        exp.addr, exp.data, tr.addr, tr.data))
        end else begin
            matched++;
        end
    endfunction

    function void report_phase(uvm_phase phase);
        \`uvm_info("SCB", $sformatf("matched=%0d mismatched=%0d", matched, mismatched), UVM_LOW)
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Real-world note',
        text: 'In a real APB testbench, a predictor/reference model computes expected read data from observed writes, and the scoreboard checks the response when the read completes. Start simple, then grow the reference model.',
      },
      { type: 'h', text: '6. Agent, env and test' },
      {
        type: 'list',
        items: [
          '**Agent:** wraps driver + sequencer + monitor for one interface. An active agent drives and monitors; a passive agent only monitors (`is_active` config).',
          '**Env:** wraps agents + scoreboard + coverage; created in the test’s build_phase.',
          '**Test:** sets config_db, builds the env, and in run_phase raises an objection, starts sequences on the right sequencers, then drops the objection.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Be able to draw this on a whiteboard',
        text: 'Sequence → `start_item`/`finish_item` → Sequencer → `get_next_item`/`item_done` → Driver → DUT → Monitor → analysis port `write()` → Scoreboard / Coverage.',
      },
    ],
    quiz: [
      {
        id: 'q15-1',
        q: 'Which three components does an active agent contain?',
        options: [
          'Driver, sequencer and monitor',
          'Driver, scoreboard and coverage',
          'Sequence, env and test',
          'Monitor, reference model and check',
        ],
        answer: 0,
        explain: 'An active agent bundles the driver, sequencer and monitor for one interface; a passive agent has only the monitor.',
      },
      {
        id: 'q15-2',
        q: 'The driver pulls the next sequence item with:',
        options: ['`seq_item_port.get_next_item()`', '`ap.write()`', '`start_item()`', '`randomize()`'],
        answer: 0,
        explain: 'The driver calls get_next_item() to block until an item is available, drives it, then calls item_done().',
      },
      {
        id: 'q15-3',
        q: 'How does a monitor send transactions to a scoreboard?',
        options: [
          'By calling the scoreboard’s write() directly through an analysis port',
          'By writing to a file',
          'Through the sequencer',
          'Through uvm_config_db',
        ],
        answer: 0,
        explain: 'The monitor broadcasts through its analysis port; the scoreboard’s analysis imp receives it via write().',
      },
      {
        id: 'q15-4',
        q: 'What does `finish_item()` wait for?',
        options: [
          'The driver to call `item_done()`',
          'The clock to stop',
          'The scoreboard to finish',
          'The test to end',
        ],
        answer: 0,
        explain: 'finish_item() hands the item to the sequencer and blocks until the driver signals completion with item_done().',
      },
      {
        id: 'q15-5',
        q: 'What is the purpose of `item_done()`?',
        options: [
          'It tells the sequencer the item has been driven/completed, unblocking finish_item()',
          'It deletes the sequence',
          'It checks the output',
          'It raises an objection',
        ],
        answer: 0,
        explain: 'item_done() completes the handshake with the sequencer; optional response items can be returned with it.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'protocols-apb-axi',
    phaseId: 'p6',
    order: 16,
    title: 'Protocols: APB, AXI & Friends',
    subtitle: 'Handshakes every verification engineer must know cold',
    minutes: 24,
    tags: ['Protocols', 'APB', 'AXI'],
    blocks: [
      { type: 'h', text: 'Why protocols matter in DV' },
      {
        type: 'p',
        text: 'Most verification jobs come down to "verify block X that exposes an APB / AXI / SPI interface". You will write agents, sequences, coverage and assertions against protocol rules — and interviewers test protocol knowledge almost every time.',
      },
      { type: 'h', text: 'APB (Advanced Peripheral Bus)' },
      {
        type: 'p',
        text: 'A simple, non-pipelined, single-master bus for low-bandwidth control registers (AMBA APB, Arm).',
      },
      {
        type: 'table',
        headers: ['Signal', 'Direction (from master)', 'Purpose'],
        rows: [
          ['PSEL', 'Output', 'Selects the slave'],
          ['PENABLE', 'Output', 'Indicates the access phase'],
          ['PWRITE', 'Output', '1 = write, 0 = read'],
          ['PADDR', 'Output', 'Byte address'],
          ['PWDATA', 'Output', 'Write data'],
          ['PRDATA', 'Input', 'Read data'],
          ['PREADY', 'Input', 'Slave ready; hold low to insert wait states'],
          ['PSLVERR', 'Input', 'Error response'],
        ],
      },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Setup phase:** master asserts PSEL=1, PENABLE=0, with address/write/write-data valid.',
          '**Access phase:** next clock cycle, PENABLE=1.',
          '**Completion:** the transfer completes on a rising PCLK when `PSEL && PENABLE && PREADY`; PSLVERR is sampled at that moment.',
          'Idle cycles may be inserted between transfers; back-to-back transfers start a new setup phase right after completion.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'APB rules to remember',
        text: 'Address, write and write-data must stay **stable** during the access phase; PENABLE rises exactly one cycle after the setup phase and stays high until PREADY; a new transfer cannot start until the current one completes.',
      },
      { type: 'h', text: 'AXI4 and AXI4-Lite' },
      {
        type: 'p',
        text: 'A high-performance, pipelined protocol with separate address and data channels, burst transfers and multiple outstanding transactions identified by IDs.',
      },
      {
        type: 'table',
        headers: ['Channel', 'Contents'],
        rows: [
          ['AW (write address)', 'AWADDR, AWLEN, AWSIZE, AWBURST, AWID, AWPROT, AWVALID/AWREADY'],
          ['W (write data)', 'WDATA, WSTRB, WLAST, WVALID/WREADY'],
          ['B (write response)', 'BRESP, BID, BVALID/BREADY'],
          ['AR (read address)', 'ARADDR, ARLEN, ARSIZE, ARBURST, ARID, ARPROT, ARVALID/ARREADY'],
          ['R (read data)', 'RDATA, RRESP, RID, RLAST, RVALID/RREADY'],
        ],
      },
      {
        type: 'list',
        items: [
          'Every channel uses the **VALID/READY handshake**: a transfer happens on a rising clock edge where `VALID && READY`. The source must hold VALID and the payload stable until READY is high.',
          '**AXI4-Lite** is the subset with single-beat transfers only — no bursts, no IDs, no QoS — ideal for control registers (32- or 64-bit data).',
          'Write data (W) may arrive before, with, or after the write address (AW). The write response (B) is sent only after WLAST.',
        ],
      },
      { type: 'h', text: 'Other protocols in one line each' },
      {
        type: 'list',
        items: [
          '**SPI:** synchronous 4-wire (SCLK, MOSI, MISO, CS#), full-duplex; CPOL/CPHA define the clock mode.',
          '**UART:** asynchronous, 2 wires (TX/RX), agreed baud rate, start/stop bits, optional parity.',
          '**I2C:** 2-wire open-drain (SDA, SCL), 7/10-bit addressing, ACK/NACK after every byte, START / repeated START / STOP conditions.',
        ],
      },
      { type: 'h', text: 'Protocol assertions and coverage for APB' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_sva.sv',
        code: `module apb_sva (
    input logic        pclk,
    input logic        preset_n,
    input logic        psel,
    input logic        penable,
    input logic        pwrite,
    input logic        pready,
    input logic [31:0] paddr,
    input logic [31:0] pwdata
);
    property p_setup_to_access;
        @(posedge pclk) disable iff (!preset_n)
        (psel && !penable) |=> (psel && penable);
    endproperty
    a_setup_to_access: assert property (p_setup_to_access)
        else $error("APB: setup not followed by access");

    property p_stable_in_access;
        @(posedge pclk) disable iff (!preset_n)
        (psel && penable && !pready) |=>
            ($stable(paddr) && $stable(pwrite) && (!pwrite || $stable(pwdata)));
    endproperty
    a_stable_in_access: assert property (p_stable_in_access)
        else $error("APB: address/control changed during access");

    a_penable_requires_psel: assert property (
        @(posedge pclk) disable iff (!preset_n) penable |-> psel)
        else $error("APB: PENABLE without PSEL");

    c_write: cover property (@(posedge pclk) disable iff (!preset_n)
        psel && penable && pwrite && pready);
    c_read:  cover property (@(posedge pclk) disable iff (!preset_n)
        psel && penable && !pwrite && pready);
endmodule`,
      },
      {
        type: 'list',
        items: [
          'Coverage ideas: cross of (read/write) × (wait states 0,1,2,>2) × (PSLVERR 0/1) × (address regions).',
          'Also cover back-to-back transfers and error responses; assert that no transfer completes during reset.',
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'How to verify any new protocol block',
        text: '(1) List the rules from the spec. (2) Write an assertion for each rule. (3) Write covergroups for interesting scenarios. (4) Build sequences that hit them under random constraints. (5) Close coverage.',
      },
    ],
    quiz: [
      {
        id: 'q16-1',
        q: 'An APB transfer completes when:',
        options: [
          'PSEL=1 and PENABLE=0 at a rising clock edge',
          'PSEL=1, PENABLE=1 and PREADY=1 at a rising clock edge',
          'PWRITE=1 only',
          'PREADY goes low',
        ],
        answer: 1,
        explain: 'Completion happens at the rising PCLK edge where the access phase is active (PSEL && PENABLE) and the slave signals PREADY=1.',
      },
      {
        id: 'q16-2',
        q: 'During the APB setup phase, PENABLE is:',
        options: ['1', '0', 'X', 'Don’t care'],
        answer: 1,
        explain: 'Setup phase: PSEL=1, PENABLE=0. The next cycle raises PENABLE for the access phase.',
      },
      {
        id: 'q16-3',
        q: 'Which channels are used for an AXI write transaction?',
        options: ['AW, W, B', 'AR, R, B', 'AW, R, B', 'W only'],
        answer: 0,
        explain: 'Write address (AW), write data (W) and write response (B). Reads use AR and R.',
      },
      {
        id: 'q16-4',
        q: 'An AXI VALID/READY transfer occurs when:',
        options: [
          'VALID goes high',
          'VALID and READY are both high at a rising clock edge',
          'READY goes low',
          'The clock stops',
        ],
        answer: 1,
        explain: 'The handshake completes on the rising edge where both VALID and READY are sampled high; until then the source holds its payload stable.',
      },
      {
        id: 'q16-5',
        q: 'Compared with full AXI4, AXI4-Lite:',
        options: [
          'Supports bursts but no IDs',
          'Has no bursts, no IDs and no QoS — single-beat transfers only',
          'Has more channels',
          'Is asynchronous',
        ],
        answer: 1,
        explain: 'AXI4-Lite keeps only the basic VALID/READY channels with single-beat transfers, which is enough for control/status registers.',
      },
      {
        id: 'q16-6',
        q: 'Which protocol uses two open-drain wires (SDA and SCL) with addressing and ACK bits?',
        options: ['SPI', 'UART', 'I2C', 'APB'],
        answer: 2,
        explain: 'I2C is a 2-wire open-drain bus: the master addresses a device, and every byte is acknowledged with an ACK/NACK bit.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'interview-portfolio',
    phaseId: 'p7',
    order: 17,
    title: 'Interview Prep & Portfolio',
    subtitle: 'Turn skills into offers: questions, projects, resume and stories',
    minutes: 20,
    tags: ['Career', 'Interview'],
    blocks: [
      { type: 'h', text: 'What interviewers actually probe' },
      {
        type: 'list',
        items: [
          '**Fundamentals:** digital logic, Verilog/SystemVerilog semantics.',
          '**Coding:** write a small class, covergroup, assertion or testbench live.',
          '**UVM internals:** phases, factory, config DB, TLM, sequence/driver handshake, scoreboard.',
          '**Protocols:** APB/AXI handshake rules and how you would verify them.',
          '**Debugging:** a real bug you found and how you found it.',
          '**Attitude:** clarity, honesty and ownership.',
        ],
      },
      { type: 'h', text: 'Rapid-fire theory questions (with answers)' },
      {
        type: 'table',
        headers: ['Question', 'Answer in one line'],
        rows: [
          ['Blocking vs non-blocking?', '`=` for combinational, `<=` for sequential; prevents races and models flip-flops'],
          ['Why does UVM use the factory?', 'Type/instance overrides without editing the testbench; reuse'],
          ['UVM phase order?', 'build → connect → end_of_elaboration → start_of_simulation → run → extract → check → report → final'],
          ['Sequence–driver handshake?', 'Sequence: start_item/finish_item. Driver: get_next_item/item_done'],
          ['What is a TLM analysis port?', 'One-to-many broadcast of transactions through write()'],
          ['Functional vs code coverage?', 'Functional: intended scenarios (covergroups). Code: RTL lines, branches, toggles, FSM states'],
          ['What is an assertion?', 'A property checked on every clock edge; immediate or concurrent'],
          ['always_comb vs always @(*)?', 'Automatic sensitivity, runs at time 0, single-driver checks'],
          ['Sync vs async reset?', 'Async reacts immediately (negedge rst_n); sync takes effect at the next clock edge'],
          ['Fix setup vs hold violation?', 'Setup: shorten logic / slow clock / pipeline. Hold: add delay buffer / shorten clock path'],
          ['What is CDC?', 'Signal crossing between clock domains; 2-FF synchronizer, async FIFO with gray pointers, handshake'],
          ['APB handshake?', 'Setup (PSEL=1, PENABLE=0) → access (PENABLE=1) → completes when PREADY=1'],
        ],
      },
      { type: 'h', text: 'Coding tasks you should be able to do live' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Write a flip-flop, counter or FSM in SystemVerilog from scratch.',
          'Write a class with constraints (valid addresses, alignment, distribution).',
          'Write a covergroup with a cross.',
          'Write two or three SVA properties for a valid/ready handshake.',
          'Write a self-checking testbench for a small FIFO or ALU.',
          'Explain how you would debug a scoreboard mismatch.',
        ],
      },
      { type: 'h', text: 'Projects that get interviews' },
      {
        type: 'table',
        headers: ['Project', 'What it proves'],
        rows: [
          ['Self-checking SystemVerilog TB for a synchronous FIFO with SVA + covergroup', 'SV fundamentals, coverage, assertions'],
          ['UVM testbench for an APB slave with scoreboard', 'UVM data path, sequences, checking'],
          ['UVM testbench for an AXI4-Lite slave + protocol SVA + coverage report', 'Protocols, UVM, coverage closure'],
          ['Optional: UART TX/RX or AXI crossbar verification', 'Scalability and independence'],
        ],
      },
      { type: 'h', text: 'Resume bullets that work' },
      {
        type: 'list',
        items: [
          '"Built a UVM testbench for an AXI4-Lite slave (Verilog RTL) with agent, sequences, scoreboard and SVA; reached 100% functional coverage across 500+ randomized transactions."',
          '"Wrote 15 APB/AXI protocol assertions and found 3 RTL bugs, including address instability during wait states."',
          '"Automated regression with Python and Makefile, running 20 tests × 10 seeds per night."',
        ],
      },
      { type: 'h', text: 'STAR stories for behavioral rounds' },
      {
        type: 'p',
        text: 'Prepare three stories: a bug you found (symptom → evidence → root cause → fix → regression test), a challenge you overcame, and a time you learned something quickly. Structure each as **Situation, Task, Action, Result**, and finish with a measurable result.',
      },
      { type: 'h', text: 'Application strategy' },
      {
        type: 'list',
        items: [
          'Apply to DV internships and entry-level roles at EDA companies, chip product companies, service companies and startups.',
          'Do not wait for "perfect": start applying around Week 20.',
          'Track applications in a spreadsheet and follow up after a week.',
          'Practise explaining your UVM project aloud in three minutes.',
          'Be honest about what you have not done yet, and show what you are learning next.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Your portfolio is your proof',
        text: 'Two deep, well-understood UVM projects beat ten shallow ones. Be ready to explain every line of them.',
      },
    ],
    quiz: [
      {
        id: 'q17-1',
        q: 'Which of these is NOT a UVM phase?',
        options: ['connect_phase', 'compile_phase', 'run_phase', 'check_phase'],
        answer: 1,
        explain: 'There is no compile_phase. UVM phases are build, connect, end_of_elaboration, start_of_simulation, run, extract, check, report and final.',
      },
      {
        id: 'q17-2',
        q: 'For the factory to be able to substitute a derived component for a base component, the base component must be created with:',
        options: ['`new()`', '`type_id::create()`', '`copy()`', '`clone()`'],
        answer: 1,
        explain: 'type_id::create() goes through the factory, which consults registered overrides. Direct new() bypasses the factory.',
      },
      {
        id: 'q17-3',
        q: 'What is the best first step when your scoreboard reports a mismatch in a random test?',
        options: [
          'Edit the expected values so it passes',
          'Reproduce with the same logged seed, then inspect the first mismatch with a waveform',
          'Disable the scoreboard and rerun',
          'Change the test until the error disappears',
        ],
        answer: 1,
        explain: 'Reproducibility plus finding the first point of divergence is the core debugging loop; never paper over a failure.',
      },
      {
        id: 'q17-4',
        q: 'In the STAR method, R stands for:',
        options: ['Reference', 'Result', 'Reason', 'Response'],
        answer: 1,
        explain: 'Situation, Task, Action, Result — and the result should be measurable.',
      },
      {
        id: 'q17-5',
        q: 'Which of these is a functional coverage item?',
        options: ['Line coverage', 'Toggle coverage', 'A cross of read/write × wait-state count', 'Branch coverage'],
        answer: 2,
        explain: 'Line, branch, toggle and FSM coverage are code coverage metrics derived from the RTL. A cross of protocol scenarios is user-defined functional coverage.',
      },
      {
        id: 'q17-6',
        q: 'Which project best demonstrates protocol verification skills to an interviewer?',
        options: [
          'A calculator desktop app',
          'A UVM testbench for an AXI4-Lite slave with protocol assertions and coverage',
          'A Tic-tac-toe game',
          'A personal blog',
        ],
        answer: 1,
        explain: 'A UVM AXI4-Lite project combines UVM architecture, protocol knowledge, assertions, coverage and debug — exactly what DV interviews probe.',
      },
    ],
  },
];
