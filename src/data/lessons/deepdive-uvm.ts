import type { Lesson } from '../../types';

export const LESSONS_DEEPDIVE_UVM: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'uvm-environment-integration',
    phaseId: 'p5',
    order: 18,
    title: 'UVM in Practice: Agents, Env & Tests',
    subtitle: 'Assemble a reusable UVM environment, start virtual sequences and debug real UVM errors',
    minutes: 28,
    tags: ['UVM', 'Agent', 'Env', 'Virtual Sequence'],
    blocks: [
      { type: 'h', text: 'From pieces to a running testbench' },
      {
        type: 'p',
        text: 'You have seen `uvm_component` versus `uvm_object`, phases, the factory, `uvm_config_db`, TLM, sequences, drivers, monitors and scoreboards. The missing step is **integration**: who creates whom, who sets which config, how a test starts a sequence, and why the simulation sometimes ends at time zero. This lesson wires all the pieces into one runnable environment.',
      },
      { type: 'h', text: 'A clean project layout' },
      {
        type: 'code',
        lang: 'text',
        title: 'Typical UVM project structure',
        code: `apb_project/
├── rtl/
│   └── apb_slave.sv
├── tb/
│   ├── apb_if.sv
│   ├── apb_pkg.sv          // includes every class file below
│   ├── apb_item.sv
│   ├── apb_agent_cfg.sv
│   ├── apb_sequencer.sv
│   ├── apb_driver.sv
│   ├── apb_monitor.sv
│   ├── apb_agent.sv
│   ├── apb_scoreboard.sv
│   ├── apb_coverage.sv
│   ├── apb_env.sv
│   ├── apb_vsequencer.sv
│   ├── apb_seqs.sv         // sequence library
│   ├── apb_tests.sv
│   ├── apb_sva.sv
│   └── tb_top.sv
└── Makefile / run script`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Packages keep compilation sane',
        text: 'Put the interface in its own file (interfaces cannot live inside a package), import `uvm_pkg::*` and your package in `tb_top`, and include classes in dependency order inside `apb_pkg.sv`.',
      },
      { type: 'h', text: 'Configuration objects' },
      {
        type: 'p',
        text: 'Instead of scattering individual `int` and `bit` settings through `uvm_config_db`, group them in a config object per agent. Pass a virtual interface separately because its type is `virtual apb_if`.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_agent_cfg.sv',
        code: `class apb_agent_cfg extends uvm_object;
    uvm_active_passive_enum is_active = UVM_ACTIVE;
    bit has_coverage = 1;

    \`uvm_object_utils_begin(apb_agent_cfg)
        \`uvm_field_enum(uvm_active_passive_enum, is_active, UVM_ALL_ON)
        \`uvm_field_int(has_coverage, UVM_ALL_ON)
    \`uvm_object_utils_end

    function new(string name = "apb_agent_cfg");
        super.new(name);
    endfunction
endclass`,
      },
      { type: 'h', text: 'The agent: active or passive, one interface' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_agent.sv',
        code: `class apb_agent extends uvm_agent;
    \`uvm_component_utils(apb_agent)

    apb_agent_cfg  cfg;
    virtual apb_if vif;
    apb_sequencer  sqr;
    apb_driver     drv;
    apb_monitor    mon;
    uvm_analysis_port #(apb_item) ap;

    function new(string name, uvm_component parent);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        if (!uvm_config_db #(apb_agent_cfg)::get(this, "", "cfg", cfg))
            \`uvm_fatal("NOCFG", "apb_agent_cfg not found for this agent")
        if (!uvm_config_db #(virtual apb_if)::get(this, "", "vif", vif))
            \`uvm_fatal("NOVIF", "virtual interface apb_if not found")

        ap = new("ap", this);
        mon = apb_monitor::type_id::create("mon", this);
        uvm_config_db #(virtual apb_if)::set(this, "mon", "vif", vif);

        if (cfg.is_active == UVM_ACTIVE) begin
            sqr = apb_sequencer::type_id::create("sqr", this);
            drv = apb_driver::type_id::create("drv", this);
            uvm_config_db #(virtual apb_if)::set(this, "drv", "vif", vif);
        end
    endfunction

    function void connect_phase(uvm_phase phase);
        super.connect_phase(phase);
        mon.ap.connect(ap);                    // forward monitor transactions to the env
        if (cfg.is_active == UVM_ACTIVE)
            drv.seq_item_port.connect(sqr.seq_item_export);
    endfunction
endclass`,
      },
      {
        type: 'p',
        text: 'Setting `is_active = UVM_PASSIVE` builds only the monitor. That single switch lets you reuse the same agent on a bus you only observe, without touching the env or scoreboard.',
      },
      { type: 'h', text: 'The environment: connect, don’t create behaviour' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_env.sv',
        code: `class apb_env extends uvm_env;
    \`uvm_component_utils(apb_env)

    apb_agent         agent;
    apb_reg_scoreboard scb;
    apb_coverage      cov;
    apb_vsequencer    vsqr;

    function new(string name, uvm_component parent);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        agent = apb_agent::type_id::create("agent", this);
        scb   = apb_reg_scoreboard::type_id::create("scb", this);
        cov   = apb_coverage::type_id::create("cov", this);
        vsqr  = apb_vsequencer::type_id::create("vsqr", this);
    endfunction

    function void connect_phase(uvm_phase phase);
        super.connect_phase(phase);
        agent.ap.connect(scb.apb_imp);         // every observed transfer goes to checking
        agent.ap.connect(cov.analysis_export); // ...and to coverage
        vsqr.apb_sqr = agent.sqr;              // virtual sequencer points at the real one
    endfunction
endclass`,
      },
      {
        type: 'p',
        text: 'A scoreboard does not need two imps if it can predict expected reads from observed writes. This register-memory scoreboard only needs one analysis imp: writes update the mirror, reads are compared against it.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_reg_scoreboard.sv — a mirror-memory reference model',
        code: `class apb_reg_scoreboard extends uvm_scoreboard;
    \`uvm_component_utils(apb_reg_scoreboard)

    uvm_analysis_imp #(apb_item, apb_reg_scoreboard) apb_imp;
    bit [31:0] mem [bit [31:0]];
    int matched, mismatched;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        apb_imp = new("apb_imp", this);
    endfunction

    function void write(apb_item tr);
        bit [31:0] exp;
        if (tr.write) begin
            mem[tr.addr] = tr.data;            // predictor: write updates the mirror
            return;
        end
        exp = mem.exists(tr.addr) ? mem[tr.addr] : 32'h0;
        if (tr.data !== exp) begin
            mismatched++;
            \`uvm_error("APB_SCB", $sformatf("read 0x%08h = 0x%08h, expected 0x%08h",
                                             tr.addr, tr.data, exp))
        end else begin
            matched++;
        end
    endfunction

    function void report_phase(uvm_phase phase);
        \`uvm_info("APB_SCB", $sformatf("matched=%0d mismatched=%0d", matched, mismatched), UVM_LOW)
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Real DUTs need a real predictor',
        text: 'A pure memory mirror works for RAM-like slaves. For RO, W1C or status registers, model read/write side effects in the scoreboard (or use a RAL predictor) instead of assuming every write sticks.',
      },
      { type: 'h', text: 'Coverage as a subscriber' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_coverage.sv',
        code: `class apb_coverage extends uvm_subscriber #(apb_item);
    \`uvm_component_utils(apb_coverage)

    covergroup cg_apb with function sample(apb_item tr);
        option.per_instance = 1;
        cp_write:  coverpoint tr.write;
        cp_region: coverpoint tr.addr[11:8] {
            bins low  = {4'h0};
            bins rest = {[4'h1:4'hF]};
        }
        cp_align: coverpoint tr.addr[1:0] {
            bins aligned = {2'b00};
            illegal_bins misaligned = {2'b01, 2'b10, 2'b11};
        }
        x_rw_region: cross cp_write, cp_region;
    endgroup

    function new(string name, uvm_component parent);
        super.new(name, parent);
        cg_apb = new();
    endfunction

    function void write(apb_item t);
        cg_apb.sample(t);
    endfunction
endclass`,
      },
      { type: 'h', text: 'Virtual sequencer and virtual sequence' },
      {
        type: 'p',
        text: 'A **virtual sequencer** holds handles to the real sequencers. A **virtual sequence** runs on it and coordinates sub-sequences across interfaces without touching any pin. It does not create bus items itself.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_vsequencer.sv + a smoke virtual sequence',
        code: `class apb_vsequencer extends uvm_sequencer;
    \`uvm_component_utils(apb_vsequencer)
    apb_sequencer apb_sqr;

    function new(string name, uvm_component parent);
        super.new(name, parent);
    endfunction
endclass

class apb_smoke_vseq extends uvm_sequence;
    \`uvm_object_utils(apb_smoke_vseq)
    \`uvm_declare_p_sequencer(apb_vsequencer)

    function new(string name = "apb_smoke_vseq");
        super.new(name);
    endfunction

    task body();
        // Write 16 random words to consecutive word addresses
        for (int i = 0; i < 16; i++) begin
            apb_write_seq wr = apb_write_seq::type_id::create($sformatf("wr_%0d", i));
            if (!wr.randomize() with { addr == (i * 4); })
                \`uvm_fatal("RAND", "apb_write_seq randomization failed")
            wr.start(p_sequencer.apb_sqr);
        end
        // Read them back; the scoreboard checks every read
        for (int i = 0; i < 16; i++) begin
            apb_read_seq rd = apb_read_seq::type_id::create($sformatf("rd_%0d", i));
            if (!rd.randomize() with { addr == (i * 4); })
                \`uvm_fatal("RAND", "apb_read_seq randomization failed")
            rd.start(p_sequencer.apb_sqr);
        end
    endtask
endclass`,
      },
      { type: 'h', text: 'The test: configure, start, drain, finish' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_smoke_test.sv',
        code: `class apb_smoke_test extends uvm_test;
    \`uvm_component_utils(apb_smoke_test)

    apb_env env;
    virtual apb_if vif;

    function new(string name = "apb_smoke_test", uvm_component parent = null);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        apb_agent_cfg cfg;
        super.build_phase(phase);

        if (!uvm_config_db #(virtual apb_if)::get(this, "", "vif", vif))
            \`uvm_fatal("NOVIF", "test did not receive the virtual interface")

        // Top-level tb sets vif at scope "uvm_test_top".
        // Forward it (and the agent config) to the agent instance.
        uvm_config_db #(virtual apb_if)::set(this, "env.agent", "vif", vif);

        cfg = apb_agent_cfg::type_id::create("cfg");
        cfg.is_active = UVM_ACTIVE;
        uvm_config_db #(apb_agent_cfg)::set(this, "env.agent", "cfg", cfg);

        env = apb_env::type_id::create("env", this);
    endfunction

    function void end_of_elaboration_phase(uvm_phase phase);
        // A watchdog: fail instead of hanging forever on a deadlocked bus
        uvm_top.set_timeout(2ms, 0);
    endfunction

    task run_phase(uvm_phase phase);
        apb_smoke_vseq vseq = apb_smoke_vseq::type_id::create("vseq");
        phase.raise_objection(this);

        wait (vif.preset_n === 1'b1);        // synchronise to reset release
        repeat (2) @(posedge vif.pclk);

        vseq.start(env.vsqr);                // blocks until all sub-sequences finish

        repeat (8) @(posedge vif.pclk);      // drain: let in-flight responses complete
        phase.drop_objection(this);
    endtask
endclass

// tb_top.sv (excerpt)
// module tb_top;
//   import uvm_pkg::*; import apb_pkg::*;
//   logic pclk = 0; always #5 pclk = ~pclk;
//   apb_if apb_vif(pclk);
//   apb_slave dut (.pclk(pclk), .preset_n(apb_vif.preset_n), ...);
//   initial begin
//     uvm_config_db #(virtual apb_if)::set(null, "uvm_test_top", "vif", apb_vif);
//     run_test("apb_smoke_test");
//   end
// endmodule`,
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Objection discipline',
        text: 'Raise the objection **before** the first time-consuming statement, start the sequence, wait for the bus to drain, then drop it. If no component raises an objection, `run_phase` ends at time zero and your stimulus never runs.',
      },
      { type: 'h', text: 'Real UVM errors and what they usually mean' },
      {
        type: 'table',
        headers: ['Symptom', 'Likely cause', 'Fix'],
        rows: [
          ['Simulation ends at time 0 with no stimulus', 'No objection was raised in `run_phase`', 'Raise an objection before waiting or starting sequences'],
          ['`[NOVIF] ... virtual interface not found`', 'config_db `set` path/type does not match where `get` looks', 'Print the full path; set `vif` at the exact agent path or use a wildcard `env.agent*`'],
          ['`[NOCFG] ... cfg not found`', 'Agent built before test set its config, or wrong instance name', 'Set config in `build_phase` before creating the env, or set it from env'],
          ['Null handle when driver calls `vif.psel <= 1`', 'Driver never got its `vif` (agent did not forward it)', 'Agent must `set(this, "drv", "vif", vif)` before `create("drv", this)`'],
          ['`Factory did not create ...` or `type not registered`', 'Missing `` `uvm_object_utils `` / `` `uvm_component_utils `` macro', 'Register every class before using `type_id::create()`'],
          ['Sequence hangs in `finish_item()`', 'Driver never calls `get_next_item()`/`item_done()`, or sequence is started on the wrong sequencer', 'Start on the real sequencer (or via virtual sequencer handle); check driver loop'],
          ['`UVM_ERROR [SCB]` mismatches at end of test', 'Test dropped objection before responses drained, or monitor/scoreboard timing is off', 'Add drain cycles and align monitor sampling with DUT output latency'],
        ],
      },
      { type: 'h', text: 'Running a regression' },
      {
        type: 'list',
        items: [
          'Pass the test name at runtime: `+UVM_TESTNAME=apb_smoke_test` (or `run_test("apb_smoke_test")`).',
          'Set the seed with your simulator’s flag (for example `+ntb_random_seed=<n>` on VCS, `-sv_seed <n>` on Questa, `-svseed <n>` on Xcelium).',
          'Fail a run if the UVM report summary shows any `UVM_ERROR` or `UVM_FATAL` — grep or parse the log automatically.',
          'Set verbosity per test (`+UVM_VERBOSITY=UVM_MEDIUM`) so logs stay readable; use `UVM_HIGH` only when debugging.',
          'Keep one test per failure mode, and make every test self-checking through the scoreboard or assertions.',
        ],
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Make the environment reusable',
        text: 'Tests should only configure agents, pick sequences and set checks. If a test reaches into pins directly, move that behaviour into a sequence or driver task so the next test can reuse it.',
      },
    ],
    quiz: [
      {
        id: 'q20-1',
        q: 'What does a virtual sequencer contain?',
        options: [
          'Pin-level drivers for every interface',
          'Handles to real sequencers so a virtual sequence can start sequences on several interfaces',
          'A copy of every transaction in the test',
          'The DUT clock and reset',
        ],
        answer: 1,
        explain: 'A virtual sequencer is not connected to a driver. It holds references to real sequencers (for example `apb_sqr` and `axi_sqr`) so a virtual sequence can coordinate them.',
      },
      {
        id: 'q20-2',
        q: 'In the test class, the top-level `tb_top` set the virtual interface at `"uvm_test_top"`. How does `apb_agent` get it?',
        options: [
          'It accesses `tb_top.apb_vif` directly',
          'The test retrieves it and sets it at `"env.agent"` (or a wildcard path covering it), and the agent reads it with `get(this, "", "vif", vif)`',
          'The agent creates the interface itself',
          'It is passed automatically to every component',
        ],
        answer: 1,
        explain: 'uvm_config_db entries are scoped by path. The test receives or retrieves the vif and re-publishes it at the agent path; the agent then gets it with an empty relative path.',
      },
      {
        id: 'q20-3',
        q: 'Which phase should create child components with `type_id::create()`?',
        options: ['connect_phase', 'build_phase', 'run_phase', 'report_phase'],
        answer: 1,
        explain: 'Components are created in build_phase, which runs top-down. connect_phase runs after all components exist and wires the TLM connections.',
      },
      {
        id: 'q20-4',
        q: 'A test ends at simulation time 0 with no transactions. What is the most likely bug?',
        options: [
          'The scoreboard has no analysis imp',
          'No component raised an objection in run_phase',
          'The clock period is too small',
          'The factory override failed',
        ],
        answer: 1,
        explain: 'UVM keeps run_phase alive only while at least one objection is raised. Without `phase.raise_objection(this)` before time-consuming code, the phase ends immediately.',
      },
      {
        id: 'q20-5',
        q: 'What is the quickest way to reuse an agent on an interface that you only monitor?',
        options: [
          'Copy the agent class and delete the driver',
          'Set the agent config to `UVM_PASSIVE` so build_phase skips the driver and sequencer',
          'Disable assertions',
          'Start a dummy sequence',
        ],
        answer: 1,
        explain: 'A passive agent contains only the monitor. Making the active/passive choice a config field lets the same agent class be reused for both driving and observing.',
      },
      {
        id: 'q20-6',
        q: 'Why add a few extra clock cycles (drain) after the last sequence returns, before dropping the objection?',
        options: [
          'To let the DUT reset itself',
          'To let in-flight bus responses reach the monitor and scoreboard before the test ends',
          'To make coverage hit 100% automatically',
          'To restart the UVM phases',
        ],
        answer: 1,
        explain: '`finish_item()` returns when the driver finishes driving, but responses or read data can appear on later cycles. Draining ensures the monitor publishes them and the scoreboard checks them before run_phase ends.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'uvm-ral',
    phaseId: 'p5',
    order: 19,
    title: 'UVM Register Abstraction Layer (RAL)',
    subtitle: 'Model registers once, then verify them with frontdoor/backdoor access, adapters and built-in sequences',
    minutes: 26,
    tags: ['UVM', 'RAL', 'Registers'],
    blocks: [
      { type: 'h', text: 'Why RAL exists' },
      {
        type: 'p',
        text: 'A real peripheral can have hundreds of registers with bit fields, reset values, access policies and side effects. Without an abstraction, every test hard-codes addresses and bit positions. The **UVM Register Abstraction Layer (RAL)** gives you a register model that:',
      },
      {
        type: 'list',
        items: [
          'Represents registers, fields, blocks and address maps in SystemVerilog classes.',
          'Tracks a **mirror** of what the hardware should contain.',
          'Lets you read/write through the real bus (**frontdoor**) or simulator paths (**backdoor**).',
          'Comes with reusable built-in sequences for reset values, bit-bash and access checks.',
          'Generates coverage and access information you can connect to your environment.',
        ],
      },
      { type: 'h', text: 'The pieces' },
      {
        type: 'table',
        headers: ['Class', 'Role'],
        rows: [
          ['`uvm_reg_field`', 'A bit field inside a register: width, position, access policy, reset value, volatility'],
          ['`uvm_reg`', 'A register made of fields; supports `read`, `write`, `mirror`, `predict`'],
          ['`uvm_reg_block`', 'A container of registers and sub-blocks with one or more address maps'],
          ['`uvm_reg_map`', 'Translates register offsets to bus addresses; holds the sequencer and adapter'],
          ['`uvm_reg_adapter`', 'Converts between RAL bus operations and your bus item (`reg2bus`, `bus2reg`)'],
          ['`uvm_reg_predictor`', 'Observes bus transactions from the monitor and updates the mirror (explicit prediction)'],
          ['`uvm_reg_sequence`', 'Base class for register sequences; the UVM library ships useful ones'],
        ],
      },
      { type: 'h', text: 'Defining a register with fields' },
      {
        type: 'p',
        text: 'The `configure()` arguments for a field are: parent register, bit width, LSB position, access policy, volatile flag, reset value, has-reset flag, is-rand flag, individually-accessible flag.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'ctrl_reg.sv',
        code: `class ctrl_reg extends uvm_reg;
    \`uvm_object_utils(ctrl_reg)

    rand uvm_reg_field enable;
    rand uvm_reg_field mode;
    uvm_reg_field      status;

    function new(string name = "ctrl_reg");
        super.new(name, 32, UVM_NO_COVERAGE);
    endfunction

    virtual function void build();
        enable = uvm_reg_field::type_id::create("enable");
        enable.configure(this, 1, 0, "RW", 0, 1'b0, 1, 1, 0);

        mode = uvm_reg_field::type_id::create("mode");
        mode.configure(this, 2, 1, "RW", 0, 2'b00, 1, 1, 0);

        // STATUS is read-only, changed by the DUT, so mark it volatile and not rand
        status = uvm_reg_field::type_id::create("status");
        status.configure(this, 1, 8, "RO", 1, 1'b0, 1, 0, 0);
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Access policies you will meet',
        text: '`RW` (read/write), `RO` (read-only, writes ignored), `WO` (write-only, reads return 0), `W1C` (write 1 to clear), `W1S` (write 1 to set), `RC` (read clears), and `WRC` (write sets, read clears). Match the spec exactly — RAL uses this policy in mirror and built-in sequences.',
      },
      { type: 'h', text: 'The register block and address map' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_reg_block.sv',
        code: `class apb_reg_block extends uvm_reg_block;
    \`uvm_object_utils(apb_reg_block)

    rand ctrl_reg ctrl;
    rand data_reg data;

    function new(string name = "apb_reg_block");
        super.new(name, UVM_NO_COVERAGE);
    endfunction

    virtual function void build();
        // 32-bit bus, little-endian, byte-addressed, base address 0
        default_map = create_map("default_map", 'h0, 4, UVM_LITTLE_ENDIAN, 1);

        ctrl = ctrl_reg::type_id::create("ctrl");
        ctrl.configure(this);
        ctrl.build();
        // Optional backdoor path: slice name inside the DUT, offset 0, 32 bits
        ctrl.add_hdl_path_slice("ctrl_q", 0, 32);
        default_map.add_reg(ctrl, 'h00, "RW");

        data = data_reg::type_id::create("data");
        data.configure(this);
        data.build();
        default_map.add_reg(data, 'h04, "RW");

        add_hdl_path("tb_top.dut");   // root for all register HDL paths
        lock_model();                 // freeze the model after building it
    endfunction
endclass`,
      },
      {
        type: 'p',
        text: 'The offset passed to `add_reg()` is in **bytes** (with byte addressing on). A 32-bit register at offset `0x04` lands at address `base + 4`. Call `lock_model()` once after all registers and maps are added.',
      },
      { type: 'h', text: 'The adapter: translating RAL operations to APB items' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'apb_reg_adapter.sv',
        code: `class apb_reg_adapter extends uvm_reg_adapter;
    \`uvm_object_utils(apb_reg_adapter)

    function new(string name = "apb_reg_adapter");
        super.new(name);
        supports_byte_enable = 0;
        provides_responses   = 0;   // driver completes the request item itself
    endfunction

    virtual function uvm_sequence_item reg2bus(const ref uvm_reg_bus_op rw);
        apb_item tr = apb_item::type_id::create("tr");
        tr.write = (rw.kind == UVM_WRITE);
        tr.addr  = rw.addr[31:0];
        tr.data  = rw.data[31:0];
        return tr;
    endfunction

    virtual function void bus2reg(uvm_sequence_item bus_item, ref uvm_reg_bus_op rw);
        apb_item tr;
        if (!$cast(tr, bus_item)) \`uvm_fatal("ADAPT", "bus_item is not an apb_item")
        rw.kind   = tr.write ? UVM_WRITE : UVM_READ;
        rw.addr   = tr.addr;
        rw.data   = tr.data;        // monitor fills tr.data with PRDATA on reads
        rw.status = UVM_IS_OK;
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Two ways to get read data back',
        text: 'With `provides_responses = 0`, your driver must put read data into the request item before `item_done()`. If your driver instead sends a separate response item, set `provides_responses = 1` so the register map waits for it.',
      },
      { type: 'h', text: 'Hooking the model into the environment' },
      {
        type: 'p',
        text: 'There are two prediction styles. **Auto-predict** updates the mirror when a register operation is issued — simple, but it trusts the driver more than the pins. **Explicit prediction** watches monitor transactions through a `uvm_reg_predictor` and updates the mirror from what actually happened on the bus. Explicit prediction is the better default for checking.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'In the env: build the model, map, adapter and predictor',
        code: `class apb_env extends uvm_env;
    // ... agent, scoreboard, coverage as before ...
    apb_reg_block                    regmodel;
    apb_reg_adapter                  adapter;
    uvm_reg_predictor #(apb_item)    predictor;

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        // ... create agent etc. ...
        regmodel = apb_reg_block::type_id::create("regmodel");
        regmodel.build();
        adapter = apb_reg_adapter::type_id::create("adapter");
    endfunction

    function void connect_phase(uvm_phase phase);
        super.connect_phase(phase);
        // ... agent.ap connections ...
        regmodel.default_map.set_sequencer(agent.sqr, adapter);
        regmodel.default_map.set_auto_predict(0);   // explicit prediction only

        predictor = uvm_reg_predictor #(apb_item)::type_id::create("predictor", this);
        predictor.map     = regmodel.default_map;
        predictor.adapter = adapter;
        agent.ap.connect(predictor.bus_in);
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Do not enable both predictors',
        text: 'If auto-predict is on and a predictor is also connected, the mirror can update twice or in the wrong order. Pick one: explicit prediction for checking, auto-predict only for quick bring-up.',
      },
      { type: 'h', text: 'Using the model in tests and sequences' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Frontdoor and backdoor access',
        code: `// Inside a test or sequence (regmodel handle comes from env):
uvm_status_e   status;
uvm_reg_data_t value;

// Frontdoor: RAL builds an apb_item, sends it through the sequencer/driver,
// and the predictor updates the mirror from the observed bus transfer.
env.regmodel.ctrl.write(status, 32'h0000_0005, UVM_FRONTDOOR, .parent(this));
if (status != UVM_IS_OK) \`uvm_error("RAL", "ctrl write failed")

env.regmodel.ctrl.read(status, value, UVM_FRONTDOOR, .parent(this));
\`uvm_info("RAL", $sformatf("ctrl = 0x%0h", value), UVM_LOW)

// Mirror check: read and compare against the mirrored/desired value
env.regmodel.ctrl.mirror(status, UVM_CHECK, UVM_FRONTDOOR, .parent(this));

// Backdoor: peek/poke through the simulator's HDL path (needs add_hdl_path + read/write access)
env.regmodel.ctrl.read(status, value, UVM_BACKDOOR);
env.regmodel.ctrl.write(status, 32'h0000_0001, UVM_BACKDOOR);`,
      },
      {
        type: 'list',
        items: [
          '**Frontdoor** exercises the real bus, adapter, driver, monitor and predictor — use it for functional verification.',
          '**Backdoor** reads or writes the register directly in the simulator — fast for initialisation or checking state, but it bypasses the bus and does not verify access policies.',
          'Backdoor access needs HDL paths (`add_hdl_path`, `add_hdl_path_slice`) and VPI/access visibility, and the paths must match the elaborated hierarchy.',
          'Call `mirror(UVM_CHECK)` after reset and after sequences to confirm hardware matches the model.',
        ],
      },
      { type: 'h', text: 'Built-in register sequences' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'In the test’s run_phase: built-in self-checking register tests',
        code: `phase.raise_objection(this);
wait (vif.preset_n === 1'b1);

// 1. Check every register's reset value against the model
uvm_reg_hw_reset_seq rst_seq = uvm_reg_hw_reset_seq::type_id::create("rst_seq");
rst_seq.model = env.regmodel;
rst_seq.start(null);

// 2. Walk 0/1 through every bit of every register (respects field access policies)
uvm_reg_bit_bash_seq bash_seq = uvm_reg_bit_bash_seq::type_id::create("bash_seq");
bash_seq.model = env.regmodel;
bash_seq.start(null);

phase.drop_objection(this);`,
      },
      {
        type: 'p',
        text: 'These library sequences read and write registers through the map, so they need the map’s sequencer and adapter to be configured. They also rely on correct reset values, access policies and field volatility in your model.',
      },
      { type: 'h', text: 'RAL gotchas that show up in real projects' },
      {
        type: 'list',
        items: [
          '**Wrong field configure order:** width, LSB, access, volatile, reset, has_reset, is_rand, individually_accessible — one wrong argument shifts every field.',
          '**Volatile fields:** hardware-updated status/counter fields should be `volatile=1`; bit-bash and mirror checks skip them appropriately.',
          '**RO/W1C side effects:** a plain mirror predictor does not model write-1-to-clear semantics. Override `predict()` or update the mirror in a custom predictor / scoreboard.',
          '**Indirect and FIFO registers:** RAL supports them, but specify the field access mode and indirection carefully; verify with directed tests.',
          '**Map rights vs field rights:** field access is the primary policy; map rights restrict what bus paths may do.',
          '**Address units:** a 32-bit register uses 4 bytes; adding at offset `1` would overlap. Check `get_address()` in a unit test.',
          '**Zero-time loops:** starting register sequences with `null` works when the map has a sequencer; otherwise the sequence has nowhere to send items.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'What interviewers ask about RAL',
        text: 'Be ready to explain the adapter (`reg2bus` / `bus2reg`), the difference between auto-predict and a predictor, frontdoor vs backdoor, the built-in reset and bit-bash sequences, and how volatile/RO/W1C fields affect mirror checks.',
      },
      { type: 'h', text: 'Mini exercise' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Add a 32-bit `version_reg` at offset `0x1C`, read-only, reset value `32’h0001_0000`.',
          'Add a `W1C` interrupt register at `0x18`: bit 0 is `done_irq`, reset 0. Write a sequence that enables interrupts, waits for done, reads IRQ, writes 1 to clear, then reads again.',
          'Decide which fields are volatile. Run `uvm_reg_hw_reset_seq` and explain what it checks.',
        ],
      },
    ],
    quiz: [
      {
        id: 'q21-1',
        q: 'What is the role of `uvm_reg_adapter`?',
        options: [
          'It stores the reset values of every register',
          'It converts between RAL bus operations and the agent’s bus sequence item using `reg2bus()` and `bus2reg()`',
          'It drives the pins directly',
          'It generates the coverage report',
        ],
        answer: 1,
        explain: 'The adapter bridges the generic RAL register map and your protocol-specific transaction type: reg2bus builds a bus item for a register access; bus2reg extracts address, data and status from a bus item.',
      },
      {
        id: 'q21-2',
        q: 'In `uvm_reg_field::configure(...)`, what does `volatile = 1` mean?',
        options: [
          'The field loses its value on reset',
          'The field can change due to hardware activity, so mirror/bit-bash checks should treat it accordingly',
          'The field is write-only',
          'The field is stored in a different register',
        ],
        answer: 1,
        explain: 'Volatile fields are allowed to change without a bus write (for example status bits or counters). Marking them volatile lets RAL avoid false mirror mismatches and skip them in destructive checks.',
      },
      {
        id: 'q21-3',
        q: 'Why prefer an explicit `uvm_reg_predictor` over auto-predict in a checking environment?',
        options: [
          'It is faster to compile',
          'It updates the mirror from transactions observed on the bus by the monitor, so the mirror reflects what the hardware actually saw',
          'It removes the need for an adapter',
          'It disables backdoor access',
        ],
        answer: 1,
        explain: 'With explicit prediction, the monitor broadcasts completed bus transfers to the predictor via `bus_in`; the mirror follows real bus activity. Auto-predict updates on the operation issued by RAL, before (or without) observing the pins.',
      },
      {
        id: 'q21-4',
        q: 'Which access is better for verifying the bus protocol and adapter path of a register read?',
        options: ['UVM_BACKDOOR', 'UVM_FRONTDOOR', 'Direct hierarchical reference to the DUT', 'Disabling the predictor'],
        answer: 1,
        explain: 'Frontdoor accesses go through the register map, sequencer, adapter, driver and bus. Backdoor accesses poke the simulator directly, which is fast for setup/debug but does not exercise the bus path.',
      },
      {
        id: 'q21-5',
        q: 'What must you call after adding all registers and maps to a `uvm_reg_block`?',
        options: ['`reset()`', '`lock_model()`', '`set_auto_predict(1)`', '`mirror()`'],
        answer: 1,
        explain: '`lock_model()` finalises and freezes the register model after construction. After that, the model can be used for address resolution, prediction and sequences.',
      },
      {
        id: 'q21-6',
        q: 'Which built-in RAL sequence checks that every register matches its configured reset value?',
        options: ['`uvm_reg_bit_bash_seq`', '`uvm_reg_hw_reset_seq`', '`uvm_reg_access_seq`', '`uvm_reg_mem_walk_seq`'],
        answer: 1,
        explain: '`uvm_reg_hw_reset_seq` reads registers through the model and compares them with the reset values. `uvm_reg_bit_bash_seq` then walks 0/1 patterns through the bits to check read/write behaviour.',
      },
    ],
  },
];
