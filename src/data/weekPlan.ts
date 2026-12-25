import type { PlanDay } from '../types';

export const WEEK_ONE_PLAN: PlanDay[] = [
  {
    day: 1,
    title: 'Numbers, gates & first simulation',
    focus: 'Foundations',
    tasks: [
      { id: 'd1t1', text: 'Read the Lesson 1 notes: number systems, logic gates, Boolean algebra', minutes: 30 },
      { id: 'd1t2', text: 'Solve practice problems 1–6 (binary/hex conversion, De Morgan, NAND-only OR, half subtractor)', minutes: 45 },
      { id: 'd1t3', text: 'Open EDA Playground and run the half-adder testbench', minutes: 30 },
      { id: 'd1t4', text: 'Review answers and note every mistake in your journal', minutes: 20 },
    ],
    lessonIds: ['lab-first-simulation', 'numbers-gates-boolean'],
  },
  {
    day: 2,
    title: 'K-maps & combinational design',
    focus: 'Combinational logic',
    tasks: [
      { id: 'd2t1', text: 'Learn 2-, 3- and 4-variable K-maps, SOP/POS and don’t-cares', minutes: 40 },
      { id: 'd2t2', text: 'Derive the full adder: truth table → equations → circuit', minutes: 30 },
      { id: 'd2t3', text: 'Study 4:1 MUX, 2:4 decoder and 2-bit comparator', minutes: 30 },
      { id: 'd2t4', text: 'Solve 5 Boolean simplification problems by hand', minutes: 30 },
    ],
    lessonIds: ['k-maps-combinational'],
  },
  {
    day: 3,
    title: 'Verilog for combinational circuits',
    focus: 'Verilog HDL',
    tasks: [
      { id: 'd3t1', text: 'Code full adder, 4:1 MUX and 2:4 decoder in Verilog (dataflow + behavioral)', minutes: 50 },
      { id: 'd3t2', text: 'Write a testbench for each and run them on EDA Playground', minutes: 50 },
      { id: 'd3t3', text: 'Learn always_comb, case statements and the ternary operator', minutes: 30 },
    ],
    lessonIds: ['verilog-fundamentals', 'combinational-verilog'],
  },
  {
    day: 4,
    title: 'Latches & flip-flops',
    focus: 'Sequential logic',
    tasks: [
      { id: 'd4t1', text: 'Study SR latch (NOR/NAND) and gated D latch', minutes: 30 },
      { id: 'd4t2', text: 'Learn D, JK and T flip-flops with truth tables and excitation tables', minutes: 40 },
      { id: 'd4t3', text: 'Understand setup time, hold time, clock-to-Q and metastability', minutes: 30 },
      { id: 'd4t4', text: 'Code a D flip-flop with a testbench in Verilog', minutes: 30 },
    ],
    lessonIds: ['latches-flip-flops-timing'],
  },
  {
    day: 5,
    title: 'Registers, counters & shift registers',
    focus: 'Sequential building blocks',
    tasks: [
      { id: 'd5t1', text: 'Learn 4-bit registers and synchronous vs asynchronous counters', minutes: 35 },
      { id: 'd5t2', text: 'Study SISO, SIPO, PISO, PIPO shift registers, ring and Johnson counters', minutes: 35 },
      { id: 'd5t3', text: 'Code a 4-bit synchronous counter with a testbench', minutes: 50 },
    ],
    lessonIds: ['registers-counters-shift'],
  },
  {
    day: 6,
    title: 'Finite state machines',
    focus: 'FSMs',
    tasks: [
      { id: 'd6t1', text: 'Compare Mealy vs Moore machines; learn state diagram → table → circuit', minutes: 35 },
      { id: 'd6t2', text: 'Design a traffic-light controller (Moore) and a vending machine (Mealy)', minutes: 45 },
      { id: 'd6t3', text: 'Code one FSM in Verilog with a testbench', minutes: 45 },
    ],
    lessonIds: ['finite-state-machines'],
  },
  {
    day: 7,
    title: 'Review & consolidate',
    focus: 'Consolidation',
    tasks: [
      { id: 'd7t1', text: 'Write a one-page summary of the week in your own words', minutes: 30 },
      { id: 'd7t2', text: 'Redo every missed problem and quiz question', minutes: 45 },
      { id: 'd7t3', text: 'Take the Phase 1 review quiz in VerifQuest', minutes: 25 },
      { id: 'd7t4', text: 'Create a GitHub repo for your Verilog code', minutes: 20 },
    ],
    lessonIds: [],
  },
];
