import type { Snippet } from '../types';

export const SNIPPETS: Snippet[] = [
  {
    id: 'half-adder-tb',
    title: 'Half adder + self-checking testbench',
    description: 'XOR gives the sum bit, AND gives the carry. The testbench loops through all four input combinations and checks the outputs automatically.',
    lang: 'systemverilog',
    tags: ['Combinational', 'Testbench', 'Beginner'],
    code: `module half_adder (
    input  logic a,
    input  logic b,
    output logic sum,
    output logic carry
);
    assign sum   = a ^ b;
    assign carry = a & b;
endmodule

module tb_half_adder;
    logic a, b;
    logic sum, carry;

    half_adder dut (.a(a), .b(b), .sum(sum), .carry(carry));

    initial begin
        for (int i = 0; i < 4; i++) begin
            {a, b} = i[1:0];
            #1;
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
    id: 'full-adder',
    title: 'Full adder',
    description: 'Adds three 1-bit inputs (A, B, carry-in). Sum is the 3-input XOR; carry-out is the majority function.',
    lang: 'systemverilog',
    tags: ['Combinational', 'Arithmetic'],
    code: `module full_adder (
    input  logic a,
    input  logic b,
    input  logic cin,
    output logic sum,
    output logic cout
);
    assign sum  = a ^ b ^ cin;
    assign cout = (a & b) | (cin & (a ^ b));
endmodule`,
  },
  {
    id: 'mux4',
    title: '4:1 Multiplexer (always_comb + case)',
    description: 'Selects one of four data inputs using a 2-bit select line. Good example of latch-free combinational procedural code.',
    lang: 'systemverilog',
    tags: ['Combinational', 'always_comb'],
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
    id: 'd-ff',
    title: 'D flip-flop with async active-low reset',
    description: 'The fundamental storage element. Non-blocking assignment (<=) is mandatory inside always_ff.',
    lang: 'systemverilog',
    tags: ['Sequential', 'always_ff'],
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
    id: 'counter4',
    title: '4-bit synchronous up-counter',
    description: 'Counts on every rising clock edge while enable is high. Asynchronous active-low reset clears it.',
    lang: 'systemverilog',
    tags: ['Sequential', 'Counter'],
    code: `module counter4 (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       en,
    output logic [3:0] count
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n)   count <= 4'd0;
        else if (en)  count <= count + 4'd1;
    end
endmodule`,
  },
  {
    id: 'fsm-template',
    title: 'Two-process Moore FSM template',
    description: 'The classic FSM pattern: enum state, next-state always_comb, state register always_ff, and a Moore output decoded from state only.',
    lang: 'systemverilog',
    tags: ['Sequential', 'FSM'],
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
    id: 'tb-template',
    title: 'Self-checking testbench template',
    description: 'Copy this skeleton for every RTL project: clock generator, reset task, waveform dump, and an automatic pass/fail check.',
    lang: 'systemverilog',
    tags: ['Testbench', 'Template'],
    code: `module tb_template;
    logic clk = 0;
    logic rst_n = 0;

    // 10 ns clock period
    always #5 clk = ~clk;

    // Instantiate the DUT here:
    // my_dut dut (.clk(clk), .rst_n(rst_n), ...);

    task automatic apply_reset();
        rst_n = 0;
        repeat (3) @(posedge clk);
        rst_n = 1;
        @(posedge clk);
    endtask

    initial begin
        $dumpfile("wave.vcd");
        $dumpvars(0, tb_template);

        apply_reset();

        // Drive stimulus, wait, then compare outputs:
        // if (result !== expected)
        //     $error("Expected %0h but got %0h", expected, result);

        $display("TEST PASSED");
        $finish;
    end
endmodule`,
  },
  {
    id: 'sv-random-class',
    title: 'SystemVerilog class with random constraints',
    description: 'A constrained-random transaction: addr in a range, legal sizes, alignment rule, and a solve-before ordering hint.',
    lang: 'systemverilog',
    tags: ['SystemVerilog', 'OOP', 'Randomization'],
    code: `class packet;
    rand bit [7:0] addr;
    rand bit [7:0] data;
    rand bit       write;
    rand bit [2:0] size;

    constraint c_addr  { addr inside {[8'h00:8'h3F]}; }
    constraint c_legal { size inside {3'd1, 3'd2, 3'd4}; }
    constraint c_align { (size == 3'd4) -> (addr[1:0] == 2'b00); }
    constraint c_order { solve write before data; }

    function void print();
        $display("addr=0x%0h data=0x%0h write=%0b size=%0d",
                 addr, data, write, size);
    endfunction
endclass

module top;
    initial begin
        packet p = new();
        repeat (3) begin
            if (!p.randomize()) $error("randomization failed");
            p.print();
        end
    end
endmodule`,
  },
  {
    id: 'apb-sva',
    title: 'APB protocol assertions (SVA)',
    description: 'Four checks every APB slave interface should have: setup→access sequence, stable controls under wait states, PENABLE requires PSEL, and cover events for read/write completion.',
    lang: 'systemverilog',
    tags: ['SVA', 'APB', 'Protocol'],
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
    // Setup phase must be followed by Access phase
    property p_setup_to_access;
        @(posedge pclk) disable iff (!preset_n)
        (psel && !penable) |=> (psel && penable);
    endproperty
    a_setup_to_access: assert property (p_setup_to_access)
        else $error("APB: setup not followed by access");

    // Address/control must stay stable through wait states
    property p_stable_in_access;
        @(posedge pclk) disable iff (!preset_n)
        (psel && penable && !pready) |=>
            ($stable(paddr) && $stable(pwrite) &&
             (!pwrite || $stable(pwdata)));
    endproperty
    a_stable_in_access: assert property (p_stable_in_access)
        else $error("APB: address/control changed during access");

    // PENABLE may only be high when PSEL is high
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
    id: 'uvm-minimal',
    title: 'Minimal UVM test',
    description: 'The smallest useful UVM test: a uvm_test component, phase callbacks, and an objection that keeps run_phase alive.',
    lang: 'systemverilog',
    tags: ['UVM', 'Template'],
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
    id: 'fifo-sva-checker',
    title: 'FIFO invariants + valid/ready protocol assertions',
    description: 'A bindable checker for a synchronous FIFO (full/empty/count invariants) and a reusable VALID/READY channel checker for APB/AXI-style buses.',
    lang: 'systemverilog',
    tags: ['SVA', 'FIFO', 'Protocol'],
    code: `// ── FIFO invariants (bind to sync_fifo) ──────────────────────────
module fifo_invariants #(parameter int DEPTH = 8, parameter int AW = $clog2(DEPTH)) (
    input logic clk, input logic rst_n,
    input logic wr_en, input logic rd_en,
    input logic full, input logic empty,
    input logic [AW:0] count
);
    wire wr_acc = wr_en && !full;
    wire rd_acc = rd_en && !empty;

    a_not_both_flags: assert property (@(posedge clk) disable iff (!rst_n)
        !(full && empty));
    a_count_bound: assert property (@(posedge clk) disable iff (!rst_n)
        count <= DEPTH);
    a_flags_match_count: assert property (@(posedge clk) disable iff (!rst_n)
        (full == (count == DEPTH)) && (empty == (count == 0)));
    a_count_write: assert property (@(posedge clk) disable iff (!rst_n)
        wr_acc && !rd_acc |=> count == $past(count) + 1);
    a_count_read: assert property (@(posedge clk) disable iff (!rst_n)
        rd_acc && !wr_acc |=> count == $past(count) - 1);
    a_count_both: assert property (@(posedge clk) disable iff (!rst_n)
        wr_acc && rd_acc |=> count == $past(count));

    c_full: cover property (@(posedge clk) disable iff (!rst_n) full);
    c_simultaneous: cover property (@(posedge clk) disable iff (!rst_n) wr_acc && rd_acc);
endmodule

// ── Reusable VALID/READY checker ─────────────────────────────────
module ready_valid_checker #(parameter int W = 8, parameter string NAME = "rv") (
    input logic clk, input logic rst_n,
    input logic valid, input logic ready,
    input logic [W-1:0] payload
);
    a_ctrl_known: assert property (@(posedge clk) disable iff (!rst_n)
        !$isunknown(valid) && !$isunknown(ready))
        else $error("%s: valid/ready is X/Z", NAME);
    a_valid_held: assert property (@(posedge clk) disable iff (!rst_n)
        valid && !ready |=> valid)
        else $error("%s: VALID dropped before READY", NAME);
    a_payload_stable: assert property (@(posedge clk) disable iff (!rst_n)
        valid && !ready |=> $stable(payload))
        else $error("%s: payload changed while stalled", NAME);
    a_payload_known: assert property (@(posedge clk) disable iff (!rst_n)
        valid |-> !$isunknown(payload))
        else $error("%s: payload has X/Z while VALID", NAME);

    c_handshake: cover property (@(posedge clk) disable iff (!rst_n) valid && ready);
    c_stalled:   cover property (@(posedge clk) disable iff (!rst_n) valid && !ready);
endmodule`,
  },
  {
    id: 'axi4-burst-sva',
    title: 'AXI4 burst geometry SVA (4 KB, WRAP, WLAST)',
    description: 'Assertions for the AXI4 address-channel burst rules and a compact WLAST checker that pairs AWLEN with the write data beats.',
    lang: 'systemverilog',
    tags: ['AXI4', 'SVA', 'Protocol'],
    code: `module axi_burst_sva #(parameter int AW = 32) (
    input logic aclk, input logic aresetn,
    input logic awvalid, input logic [AW-1:0] awaddr,
    input logic [7:0] awlen, input logic [2:0] awsize, input logic [1:0] awburst,
    input logic arvalid, input logic [AW-1:0] araddr,
    input logic [7:0] arlen, input logic [2:0] arsize, input logic [1:0] arburst
);
    function automatic logic [31:0] burst_bytes(input logic [7:0] len, input logic [2:0] size);
        return (32'(len) + 1) << size;
    endfunction

    // No burst may cross a 4 KB boundary
    a_aw_4kb: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid |-> ({20'b0, awaddr[11:0]} + burst_bytes(awlen, awsize)) <= 32'd4096)
        else $error("AW burst crosses 4KB");
    a_ar_4kb: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid |-> ({20'b0, araddr[11:0]} + burst_bytes(arlen, arsize)) <= 32'd4096)
        else $error("AR burst crosses 4KB");

    // Reserved burst type
    a_aw_burst_reserved: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid |-> awburst != 2'b11);
    a_ar_burst_reserved: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid |-> arburst != 2'b11);

    // WRAP: length 2/4/8/16 beats, start aligned to beat size
    a_aw_wrap_len: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid && awburst == 2'b10 |-> awlen inside {8'd1, 8'd3, 8'd7, 8'd15});
    a_aw_wrap_align: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid && awburst == 2'b10 |-> (awaddr & ((32'd1 << awsize) - 1)) == 0);
    a_ar_wrap_len: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid && arburst == 2'b10 |-> arlen inside {8'd1, 8'd3, 8'd7, 8'd15});
    a_ar_wrap_align: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid && arburst == 2'b10 |-> (araddr & ((32'd1 << arsize) - 1)) == 0);

    c_wrap: cover property (@(posedge aclk) disable iff (!aresetn) awvalid && awburst == 2'b10);
endmodule

// WLAST must be high on the last beat of the burst (AW handshake before W beats)
module axi_wlast_sva (
    input logic aclk, input logic aresetn,
    input logic awvalid, input logic awready, input logic [7:0] awlen,
    input logic wvalid, input logic wready, input logic wlast
);
    int unsigned beats_left;
    logic active;

    always_ff @(posedge aclk or negedge aresetn) begin
        if (!aresetn) begin
            active <= 1'b0; beats_left <= 0;
        end else if (awvalid && awready) begin
            active <= 1'b1; beats_left <= int'(awlen) + 1;
        end else if (wvalid && wready && active) begin
            if (beats_left == 1) active <= 1'b0;
            beats_left <= beats_left - 1;
        end
    end

    a_wlast_exact: assert property (@(posedge aclk) disable iff (!aresetn)
        active && wvalid && wready |-> (wlast == (beats_left == 1)))
        else $error("WLAST mismatch: %0d beat(s) left", beats_left);
endmodule`,
  },
  {
    id: 'sv-axi-txn-constraints',
    title: 'Constrained-random AXI transaction class',
    description: 'A randomizable transaction for a 64-bit AXI4 bus: size-weighted distribution, legal WRAP lengths, aligned addresses, 4 KB boundary rule and WSTRB derived from the byte lanes.',
    lang: 'systemverilog',
    tags: ['Constraints', 'Randomization', 'AXI4'],
    code: `class axi_txn extends uvm_sequence_item;
    rand bit [31:0] addr;
    rand bit [2:0]  size;     // 0..3 on a 64-bit bus
    rand bit [1:0]  burst;    // 00 FIXED, 01 INCR, 10 WRAP
    rand bit [7:0]  len;      // beats - 1
    rand bit [63:0] data;
    rand bit [7:0]  strb;

    \`uvm_object_utils(axi_txn)
    function new(string name = "axi_txn"); super.new(name); endfunction

    constraint c_size  { size dist { 0 := 20, 1 := 20, 2 := 30, 3 := 30 }; }
    constraint c_burst { burst inside {2'b00, 2'b01, 2'b10}; }
    constraint c_len   {
        len dist { 8'd0 := 35, [8'd1:8'd3] :/ 30, [8'd4:8'd15] :/ 25, 8'd255 := 2 };
    }
    constraint c_wrap { burst == 2'b10 -> len inside {8'd1, 8'd3, 8'd7, 8'd15}; }

    // Alignment depends on size, so solve size first
    constraint c_align { solve size before addr; addr % (32'd1 << size) == 0; }

    // Whole burst stays inside one 4 KB page
    constraint c_4kb {
        (int'(addr[11:0]) + ((int'(len) + 1) << size)) <= 4096;
    }

    // Strobes match the addressed byte lanes for full-width writes
    constraint c_strb {
        (size == 3'd0) -> strb == (8'h01 << addr[2:0]);
        (size == 3'd1) -> strb == (8'h03 << addr[2:0]);
        (size == 3'd2) -> strb == (8'h0F << addr[2:0]);
        (size == 3'd3) -> strb == 8'hFF;
    }
endclass`,
  },
  {
    id: 'sv-coverage-txn',
    title: 'Transaction covergroup with cross, illegal and ignore bins',
    description: 'A functional coverage model for AXI-style transactions combining direction, burst type, response, address region and length, with illegal/ignored combinations explained.',
    lang: 'systemverilog',
    tags: ['Coverage', 'Covergroup', 'Functional Coverage'],
    code: `covergroup cg_axi with function sample(bit write, bit [1:0] burst, bit [1:0] resp,
                                          bit [31:0] addr, bit [7:0] len);
    option.per_instance = 1;
    option.goal = 100;

    cp_write: coverpoint write { bins rd = {0}; bins wr = {1}; }
    cp_burst: coverpoint burst {
        bins fixed = {2'b00};
        bins incr  = {2'b01};
        bins wrap  = {2'b10};
        illegal_bins reserved = {2'b11};
    }
    cp_resp: coverpoint resp {
        bins okay   = {2'b00};
        bins slverr = {2'b10};
    }
    cp_len: coverpoint len {
        bins one    = {0};
        bins b2_4   = {[1:3]};
        bins b5_16  = {[4:15]};
        bins b17_255 = {[16:254]};
        bins b256   = {255};
    }
    cp_region: coverpoint addr[11:8] {
        bins low  = {4'h0};
        bins high = {[4'h1:4'hF]};
    }

    // Only legal WRAP lengths count (sampled only for WRAP transactions)
    cp_wrap_len: coverpoint len iff (burst == 2'b10) {
        bins w2 = {8'd1}; bins w4 = {8'd3}; bins w8 = {8'd7}; bins w16 = {8'd15};
    }

    x_dir_burst: cross cp_write, cp_burst;
    x_dir_resp:  cross cp_write, cp_resp;
    // Coarse length bins are fine for direction x length.
    // WRAP-specific lengths are covered separately by cp_wrap_len above.
    x_dir_len:   cross cp_write, cp_len;
endgroup`,
  },
  {
    id: 'uvm-ral-adapter',
    title: 'UVM RAL adapter for a simple VALID/READY bus',
    description: 'An adapter that converts RAL register operations into bus items (reg2bus) and extracts address/data/status from bus items (bus2reg).',
    lang: 'systemverilog',
    tags: ['UVM', 'RAL', 'Adapter'],
    code: `class bus_reg_adapter extends uvm_reg_adapter;
    \`uvm_object_utils(bus_reg_adapter)

    function new(string name = "bus_reg_adapter");
        super.new(name);
        supports_byte_enable = 0;
        provides_responses   = 0;   // driver returns read data in the request item
    endfunction

    virtual function uvm_sequence_item reg2bus(const ref uvm_reg_bus_op rw);
        bus_item tr = bus_item::type_id::create("tr");
        tr.write = (rw.kind == UVM_WRITE);
        tr.addr  = rw.addr[31:0];
        tr.data  = rw.data[31:0];
        return tr;
    endfunction

    virtual function void bus2reg(uvm_sequence_item bus_item, ref uvm_reg_bus_op rw);
        bus_item tr;
        if (!$cast(tr, bus_item)) \`uvm_fatal("ADAPT", "bus_item is not a bus_item")
        rw.kind   = tr.write ? UVM_WRITE : UVM_READ;
        rw.addr   = tr.addr;
        rw.data   = tr.data;
        rw.status = (tr.resp == 2'b00) ? UVM_IS_OK : UVM_NOT_OK;
    endfunction
endclass

// In the env connect_phase:
//   regmodel.default_map.set_sequencer(agent.sqr, adapter);
//   regmodel.default_map.set_auto_predict(0);   // use uvm_reg_predictor instead
//   predictor.map = regmodel.default_map; predictor.adapter = adapter;
//   agent.ap.connect(predictor.bus_in);`,
  },
  {
    id: 'i2c-bitbang',
    title: 'I2C bit-banged master tasks (open-drain)',
    description: 'START, STOP, write-byte and ACK sampling tasks for a tristate open-drain I2C model with pull-ups.',
    lang: 'systemverilog',
    tags: ['I2C', 'BFM', 'Serial'],
    code: `// SDA and SCL are tri1 nets with pull-ups. The master drives 0 or releases (1'bz).
// sda_oe/scl_oe are 1 to pull the line low, 0 to release it.
localparam time T = 500ns;   // quarter of a 2 us SCL period (500 kHz) for simulation speed

task automatic i2c_start();
    sda_oe <= 1'b0; scl_oe <= 1'b0; #T;   // bus idle: both released (high)
    sda_oe <= 1'b1; #T;                   // SDA falls while SCL high -> START
    scl_oe <= 1'b1; #T;                   // pull SCL low to start shifting
endtask

task automatic i2c_stop();
    sda_oe <= 1'b1; #T;                   // SDA low
    scl_oe <= 1'b0; #T;                   // release SCL -> high while SDA low
    sda_oe <= 1'b0; #T;                   // release SDA -> rises while SCL high -> STOP
endtask

task automatic i2c_write_byte(input logic [7:0] b, output logic ack);
    for (int i = 7; i >= 0; i--) begin
        scl_oe <= 1'b1; #T;               // SCL low: change SDA
        sda_oe <= ~b[i]; #T;              // drive 0 for bit 0, release for bit 1
        scl_oe <= 1'b0; #T;               // SCL high: slave samples
    end
    scl_oe <= 1'b1; #T;                   // SCL low: prepare ACK slot
    sda_oe <= 1'b0; #T;                   // release SDA
    scl_oe <= 1'b0; #T;                   // 9th clock high
    ack = (sda === 1'b0);                 // slave holds SDA low for ACK
    scl_oe <= 1'b1; #T;                   // SCL low again
endtask`,
  },
  {
    id: 'uart-tx-rtl',
    title: 'UART transmitter RTL (8N1)',
    description: 'A small synthesizable UART transmitter with start, 8 data bits LSB first and stop bit. Parameterise CLKS_PER_BIT for your clock/baud rate.',
    lang: 'systemverilog',
    tags: ['UART', 'RTL', 'Serial'],
    code: `module uart_tx #(
    parameter int CLKS_PER_BIT = 27   // e.g. 50 MHz / (16 * 115200) ≈ 27 for 1-tick-per-bit designs
) (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       start,
    input  logic [7:0] data,
    output logic       tx,
    output logic       busy
);
    typedef enum logic [1:0] {IDLE, START, DATA, STOP} state_t;
    state_t      state;
    logic [7:0]  shreg;
    logic [3:0]  bit_idx;
    logic [15:0] clk_cnt;

    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state <= IDLE; tx <= 1'b1; busy <= 1'b0;
            shreg <= '0; bit_idx <= '0; clk_cnt <= '0;
        end else begin
            case (state)
                IDLE: begin
                    tx <= 1'b1;
                    if (start) begin
                        shreg <= data; state <= START; busy <= 1'b1; clk_cnt <= '0;
                    end
                end
                START: begin
                    tx <= 1'b0;
                    if (clk_cnt == CLKS_PER_BIT - 1) begin
                        clk_cnt <= '0; state <= DATA; bit_idx <= '0;
                    end else clk_cnt <= clk_cnt + 1'b1;
                end
                DATA: begin
                    tx <= shreg[0];
                    if (clk_cnt == CLKS_PER_BIT - 1) begin
                        clk_cnt <= '0;
                        shreg <= {1'b0, shreg[7:1]};
                        if (bit_idx == 7) state <= STOP; else bit_idx <= bit_idx + 1'b1;
                    end else clk_cnt <= clk_cnt + 1'b1;
                end
                STOP: begin
                    tx <= 1'b1;
                    if (clk_cnt == CLKS_PER_BIT - 1) begin
                        clk_cnt <= '0; state <= IDLE; busy <= 1'b0;
                    end else clk_cnt <= clk_cnt + 1'b1;
                end
                default: state <= IDLE;
            endcase
        end
    end
endmodule`,
  },
  {
    id: 'spi-mode0-bfm',
    title: 'SPI master transfer task (mode 0)',
    description: 'A testbench task that shifts one byte out on MOSI and captures MISO on the rising SCLK edge, with chip-select framing for SPI mode 0 (CPOL=0, CPHA=0).',
    lang: 'systemverilog',
    tags: ['SPI', 'BFM', 'Serial'],
    code: `// SPI mode 0: SCLK idles low; MOSI changes while SCLK is low,
// MISO is sampled on the rising (leading) edge. MSB first.
localparam time HALF = 10ns;   // 50 MHz SCLK for simulation

task automatic spi_transfer(input logic [7:0] mosi, output logic [7:0] miso);
    miso = 8'h00;
    // First bit must be valid before the first rising edge (CPHA = 0)
    for (int i = 7; i >= 0; i--) begin
        mosi_sig = mosi[i];
        #HALF;                 // setup time before the rising edge
        sclk = 1'b1;           // rising edge: slave samples MOSI
        miso[i] = miso_sig;    // master samples MISO at the same edge
        #HALF;
        sclk = 1'b0;           // falling edge: next data bit can change
    end
endtask

// Usage in a test:
// cs_n = 1'b0; #HALF;
// spi_transfer(8'hA5, rx);
// #HALF; cs_n = 1'b1; #HALF;   // CS# high for at least one half period`,
  },
];
