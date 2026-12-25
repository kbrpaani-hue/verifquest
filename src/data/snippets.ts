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
];
