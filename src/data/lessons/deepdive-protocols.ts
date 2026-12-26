import type { Lesson } from '../../types';

export const LESSONS_DEEPDIVE_PROTOCOLS: Lesson[] = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'axi4-deep-dive',
    phaseId: 'p6',
    order: 21,
    title: 'AXI4 Deep Dive: Bursts, IDs & Ordering',
    subtitle: 'Read the AXI4 spec like a verification engineer: burst geometry, WSTRB, ordering rules and responses',
    minutes: 30,
    tags: ['AXI4', 'Protocols', 'Bursts', 'Verification'],
    blocks: [
      { type: 'h', text: 'What the intro lesson left out' },
      {
        type: 'p',
        text: 'You already know the five AXI4 channels and the VALID/READY handshake. Real AXI verification is about the rules around **bursts**: how many beats, how bytes advance, which byte lanes are valid, when WLAST and BVALID appear, and how IDs allow transactions to complete out of order. Those rules are where most protocol bugs hide — and where interviews go after the basics.',
      },
      { type: 'h', text: 'The channels at pin level' },
      {
        type: 'table',
        headers: ['Channel', 'Key payload signals', 'Handshake'],
        rows: [
          ['AW (write address)', '`AWID`, `AWADDR`, `AWLEN[7:0]`, `AWSIZE[2:0]`, `AWBURST[1:0]`, `AWLOCK`, `AWCACHE`, `AWPROT`, `AWQOS`, `AWREGION`', '`AWVALID` / `AWREADY`'],
          ['W (write data)', '`WDATA`, `WSTRB`, `WLAST`', '`WVALID` / `WREADY`'],
          ['B (write response)', '`BID`, `BRESP[1:0]`', '`BVALID` / `BREADY`'],
          ['AR (read address)', '`ARID`, `ARADDR`, `ARLEN[7:0]`, `ARSIZE[2:0]`, `ARBURST[1:0]`, `ARLOCK`, `ARCACHE`, `ARPROT`, `ARQOS`, `ARREGION`', '`ARVALID` / `ARREADY`'],
          ['R (read data)', '`RID`, `RDATA`, `RRESP[1:0]`, `RLAST`', '`RVALID` / `RREADY`'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Not every signal is always present',
        text: '`AxQOS`, `AxREGION` and `AxUSER` are optional sidebands. AXI4-Lite has no `AxLEN`/`AxBURST`/`AxID`/`AxLOCK` at all — only the simplified single-beat channels.',
      },
      { type: 'h', text: 'Burst geometry: LEN, SIZE and BURST' },
      {
        type: 'list',
        items: [
          '**AxLEN** is the number of beats **minus one**. `AxLEN = 8’d7` means 8 beats. In AXI4 it is 8 bits wide, so a burst is 1–256 beats (AXI3 allowed only 1–16).',
          '**AxSIZE** is log₂ of the bytes per beat: `SIZE=0` → 1 byte, `1` → 2 bytes, `2` → 4 bytes, `3` → 8 bytes. The beat size must not exceed the data bus width in bytes — on a 64-bit bus the largest legal `SIZE` is 3.',
          '**AxBURST** picks how the address changes from beat to beat: FIXED, INCR or WRAP.',
          '**Total bytes** moved by a burst = `(AxLEN + 1) × 2^AxSIZE`. A single burst must never cross a **4 KB boundary**.',
        ],
      },
      {
        type: 'table',
        headers: ['AxBURST', 'Name', 'Address per beat', 'Rules and typical use'],
        rows: [
          ['`2’b00`', 'FIXED', 'Same address every beat', 'Repeated access to one location, e.g. a FIFO data register. AxADDR stays constant.'],
          ['`2’b01`', 'INCR', 'Increments by `2^AxSIZE`', 'Normal memory bursts and streaming data.'],
          ['`2’b10`', 'WRAP', 'Increments, then wraps at the burst boundary', 'Cache-line fills. Length must be 2, 4, 8 or 16 beats; start address must be aligned to the beat size; burst must not cross the wrap boundary.'],
          ['`2’b11`', 'Reserved', '—', 'Illegal. A checker should flag it.'],
        ],
      },
      {
        type: 'code',
        lang: 'text',
        title: 'INCR example: 64-bit bus (8 bytes), AxADDR = 0x1000, AxLEN = 3, AxSIZE = 3',
        code: `Beat 0: address 0x1000  WSTRB = 8'b1111_1111
Beat 1: address 0x1008  WSTRB = 8'b1111_1111
Beat 2: address 0x1010  WSTRB = 8'b1111_1111
Beat 3: address 0x1018  WSTRB = 8'b1111_1111  WLAST = 1 (4 beats total)

Same burst with AxSIZE = 2 (4 bytes per beat, narrow transfer on a 64-bit bus):
Beat 0: address 0x1000  lanes 0-3 -> WSTRB = 8'b0000_1111
Beat 1: address 0x1004  lanes 4-7 -> WSTRB = 8'b1111_0000
Beat 2: address 0x1008  lanes 0-3 -> WSTRB = 8'b0000_1111
Beat 3: address 0x100C  lanes 4-7 -> WSTRB = 8'b1111_0000  WLAST = 1`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'The 4 KB boundary rule is a favourite interview and bug question',
        text: 'A single AXI burst may not cross an address boundary that is a multiple of 4 KB. `AxADDR[11:0] + (AxLEN + 1) << AxSIZE <= 4096` must hold. A master that needs more data splits the transfer into multiple bursts.',
      },
      {
        type: 'p',
        text: 'A **WRAP** burst starts at an address aligned to the transfer size and wraps inside an aligned block whose size is the burst length × the transfer size. Example: a 4-beat WRAP with 8-byte beats has a 32-byte (`0x20`) block. Starting at `0x1018`, the block is `0x1000–0x101F`, and the beats access `0x1018`, `0x1000`, `0x1008`, `0x1010` — wrapping back to the block start after the last address in the block.',
      },
      { type: 'h', text: 'WSTRB: byte lanes on write data' },
      {
        type: 'list',
        items: [
          '`WSTRB[n]` corresponds to `WDATA[8n+7 : 8n]`. A 64-bit bus has 8 strobes.',
          'Strobes mark which byte lanes carry valid write data. A strobe may only be high for lanes inside the bytes addressed by that beat.',
          'For a full-width beat every lane is strobed; for a narrow beat (`SIZE` smaller than the bus) only the addressed lanes are strobed, as in the example above.',
          'On reads there is no strobe; the slave returns the full beat (unaddressed lanes are don’t-care, and a checker should not compare them).',
          'A byte write inside a 4-byte transfer can use sparse strobes — a subset of the addressed lanes — so don’t assume WSTRB is always a contiguous run of ones.',
        ],
      },
      { type: 'h', text: 'WLAST, BVALID and write ordering' },
      {
        type: 'list',
        ordered: true,
        items: [
          'The master sends the write address on AW and the data beats on W. **W may arrive before, with, or after AW** — there is no required relative order between the AW and W channels.',
          '`WLAST` must be asserted only on the final beat of the burst, i.e. beat number `AWLEN + 1`.',
          'The slave may assert `BVALID` only after **both** the AW handshake has occurred and the last W beat (`WLAST`) has been accepted.',
          'The B response carries `BID` matching the `AWID` of the completed write.',
          'In AXI4, write data from different transactions **must not be interleaved**: one W burst is sent contiguously (AXI3 allowed interleaving using WID, which AXI4 removed).',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'BVALID too early is a real RTL bug',
        text: 'A slave that asserts BVALID before WLAST is accepted lets the master think the write is complete while data is still in flight. Assertions should check BVALID only after both AW and the final W beat have completed.',
      },
      { type: 'h', text: 'IDs, outstanding transactions and ordering' },
      {
        type: 'p',
        text: 'Every transaction carries an ID (`AWID`/`ARID`) sized by the `ID_W` parameter of the interface. IDs let a master have **many outstanding transactions in flight** and let a slave or interconnect return them in a different order.',
      },
      {
        type: 'table',
        headers: ['Rule', 'What it means for verification'],
        rows: [
          ['Same ID completes in order', 'Two reads with `ARID = 3` must return `R` data in the order the addresses were issued, and writes with the same `AWID` must return `B` in order.'],
          ['Different IDs may complete out of order', 'A read with ID 1 to a fast slave may return before an earlier read with ID 0 to a slow slave. The scoreboard must match responses by ID and address, not by arrival order.'],
          ['Read data may interleave across IDs', 'R beats belonging to different IDs can be interleaved on the R channel (never two bursts of the same ID interleaved). `RLAST` marks the last beat of each burst.'],
          ['Write responses can be out of order across IDs', '`BID` tells the master which write completed; outstanding writes with different IDs need not be tracked as a simple FIFO.'],
          ['IDs are not a data integrity check', 'An ID only tags a transaction. A scoreboard still has to predict the data and compare it.'],
          ['Slaves that do not support IDs', 'A slave with an ID width of 0 or no reordering logic must return responses in order; the interconnect usually handles ID width conversion.'],
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Why outstanding transactions matter for coverage',
        text: 'If your sequences only ever have one transaction in flight, you never test ID ordering, out-of-order completion, or R-channel interleaving. Cover the number of outstanding transactions per ID and per direction, and deliberately issue to slow and fast slaves.',
      },
      { type: 'h', text: 'Responses and error signalling' },
      {
        type: 'table',
        headers: ['BRESP / RRESP', 'Name', 'Meaning'],
        rows: [
          ['`2’b00`', 'OKAY', 'Normal access completed successfully'],
          ['`2’b01`', 'EXOKAY', 'Exclusive access completed (AXI4 with exclusive support only)'],
          ['`2’b10`', 'SLVERR', 'Slave error — e.g. access to an unsupported register, write to a read-only area, or a slave-detected fault'],
          ['`2’b11`', 'DECERR', 'Decode error — typically returned by an interconnect or default slave when no slave exists at the address'],
        ],
      },
      {
        type: 'list',
        items: [
          'A slave can return an error response without writing anything — the write is considered complete on the B handshake regardless of the response.',
          'For a read burst, each beat carries its own `RRESP`; a slave may return OKAY for early beats and SLVERR for a later one, though many slaves return the same response for the whole burst.',
          'AXI4-Lite has no exclusive access, so `EXOKAY` should not appear; a checker can flag unexpected EXOKAY.',
        ],
      },
      { type: 'h', text: 'Sideband signals in one line each' },
      {
        type: 'list',
        items: [
          '**AxLOCK**: in AXI4 it is effectively a 1-bit exclusive-access flag; `1` marks an exclusive access. Normal accesses use 0. AXI4-Lite has no exclusive access.',
          '**AxCACHE**: hints about cacheability, bufferability and allocation policy (e.g. `4’b0011` normal non-cacheable bufferable). It affects ordering/buffering rules but not the basic handshake.',
          '**AxPROT**: privilege, security and instruction/data attributes (`[0]` privileged, `[1]` non-secure, `[2]` instruction).',
          '**AxQOS** (optional): a 4-bit priority hint for the interconnect; it is not a guarantee of ordering.',
          '**AxREGION** (optional): selects between up to 16 address regions in an interconnect; slaves usually ignore it.',
        ],
      },
      { type: 'h', text: 'AXI3 vs AXI4 vs AXI4-Lite vs AXI5' },
      {
        type: 'table',
        headers: ['Variant', 'Burst length', 'IDs / outstanding', 'Notable additions or removals'],
        rows: [
          ['AXI3', '1–16 beats (`AxLEN[3:0]`)', 'WID present; write data interleaving allowed', 'Older AXI; still found in legacy interconnects'],
          ['AXI4', '1–256 beats (`AxLEN[7:0]`)', 'No WID; write data interleaving removed; read interleaving across IDs still allowed', 'Adds optional QoS/REGION/USER sidebands, exclusive access uses 1-bit AxLOCK'],
          ['AXI4-Lite', 'Single beat only', 'No IDs, no outstanding transactions', 'Simple register interface; 32- or 64-bit data; no bursts, no exclusive access, no cache/QoS sidebands'],
          ['AXI5', 'Same burst model as AXI4', 'Same ID model plus more features', 'Adds atomic transactions, cache maintenance, and other extensions — check the spec if an interview mentions it'],
        ],
      },
      { type: 'h', text: 'Common mistakes to catch in review' },
      {
        type: 'table',
        headers: ['Mistake', 'Symptom / how to catch it'],
        rows: [
          ['Master drops AWVALID before AWREADY', 'Handshake assertion `awvalid && !awready |=> awvalid` fails; slave sees a disappeared request'],
          ['Master changes AWADDR or AWLEN while stalled', '`$stable` assertion on payload fails; slave may decode a different burst than the master intended'],
          ['Slave asserts BVALID before WLAST', 'Protocol assertion fails; a master could reuse the buffer too early'],
          ['Burst crosses a 4 KB boundary', '4 KB assertion fails; interconnects typically split or error on the burst'],
          ['`WLAST` on the wrong beat', 'Beat-count check against `AWLEN` fails; slave waits for more data or returns a response early'],
          ['WRAP burst with `AxLEN = 5` (6 beats)', 'WRAP length assertion fails — only 2, 4, 8 or 16 are legal'],
          ['`WSTRB` high on lanes outside the addressed bytes', 'Byte-lane checker fails; adjacent registers get corrupted'],
          ['Scoreboard assumes responses return in issue order across IDs', 'False mismatches when the interconnect reorders different-ID transactions'],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'What to remember',
        text: '`AxLEN` = beats − 1; `AxSIZE` = log₂ bytes per beat; INCR/WRAP/FIXED geometry; no burst crosses 4 KB; WSTRB marks byte lanes; WLAST ends a W burst; B comes after AW + WLAST; same ID is in order, different IDs may reorder; responses are OKAY / EXOKAY / SLVERR / DECERR.',
      },
    ],
    quiz: [
      {
        id: 'q22-1',
        q: 'A read burst has `ARLEN = 8’d3` (AXI4) and `ARSIZE = 3’b011`. How many beats and how many bytes are transferred?',
        options: ['3 beats, 3 bytes total', '4 beats, 32 bytes total', '8 beats, 24 bytes total', '4 beats, 12 bytes total'],
        answer: 1,
        explain: 'Burst length = ARLEN + 1 = 4 beats. ARSIZE = 3 means 2³ = 8 bytes per beat. Total = 4 × 8 = 32 bytes.',
      },
      {
        id: 'q22-2',
        q: 'Which AXI4 burst type is the only one that allows the burst length to be 16 beats with a wrapping address sequence?',
        options: ['FIXED', 'INCR', 'WRAP', 'Reserved'],
        answer: 2,
        explain: 'WRAP bursts wrap within an aligned block and are restricted to 2, 4, 8 or 16 beats (AxLEN = 1, 3, 7 or 15). 16 is a legal WRAP length, and the others are not WRAP-specific.',
      },
      {
        id: 'q22-3',
        q: 'On a 64-bit AXI4 bus, a master issues an INCR burst with `AWSIZE = 2` starting at `0x1000`. Which `WSTRB` value is correct for the second beat?',
        options: ['`8’b0000_1111`', '`8’b1111_0000`', '`8’b1111_1111`', '`8’b0000_0011`'],
        answer: 1,
        explain: 'SIZE=2 means 4 bytes per beat. Beat 0 is at 0x1000 (lanes 0–3, WSTRB 0000_1111); beat 1 is at 0x1004 (lanes 4–7, WSTRB 1111_0000).',
      },
      {
        id: 'q22-4',
        q: 'Two reads are issued with `ARID = 0` (to a slow slave) then `ARID = 1` (to a fast slave). Which completion order is legal?',
        options: [
          'Only the ID 0 read may return first',
          'The ID 1 read may return before the ID 0 read, and its R beats may be interleaved with ID 0 beats',
          'The ID 1 read may return first, but R beats of different IDs may never be interleaved',
          'Neither read can complete until both addresses are accepted and returned in order',
        ],
        answer: 1,
        explain: 'Different IDs may complete out of order, and AXI4 permits R-channel interleaving between different IDs. Only transactions with the same ID are required to complete in order.',
      },
      {
        id: 'q22-5',
        q: 'A slave asserts `BVALID` for a write transaction. When is it legal to do so?',
        options: [
          'Immediately when AWVALID is asserted, before any W beat',
          'After the AW handshake and the WLAST beat have both occurred',
          'After the first W beat is accepted',
          'Only when the master asserts BREADY first',
        ],
        answer: 1,
        explain: 'The write response must wait for both the write address handshake and the final write data beat (WLAST). BREADY only controls when the B handshake completes, not when BVALID may rise.',
      },
      {
        id: 'q22-6',
        q: 'Which statement about AXI4 compared with AXI3 is correct?',
        options: [
          'AXI4 re-introduced WID and allows write data interleaving',
          'AXI4 reduced the maximum burst length to 16 beats',
          'AXI4 removed write data interleaving and allows up to 256 beats per burst',
          'AXI4-Lite supports bursts up to 16 beats',
        ],
        answer: 2,
        explain: 'AXI4 dropped WID/write interleaving and widened AxLEN to 8 bits (256 beats). AXI4-Lite only supports single-beat transfers.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'serial-protocols-deep-dive',
    phaseId: 'p6',
    order: 22,
    title: 'UART, SPI & I2C in Depth',
    subtitle: 'Frames, clock modes, ACKs and the error cases you must inject to verify serial blocks',
    minutes: 28,
    tags: ['UART', 'SPI', 'I2C', 'Protocols'],
    blocks: [
      { type: 'h', text: 'Why serial protocols still matter' },
      {
        type: 'p',
        text: 'APB and AXI move data inside a chip. UART, SPI and I2C connect chips to sensors, EEPROMs, PMICs, displays and debug consoles. Verification teams constantly test UART controllers, SPI masters/slaves and I2C peripherals — and interviewers use these protocols to check whether you understand clocks, sampling and error handling.',
      },
      { type: 'h', text: 'UART — asynchronous, just two wires' },
      {
        type: 'p',
        text: 'A UART has no shared clock. The transmitter and receiver agree on a **baud rate** (bits per second) and each side generates its own bit timing. The line idles high; a frame starts with a falling edge and ends with a high stop bit.',
      },
      {
        type: 'code',
        lang: 'text',
        title: 'UART frame: 8 data bits, no parity, 1 stop bit (8N1), LSB first',
        code: `idle  start   d0    d1    d2    d3    d4    d5    d6    d7   stop  idle
 1      0    [b0]  [b1]  [b2]  [b3]  [b4]  [b5]  [b6]  [b7]   1     1
        ^
        falling edge detected; receiver waits 1.5 bit times to sample d0,
        then samples every 1.0 bit time (more generally mid-bit of each cell)

    1 start bit + 5..8 data bits (LSB first) + optional parity + 1..2 stop bits`,
      },
      {
        type: 'list',
        items: [
          '**Baud generator:** with 16× oversampling, `divisor = f_clk / (16 × baud)`. Example: 50 MHz clock, 115200 baud → 50e6 / (16 × 115200) = 27.13 → divisor 27 gives 115,741 baud, an error of +0.47%.',
          '**Parity:** even or odd — the parity bit makes the total number of 1s in data + parity even (or odd). It detects single-bit errors only.',
          '**Errors the receiver reports:** *framing error* (stop bit sampled low), *parity error* (wrong parity), *overrun* (a new byte completed before the CPU read the previous one).',
          '**Break:** the line held low for longer than a full frame; receivers often flag it as a framing error or a special condition.',
          '**Tolerance:** because there is no shared clock, the accumulated baud error over 10 bits must stay well under half a bit time. Keeping each side within about ±2% is a safe rule of thumb.',
        ],
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Sampling point is where UART bugs show up',
        text: 'A receiver that samples a data bit at the bit boundary instead of mid-bit works in a loopback test at the same clock and fails with a slightly mismatched baud rate. Verify with the receiver baud deliberately offset by ±2–3% and check that reception still succeeds.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'A minimal UART transmitter RTL (for your testbench target)',
        code: `module uart_tx #(
    parameter int CLKS_PER_BIT = 27   // f_clk / (16 * baud) is enough for 1x clocking; here 1 tick per bit
) (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       start,          // pulse to send a byte
    input  logic [7:0] data,
    output logic       tx,
    output logic       busy
);
    typedef enum logic [1:0] {IDLE, START, DATA, STOP} state_t;
    state_t state;
    logic [7:0] shreg;
    logic [3:0] bit_idx;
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
        type: 'p',
        text: 'A real UART usually uses a 16× oversampling tick so the receiver can detect the start edge and sample each bit at its centre. In verification, model the BFM with a bit-time task (`repeat (CLKS_PER_BIT) @(posedge clk);`) and check the waveform against the frame above.',
      },
      {
        type: 'list',
        items: [
          '**UART verification checklist:** all 4 data lengths (5/6/7/8 if supported), parity none/even/odd, 1 and 2 stop bits, back-to-back bytes, idle gaps, baud offset ±2–3%, parity error injection, framing error (stop bit forced low), overrun, break, resets mid-frame, loopback and FIFO flow control if present.',
        ],
      },
      { type: 'h', text: 'SPI — synchronous, four wires, no addressing' },
      {
        type: 'p',
        text: 'SPI is a synchronous master/slave bus: `SCLK`, `MOSI` (master out, slave in), `MISO` (master in, slave out) and an active-low chip select `CS#` per slave. The master generates the clock and selects one slave by pulling its `CS#` low; data is exchanged **full-duplex** (one bit out on MOSI and one bit in on MISO per clock).',
      },
      {
        type: 'table',
        headers: ['SPI mode', 'CPOL', 'CPHA', 'SCLK idle', 'Sample edge', 'Shift/change edge'],
        rows: [
          ['0', '0', '0', 'Low', 'Rising (leading)', 'Falling (trailing)'],
          ['1', '0', '1', 'Low', 'Falling (trailing)', 'Rising (leading)'],
          ['2', '1', '0', 'High', 'Falling (leading)', 'Rising (trailing)'],
          ['3', '1', '1', 'High', 'Rising (trailing)', 'Falling (leading)'],
        ],
      },
      {
        type: 'list',
        items: [
          '**CPOL** sets the idle level of SCLK. **CPHA** selects which edge samples: 0 → first (leading) edge, 1 → second (trailing) edge.',
          'With **CPHA = 0**, the first data bit must already be valid before the first clock edge; it is often set up when CS# goes low.',
          'With **CPHA = 1**, data changes on the leading edge and is sampled on the trailing edge.',
          'Typical word size is 8 bits, MSB first, but controllers support 4–32 bits and LSB-first options — both ends must match.',
          'There is no address field, no ACK and no standard error reporting: the master chooses the slave with CS#, and the protocol relies on both sides agreeing on mode, word size and bit order.',
          'Some devices use a continuous CS# across several words (a frame), and some daisy-chain slaves with MISO of one feeding MOSI of the next.',
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'The number-one SPI verification bug: mode mismatch',
        text: 'A master in mode 0 talking to a slave in mode 3 looks fine on a logic analyser until you notice every byte is shifted by one bit. Cover all four modes and check the first bit after CS# assertion, especially for CPHA = 0.',
      },
      { type: 'h', text: 'I2C — two wires, addressed, acknowledged' },
      {
        type: 'p',
        text: 'I2C uses two open-drain lines, `SDA` and `SCL`, each pulled high by a resistor. Devices can only drive a line low or release it, so the bus behaves like a wired-AND: if any device drives low, the line is low. That is what makes addressing, ACK and multi-master arbitration possible on just two pins.',
      },
      {
        type: 'code',
        lang: 'text',
        title: 'I2C write of one byte to 7-bit address 0x50 (address byte 0xA0), then STOP',
        code: `SDA  ‾‾\\__A6 A5 A4 A3 A2 A1 A0 W__ACK__D7 D6 D5 D4 D3 D2 D1 D0__ACK__/‾‾
SCL  ‾‾‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾|_|‾‾
       START  <------ address byte: 0x50<<1 | 0 = 0xA0 ------> ACK <---- data byte ----> ACK  STOP

START: SDA falls while SCL is high
STOP:  SDA rises while SCL is high
Data:  SDA may change only while SCL is low; it must be stable while SCL is high
ACK:   receiver pulls SDA low during the 9th clock; NACK = SDA stays high
Read:  repeated START, then address byte with R/W = 1, then master ACKs all bytes except the last (NACK)`,
      },
      {
        type: 'list',
        items: [
          '**Addressing:** the first byte after START is `{A6..A0, R/W}`. 7-bit addresses 0x08–0x77 are available for general use; 10-bit addressing uses a `11110XX` prefix plus a second address byte.',
          '**ACK/NACK:** after every byte, the receiver must acknowledge by pulling SDA low during the 9th clock. A NACK during addressing means no device at that address; a NACK after data tells the master to stop (or that a slave is full).',
          '**Repeated START:** the master issues START again without a STOP in between — used for combined write-then-read register accesses so no other master can grab the bus.',
          '**Clock stretching:** a slave that needs time holds SCL low after a byte, pausing the master. A master must support it unless it is specifically a non-stretching design.',
          '**Arbitration:** in a multi-master system, a master that drives SDA high (released) but sees SDA low loses arbitration and must back off without disturbing the winning transaction. This is why every bit on SDA must be checked against what was actually driven.',
          '**Speeds:** Standard-mode 100 kbit/s, Fast-mode 400 kbit/s, Fast-mode Plus 1 Mbit/s, High-speed 3.4 Mbit/s.',
        ],
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'Bit-banged I2C master tasks (open-drain model)',
        code: `// SDA/SCL are tri1 nets with pull-ups; drive 0 or release (1'bz)
task automatic i2c_start();
    sda_oe <= 1'b0; scl_oe <= 1'b0; #T;   // release both, bus high
    sda_oe <= 1'b1; #T;                   // SDA low while SCL high -> START
    scl_oe <= 1'b1; #T;                   // now pull SCL low to begin shifting
endtask

task automatic i2c_stop();
    sda_oe <= 1'b1; #T;                   // SDA low
    scl_oe <= 1'b0; #T;                   // release SCL (high) while SDA low
    sda_oe <= 1'b0; #T;                   // release SDA (rises while SCL high) -> STOP
endtask

task automatic i2c_write_byte(input logic [7:0] b, output logic ack);
    for (int i = 7; i >= 0; i--) begin
        sda_oe <= ~b[i]; #T;              // drive 0 for bit 0, release for bit 1
        scl_oe <= 1'b0; #T;               // SCL high: slave samples
        scl_oe <= 1'b1; #T;               // SCL low: change data next
    end
    sda_oe <= 1'b0; #T;                   // release SDA for ACK bit
    scl_oe <= 1'b0; #T;                   // SCL high
    ack = (sda === 1'b0);                 // slave pulls low to ACK
    scl_oe <= 1'b1; #T;
endtask`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'I2C monitors must understand START and STOP',
        text: 'SDA toggling while SCL is high is not data — it is a START or STOP condition. A monitor that samples data only on SCL rising edges will misread repeated starts and stops if it does not detect these special conditions explicitly.',
      },
      { type: 'h', text: 'UART vs SPI vs I2C at a glance' },
      {
        type: 'table',
        headers: ['', 'UART', 'SPI', 'I2C'],
        rows: [
          ['Wires', 'TX, RX (2)', 'SCLK, MOSI, MISO, CS# (4 + one CS per slave)', 'SDA, SCL (2, open-drain)'],
          ['Clock', 'Asynchronous — baud rate must match', 'Synchronous — master clock; CPOL/CPHA mode', 'Synchronous — master clock; slave may stretch'],
          ['Duplex', 'Full-duplex (separate TX/RX)', 'Full-duplex', 'Half-duplex (one data line)'],
          ['Addressing', 'None — point to point', 'Chip-select pins', '7- or 10-bit address in the first byte'],
          ['Acknowledgement', 'None (parity/framing checks only)', 'None', 'ACK/NACK after every byte'],
          ['Typical use', 'Debug console, GPS, Bluetooth modules', 'Flash, displays, ADCs, sensors', 'EEPROM, PMIC, sensors, codec control'],
        ],
      },
      { type: 'h', text: 'How to verify a serial block' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Model the **far end** as a BFM: a UART receiver/transmitter, an SPI slave (or master), an I2C slave with a small register file.',
          'Reconstruct **frames** in a monitor and publish transactions to a scoreboard — do not check pins ad hoc in each test.',
          'Write protocol assertions: correct start/stop framing, data stable during the sampling window, CS# active across the whole SPI word, I2C data stable while SCL is high outside START/STOP, no SDA change while SCL is high except START/STOP.',
          'Cover every configuration: baud divisors, parity modes, data widths, SPI modes, I2C read/write, repeated START, clock stretching, NACK cases.',
          'Inject errors: bad parity, missing stop bit, wrong SPI mode, NACK on address, NACK after data, clock stretched for a long time, two masters losing arbitration (I2C), baud mismatch.',
          'Add stress: back-to-back frames with minimum gap, random idle gaps, FIFO full/empty flow control, reset in the middle of a frame and recover cleanly.',
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'Interview-ready summary',
        text: 'UART: async, start/data/parity/stop, baud tolerance, framing/parity/overrun errors. SPI: CPOL/CPHA modes, sample/shift edges, CS framing, full-duplex, no ACK. I2C: open-drain SDA/SCL, START/STOP, 7-bit address + R/W, ACK on the 9th clock, repeated START, clock stretching, arbitration.',
      },
    ],
    quiz: [
      {
        id: 'q23-1',
        q: 'A UART uses 8 data bits, even parity and 1 stop bit. How many bits long is one frame (including start and parity)?',
        options: ['8', '10', '11', '12'],
        answer: 2,
        explain: '1 start + 8 data + 1 parity + 1 stop = 11 bits.',
      },
      {
        id: 'q23-2',
        q: 'In SPI mode 3 (CPOL = 1, CPHA = 1), when does the master sample MISO?',
        options: [
          'On the rising edge, which is the leading edge',
          'On the falling edge, which is the leading edge',
          'On the rising edge, which is the trailing edge',
          'On the falling edge, which is the trailing edge',
        ],
        answer: 2,
        explain: 'CPOL=1 makes the idle level high, so the leading edge is falling and the trailing edge is rising. CPHA=1 samples on the trailing (second) edge — the rising edge — and shifts on the leading (falling) edge.',
      },
      {
        id: 'q23-3',
        q: 'On an I2C bus, how does the receiver acknowledge a byte?',
        options: [
          'It sends an ACK pulse on SCL',
          'It holds SDA low during the 9th clock pulse',
          'It releases SDA during the 9th clock pulse',
          'It pulls SCL low for a clock-stretch cycle',
        ],
        answer: 1,
        explain: 'ACK is SDA pulled low by the receiver during the 9th SCL clock. Leaving SDA high (released) during the 9th clock is a NACK.',
      },
      {
        id: 'q23-4',
        q: 'A master wants to read a register from an I2C sensor without releasing the bus between the register write and the read. What should it use?',
        options: ['A STOP followed by a new START', 'A repeated START', 'A NACK after the register address', 'Clock stretching'],
        answer: 1,
        explain: 'A repeated START (START condition without a prior STOP) switches direction from write to read while keeping bus ownership, which is the standard register-read sequence.',
      },
      {
        id: 'q23-5',
        q: 'Which UART error is reported when a new byte is received before the previous byte has been read by the CPU?',
        options: ['Framing error', 'Parity error', 'Overrun error', 'Break condition'],
        answer: 2,
        explain: 'An overrun occurs when the receive holding register still holds unread data and another frame finishes. Framing is a bad stop bit; parity is a parity mismatch.',
      },
      {
        id: 'q23-6',
        q: 'Why is a UART more sensitive to clock accuracy than SPI?',
        options: [
          'UART uses more wires',
          'UART has no shared clock, so the receiver relies on its own baud timing and samples mid-bit; accumulated error must stay well under half a bit',
          'UART sends data MSB first',
          'UART has no start bit',
        ],
        answer: 1,
        explain: 'SPI shares SCLK, so there is no baud-rate mismatch. A UART receiver only knows the agreed baud rate; over a 10+ bit frame the TX/RX timing difference accumulates and can move the sample point past the bit boundary.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'protocol-sva-coverage-cookbook',
    phaseId: 'p6',
    order: 23,
    title: 'Protocol SVA & Coverage Cookbook',
    subtitle: 'Copy-ready assertions and covergroups for APB, AXI4 and serial interfaces — and how to know they actually fired',
    minutes: 28,
    tags: ['SVA', 'Coverage', 'AXI4', 'APB'],
    blocks: [
      { type: 'h', text: 'How to use this cookbook' },
      {
        type: 'p',
        text: 'Every protocol checker follows the same recipe: for each channel, check **control validity**, **stability while stalled**, **handshake rules**, **payload rules** (burst geometry, WSTRB, WLAST) and **response rules**. Then add cover properties for every assertion’s antecedent so you know the checker was exercised. Bind the checkers to the DUT interface and keep them independent of the UVM environment.',
      },
      { type: 'h', text: 'Recipe 1 — The reusable VALID/READY checker' },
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

    // Control signals must never be X/Z after reset
    a_ctrl_known: assert property (@(posedge clk) disable iff (!rst_n)
        !$isunknown(valid) && !$isunknown(ready))
        else \`uvm_error("RV_SVA", $sformatf("%s: valid/ready is X/Z", NAME))

    // Once asserted, VALID must stay high until the handshake completes
    a_valid_held: assert property (@(posedge clk) disable iff (!rst_n)
        valid && !ready |=> valid)
        else \`uvm_error("RV_SVA", $sformatf("%s: VALID dropped before READY", NAME))

    // Payload must stay stable while stalled and be known when VALID
    a_payload_stable: assert property (@(posedge clk) disable iff (!rst_n)
        valid && !ready |=> $stable(payload))
        else \`uvm_error("RV_SVA", $sformatf("%s: payload changed while stalled", NAME))

    a_payload_known: assert property (@(posedge clk) disable iff (!rst_n)
        valid |-> !$isunknown(payload))
        else \`uvm_error("RV_SVA", $sformatf("%s: payload has X/Z while VALID", NAME))

    // Covers: prove the rules were actually exercised
    c_handshake: cover property (@(posedge clk) disable iff (!rst_n)
        valid && ready);
    c_stalled: cover property (@(posedge clk) disable iff (!rst_n)
        valid && !ready);
    c_stalled_then_accepted: cover property (@(posedge clk) disable iff (!rst_n)
        (valid && !ready) ##[1:4] (valid && ready));
endmodule`,
      },
      {
        type: 'p',
        text: 'For AXI, bind one instance per channel. For example, for the write address channel: `bind my_axi_slave ready_valid_checker #(.W(32+8+3+2+4), .NAME("aw")) u_aw_sva (.clk(aclk), .rst_n(aresetn), .valid(awvalid), .ready(awready), .payload({awaddr, awlen, awsize, awburst, awid}));` (and similar instances for W, B, AR and R). For APB, `PSEL && PENABLE` can act as valid with `PREADY` as ready over the address/control payload.',
      },
      { type: 'h', text: 'Recipe 2 — AXI4 AW/AR burst properties' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axi_burst_sva.sv — burst geometry checks on the address channels',
        code: `module axi_burst_sva #(
    parameter int AW = 32
) (
    input logic          aclk,
    input logic          aresetn,
    input logic          awvalid,
    input logic [AW-1:0] awaddr,
    input logic [7:0]    awlen,
    input logic [2:0]    awsize,
    input logic [1:0]    awburst,
    input logic          arvalid,
    input logic [AW-1:0] araddr,
    input logic [7:0]    arlen,
    input logic [2:0]    arsize,
    input logic [1:0]    arburst
);
    import uvm_pkg::*;
    \`include "uvm_macros.svh"

    // Helper expressions: total bytes = (len + 1) << size
    function automatic logic [31:0] burst_bytes(input logic [7:0] len, input logic [2:0] size);
        return (32'(len) + 1) << size;
    endfunction

    // No burst may cross a 4 KB boundary:
    // (addr offset inside the 4 KB page) + total burst bytes <= 4096
    a_aw_4kb: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid |-> ({20'b0, awaddr[11:0]} + burst_bytes(awlen, awsize)) <= 32'd4096)
        else \`uvm_error("AXI_SVA", $sformatf("AW burst crosses 4KB: addr=0x%0h len=%0d size=%0d", awaddr, awlen, awsize))
    a_ar_4kb: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid |-> ({20'b0, araddr[11:0]} + burst_bytes(arlen, arsize)) <= 32'd4096)
        else \`uvm_error("AXI_SVA", $sformatf("AR burst crosses 4KB: addr=0x%0h len=%0d size=%0d", araddr, arlen, arsize))

    // Reserved burst encoding 2'b11 is illegal
    a_aw_burst_reserved: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid |-> awburst != 2'b11)
        else \`uvm_error("AXI_SVA", "AW burst type is reserved (2'b11)")
    a_ar_burst_reserved: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid |-> arburst != 2'b11)
        else \`uvm_error("AXI_SVA", "AR burst type is reserved (2'b11)")

    // WRAP bursts: length must be 2, 4, 8 or 16 beats and the start address must be beat-size aligned
    a_aw_wrap_len: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid && awburst == 2'b10 |-> awlen inside {8'd1, 8'd3, 8'd7, 8'd15})
        else \`uvm_error("AXI_SVA", $sformatf("AW WRAP burst has illegal length %0d beats", awlen + 1))
    a_aw_wrap_align: assert property (@(posedge aclk) disable iff (!aresetn)
        awvalid && awburst == 2'b10 |-> (awaddr & ((32'd1 << awsize) - 1)) == 0)
        else \`uvm_error("AXI_SVA", "AW WRAP burst start address is not size-aligned")

    a_ar_wrap_len: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid && arburst == 2'b10 |-> arlen inside {8'd1, 8'd3, 8'd7, 8'd15})
        else \`uvm_error("AXI_SVA", $sformatf("AR WRAP burst has illegal length %0d beats", arlen + 1))
    a_ar_wrap_align: assert property (@(posedge aclk) disable iff (!aresetn)
        arvalid && arburst == 2'b10 |-> (araddr & ((32'd1 << arsize) - 1)) == 0)
        else \`uvm_error("AXI_SVA", "AR WRAP burst start address is not size-aligned")

    // Covers so we know INCR/WRAP/FIXED and long bursts were really generated
    c_aw_incr:  cover property (@(posedge aclk) disable iff (!aresetn) awvalid && awburst == 2'b01);
    c_aw_wrap:  cover property (@(posedge aclk) disable iff (!aresetn) awvalid && awburst == 2'b10);
    c_aw_fixed: cover property (@(posedge aclk) disable iff (!aresetn) awvalid && awburst == 2'b00);
    c_aw_256:   cover property (@(posedge aclk) disable iff (!aresetn) awvalid && awlen == 8'hFF);
endmodule`,
      },
      {
        type: 'callout',
        variant: 'warn',
        title: 'Check your clocking and reset',
        text: 'Properties above use `@(posedge aclk)` with `disable iff (!aresetn)` and depend on the signal values being sampled in the preponed region. If reset is synchronous in your design, the first cycle after reset release may still need a guard. Always test a checker by injecting a deliberate violation.',
      },
      { type: 'h', text: 'Recipe 3 — Stateful WLAST checking' },
      {
        type: 'p',
        text: 'Some rules span an entire burst and cannot be written as a simple one-cycle property. WLAST must be high on exactly the last beat of the burst whose length was given by AWLEN. The compact checker below assumes the common case where the AW handshake completes before the W beats start; in AXI4 a master is also allowed to send W data before AW, so a production checker should buffer `AWLEN` values in a queue and pair each W burst with its address.',
      },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axi_wlast_sva.sv — teaching version (AW handshake before W beats)',
        code: `module axi_wlast_sva (
    input logic       aclk,
    input logic       aresetn,
    input logic       awvalid,
    input logic       awready,
    input logic [7:0] awlen,
    input logic       wvalid,
    input logic       wready,
    input logic       wlast
);
    import uvm_pkg::*;
    \`include "uvm_macros.svh"

    int unsigned beats_left;
    logic        active;

    always_ff @(posedge aclk or negedge aresetn) begin
        if (!aresetn) begin
            active     <= 1'b0;
            beats_left <= 0;
        end else if (awvalid && awready) begin
            active     <= 1'b1;
            beats_left <= int'(awlen) + 1;
        end else if (wvalid && wready && active) begin
            if (beats_left == 1) active <= 1'b0;
            beats_left <= beats_left - 1;
        end
    end

    // WLAST must be high on the final beat and low on all earlier beats
    a_wlast_exact: assert property (@(posedge aclk) disable iff (!aresetn)
        active && wvalid && wready |-> (wlast == (beats_left == 1)))
        else \`uvm_error("AXI_SVA", $sformatf("WLAST=%b but %0d beat(s) left in burst", wlast, beats_left))

    // WLAST must be known whenever the active burst presents data
    a_wlast_known: assert property (@(posedge aclk) disable iff (!aresetn)
        active && wvalid |-> !$isunknown(wlast))
        else \`uvm_error("AXI_SVA", "WLAST is X/Z during active write burst")

    c_wlast: cover property (@(posedge aclk) disable iff (!aresetn) active && wvalid && wready && wlast);
endmodule`,
      },
      {
        type: 'p',
        text: 'Once the last beat is accepted, a slave is allowed to raise BVALID. A companion checker can track that BVALID is never seen while a write burst is still in progress (AW accepted, WLAST not yet accepted) and that the number of B responses per BID matches the number of completed writes.',
      },
      { type: 'h', text: 'Recipe 4 — WSTRB and B/R response checks' },
      {
        type: 'list',
        items: [
          '**WSTRB lanes:** for each beat, compute the address of that beat and the set of byte lanes it addresses; assert that `WSTRB` has no bits set outside those lanes. Full-width beats should have all lanes set unless the test is deliberately doing sparse writes.',
          '**B response:** assert that `BVALID` is asserted only after AW + WLAST, that `BID` matches the ID of a completed write, and that `BRESP` is never X/Z. Treat `SLVERR`/`DECERR` as valid responses unless the spec forbids them.',
          '**R channel:** each R beat must carry a valid `RID` for an outstanding read; `RLAST` must coincide with the final beat of that read’s burst; `RRESP` must be known. For AXI4-Lite, `RLAST` and `BVALID` behaviour is simpler because every transfer is one beat.',
          '**AXI4-Lite extras:** assert `AxLEN == 0` (if the signals exist on a wrapper), no EXOKAY responses, and restrict WSTRB lanes to the bytes actually addressed by the 32- or 64-bit register access.',
        ],
      },
      { type: 'h', text: 'Recipe 5 — Coverage that mirrors the spec' },
      {
        type: 'code',
        lang: 'systemverilog',
        title: 'axi_coverage.sv — a covergroup for AXI transactions (sampled by the monitor)',
        code: `class axi_coverage extends uvm_subscriber #(axi_item);
    \`uvm_component_utils(axi_coverage)

    covergroup cg_axi with function sample(axi_item t);
        option.per_instance = 1;
        option.goal = 100;

        cp_dir: coverpoint t.is_write { bins rd = {0}; bins wr = {1}; }

        cp_burst: coverpoint t.burst {
            bins fixed = {2'b00};
            bins incr  = {2'b01};
            bins wrap  = {2'b10};
            illegal_bins reserved = {2'b11};
        }

        cp_len: coverpoint t.len {
            bins one       = {0};
            bins short_b   = {[1:3]};     // 2-4 beats
            bins medium    = {[4:15]};    // 5-16 beats
            bins long_b    = {[16:254]};
            bins max_256   = {255};
        }

        cp_size: coverpoint t.size {
            bins b1 = {0};
            bins b2 = {1};
            bins b4 = {2};
            bins b8 = {3};
            bins wide = {[4:7]};
        }

        cp_resp: coverpoint t.resp {
            bins okay   = {2'b00};
            bins exokay = {2'b01};
            bins slverr = {2'b10};
            bins decerr = {2'b11};
        }

        // WRAP bursts are only legal with 2, 4, 8 or 16 beats (AxLEN = 1, 3, 7, 15).
        // The iff guard samples this coverpoint only for WRAP transactions.
        cp_wrap_len: coverpoint t.len iff (t.burst == 2'b10) {
            bins w2  = {8'd1};
            bins w4  = {8'd3};
            bins w8  = {8'd7};
            bins w16 = {8'd15};
        }

        cp_boundary: coverpoint t.addr[11:0] {
            bins at_zero      = {12'h000};
            bins near_4kb_end = {[12'hF00:12'hFFF]};
            bins elsewhere    = default;
        }

        cp_outstanding: coverpoint t.outstanding {
            bins one  = {1};
            bins few  = {[2:3]};
            bins many = {[4:8]};
        }

        cp_stall_cycles: coverpoint t.stall_cycles {
            bins none  = {0};
            bins one   = {1};
            bins some  = {[2:7]};
            bins many  = {[8:$]};
        }

        x_dir_burst: cross cp_dir, cp_burst;
        x_dir_size: cross cp_dir, cp_size;
        x_dir_resp: cross cp_dir, cp_resp;
    endgroup

    function new(string name, uvm_component parent);
        super.new(name, parent);
        cg_axi = new();
    endfunction

    function void write(axi_item t);
        cg_axi.sample(t);
    endfunction
endclass`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Do not force a cross to be 100% if some bins are impossible',
        text: 'Use `ignore_bins` with a comment for combinations the spec forbids (for example WRAP with 6 beats), and `illegal_bins` for values that must never be generated (reserved burst type, misaligned WRAP start). Reviewers should be able to read the covergroup and see the spec.',
      },
      { type: 'h', text: 'Recipe 6 — Handle-level coverage and cross coverage' },
      {
        type: 'table',
        headers: ['What to cover', 'Why it matters'],
        rows: [
          ['Each channel stalled 0, 1, 2–7, 8+ cycles', 'A slave that never applies backpressure misses most handshake bugs; a master that never sees READY low is not tested for VALID stability'],
          ['Back-to-back transfers (no idle gap)', 'Tests throughput paths and any logic that assumes a dead cycle between transfers'],
          ['Outstanding transactions per ID (1, 2–3, 4–8)', 'Exercises the reorder buffer and ID tracking in the slave/interconnect'],
          ['Same-ID repeated reads and writes', 'Verifies in-order completion for one ID'],
          ['Different-ID operations to different slaves', 'Triggers out-of-order completion and R interleaving in a realistic interconnect'],
          ['Reset asserted in the middle of a burst', 'Checks abort/recovery behaviour and that outputs return to legal idle values'],
          ['Error responses (SLVERR, DECERR) per direction', 'Verifies the master handles errors without hanging and the slave drives legal responses'],
          ['W-before-AW and AW-before-W orderings', 'Both are legal in AXI4; a slave that assumes a fixed order will deadlock on the other'],
          ['Every burst type × size × aligned/unaligned start', 'Catches address-generation bugs in both master and slave'],
        ],
      },
      { type: 'h', text: 'Recipe 7 — Serial protocol checks' },
      {
        type: 'table',
        headers: ['Protocol', 'Assertions to write', 'Covers to add'],
        rows: [
          ['APB', 'Setup is followed by access next cycle; PENABLE requires PSEL; address/control/write data stable while PSEL && PENABLE && !PREADY; no completion in reset', 'Reads and writes with 0/1/2+ wait states; PSLVERR response; back-to-back transfers; every address region'],
          ['UART', 'Start bit low, stop bit high, data bits stable for a bit time, TX idles high, no new frame before the previous frame completes; receiver error flags only with matching error injection', 'All data widths, parity modes, stop lengths, baud offset, parity/framing/overrun errors, back-to-back bytes, break, reset mid-frame'],
          ['SPI', 'CS# stays low for the whole word; SCLK idles at CPOL; data changes only on the shift edge and is stable on the sample edge; no SCLK activity while CS# is high', 'All four modes, word sizes, MSB/LSB first, continuous CS across words, CS# deasserted early/mid-word (error case), back-to-back frames'],
          ['I2C', 'SDA stable while SCL high except START/STOP; START and STOP timing; 9th clock ACK/NACK; every byte is 8 bits plus ACK; bus released after STOP', 'Read/write, repeated START, clock stretching, NACK on address, NACK after data, 10-bit addresses if supported, multi-master arbitration loss, reset mid-transfer'],
        ],
      },
      {
        type: 'callout',
        variant: 'key',
        title: 'The sign-off question',
        text: 'For every assertion, find its cover. If the cover never fired, the assertion proved nothing. For every covergroup, find the plan item and the test that hits it. For every hole, write one sentence: unreachable (with a waiver reason) or missing stimulus (with the test you will add).',
      },
    ],
    quiz: [
      {
        id: 'q24-1',
        q: 'Which SVA property checks that a master does not withdraw AWVALID while waiting for AWREADY?',
        options: [
          '`awvalid && !awready |-> awvalid`',
          '`awvalid && !awready |=> awvalid`',
          '`awvalid |-> !awready`',
          '`awready |=> awvalid`',
        ],
        answer: 1,
        explain: 'The antecedent is a stalled cycle. `|=>` checks the next sampled cycle, requiring AWVALID to still be high. `|->` would only look at the same cycle and be trivially true.',
      },
      {
        id: 'q24-2',
        q: 'An AXI4 AW burst has `AWADDR = 0x0FF8`, `AWLEN = 1` (2 beats) and `AWSIZE = 3` (8 bytes). Which rule does it violate?',
        options: [
          'The burst is longer than 16 beats',
          'It crosses a 4 KB boundary (0xFF8 + 16 bytes > 0x1000)',
          'The address is not aligned to 8 bytes',
          'Nothing — it is legal',
        ],
        answer: 1,
        explain: '0x0FF8 + 2 × 8 = 0x1008, which crosses the 4 KB boundary at 0x1000. A master must split such a transfer into two bursts.',
      },
      {
        id: 'q24-3',
        q: 'In the covergroup above, why does `cp_wrap_len` use `iff (t.burst == 2\'b10)` and list only lengths 1, 3, 7 and 15?',
        options: [
          'WRAP bursts never occur in AXI4',
          'WRAP bursts are only legal with 2, 4, 8 or 16 beats (AxLEN = 1, 3, 7, 15), so only those WRAP lengths should count toward coverage',
          'WRAP bursts are always single-beat',
          'WRAP bursts cannot be randomized',
        ],
        answer: 1,
        explain: 'The iff guard samples the coverpoint only for WRAP transactions, and the four bins match the only legal WRAP burst lengths. Illegal lengths are rejected by the SVA rather than being counted as coverage.',
      },
      {
        id: 'q24-4',
        q: 'Why add `cover property (valid && !ready)` next to the stability assertion?',
        options: [
          'To count how many cycles were simulated',
          'To prove that the stalled-handshake scenario actually occurred, so the assertion was not vacuously true',
          'To make the assertion fail faster',
          'To replace the assertion',
        ],
        answer: 1,
        explain: 'Implications pass whenever their antecedent is false. If no cover fires for a stalled handshake, the stability rule was never exercised — a coverage hole, not proof of correctness.',
      },
      {
        id: 'q24-5',
        q: 'What is the difference between a WRAP burst start-address alignment check and a WRAP length check?',
        options: [
          'They are the same check',
          'One checks that `AWADDR` is aligned to the beat size and the other that `AWLEN` is 1, 3, 7 or 15 (2, 4, 8, 16 beats)',
          'One checks the 4 KB boundary and the other checks WSTRB',
          'Start alignment only applies to FIXED bursts',
        ],
        answer: 1,
        explain: 'Burst length and start-address alignment are separate spec rules. Both must hold for WRAP bursts, and the burst must also fit within its wrap boundary and not cross 4 KB.',
      },
      {
        id: 'q24-6',
        q: 'A stateful checker that tracks WLAST against AWLEN assumes AW is accepted before W data. Why should you note that assumption?',
        options: [
          'Because AXI4 allows W beats to arrive before the AW handshake, so a production checker needs a queue or a second counter to pair bursts correctly',
          'Because AWLEN is always zero',
          'Because WLAST is not used in AXI4',
          'Because the checker would not compile otherwise',
        ],
        answer: 0,
        explain: 'AXI4 permits W data before, with, or after its AW address. A robust checker buffers AWLEN values (or counts early W beats) so each W burst is matched with its correct address, regardless of ordering.',
      },
    ],
  },
];
