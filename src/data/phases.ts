import type { Phase } from '../types';

export const PHASES: Phase[] = [
  {
    id: 'p0',
    order: 0,
    title: 'Setup & Orientation',
    short: 'Setup',
    weeks: 'Week 1',
    summary:
      'Learn what a verification engineer actually does, set up your simulation environment, and run your very first testbench.',
    topics: ['What DV engineers do', 'RTL vs testbench', 'EDA Playground', 'Icarus + GTKWave', 'Your first simulation'],
    milestone: 'Run your first Verilog simulation and see its output + waveform.',
    color: '#6366f1',
    icon: 'rocket',
  },
  {
    id: 'p1',
    order: 1,
    title: 'Digital Electronics',
    short: 'Digital',
    weeks: 'Weeks 1–3',
    summary:
      'The grammar of hardware. Master number systems, logic gates, Boolean algebra, K-maps, memories, counters and state machines — you cannot verify RTL you cannot read.',
    topics: ['Number systems', 'Logic gates', 'Boolean algebra', 'K-maps', 'Combinational blocks', 'Latches & flip-flops', 'Setup / hold', 'Counters', 'FSMs'],
    milestone: 'Solve 25 digital design problems and design a traffic-light FSM on paper.',
    color: '#0ea5e9',
    icon: 'cpu',
  },
  {
    id: 'p2',
    order: 2,
    title: 'Verilog HDL',
    short: 'Verilog',
    weeks: 'Weeks 4–6',
    summary:
      'Read and write the language designs are built in. Learn dataflow, behavioral and gate-level styles, blocking vs non-blocking rules, and self-checking testbenches.',
    topics: ['Modules & ports', 'assign / always', 'Blocking vs non-blocking', 'always_comb / always_ff', 'Testbench anatomy', 'Self-checking', 'RTL projects'],
    milestone: '5–6 working RTL + testbench projects (adder, MUX, counter, shift register, ALU, FIFO).',
    color: '#8b5cf6',
    icon: 'code',
  },
  {
    id: 'p3',
    order: 3,
    title: 'SystemVerilog for Verification',
    short: 'SystemVerilog',
    weeks: 'Weeks 7–10',
    summary:
      'The verification language. Classes and OOP, randomisation and constraints, functional coverage and SystemVerilog Assertions — the four pillars of a modern testbench.',
    topics: ['Data types & arrays', 'Interfaces', 'Classes & OOP', 'rand / randc', 'Constraints', 'Covergroups', 'SVA assertions'],
    milestone: 'Write a class-based constrained-random testbench with coverage for an ALU or FIFO.',
    color: '#d946ef',
    icon: 'boxes',
  },
  {
    id: 'p4',
    order: 4,
    title: 'Verification Methodology',
    short: 'Methodology',
    weeks: 'Weeks 11–13',
    summary:
      'Stop testing by hand. Build layered, self-checking testbenches with drivers, monitors and scoreboards, and run a coverage-driven verification loop.',
    topics: ['Testbench architecture', 'Driver & monitor', 'Scoreboard', 'Directed vs random', 'Coverage closure', 'Verification plan'],
    milestone: 'Build a fully self-checking SystemVerilog testbench for a synchronous FIFO.',
    color: '#f59e0b',
    icon: 'shield',
  },
  {
    id: 'p5',
    order: 5,
    title: 'UVM',
    short: 'UVM',
    weeks: 'Weeks 14–19',
    summary:
      'The industry-standard methodology. Learn components and phases, the factory, config DB, TLM, agents, sequences and scoreboards — the core of every DV interview.',
    topics: ['uvm_component vs uvm_object', 'Phases', 'Factory', 'uvm_config_db', 'TLM ports', 'Sequence → sequencer → driver', 'Monitor & scoreboard', 'Virtual sequences'],
    milestone: 'Build a UVM testbench for an APB or AXI-Lite slave with scoreboard + coverage.',
    color: '#10b981',
    icon: 'layers',
  },
  {
    id: 'p6',
    order: 6,
    title: 'Protocols & Assertions',
    short: 'Protocols',
    weeks: 'Weeks 20–24',
    summary:
      'Real chips talk over protocols. Verify APB and AXI-Lite systematically, write protocol assertions, and learn the handshakes behind SPI, UART, I2C and AXI4.',
    topics: ['APB', 'AXI4-Lite', 'AXI4 channels & bursts', 'SPI / I2C / UART', 'Protocol SVA', 'CDC basics'],
    milestone: 'Full UVM verification project on an AXI-Lite slave with coverage report and protocol SVA.',
    color: '#14b8a6',
    icon: 'plug',
  },
  {
    id: 'p7',
    order: 7,
    title: 'Career & Interviews',
    short: 'Career',
    weeks: 'Ongoing',
    summary:
      'Turn skills into offers. Scripting, Git, resume and portfolio, the interview questions that actually get asked, and a plan to apply with confidence.',
    topics: ['Python & Makefile', 'Git portfolio', 'Resume & projects', 'Interview Q&A', 'Debugging stories', 'Applications'],
    milestone: 'Resume ready, 50 interview questions practised, and applications going out.',
    color: '#64748b',
    icon: 'briefcase',
  },
];

export const PHASE_MAP: Record<string, Phase> = Object.fromEntries(PHASES.map((p) => [p.id, p]));
