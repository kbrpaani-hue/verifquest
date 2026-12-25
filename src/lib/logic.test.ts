import { describe, expect, it } from 'vitest';
import {
  addDaysKey,
  convertBase,
  currentStreak,
  daysBetween,
  daysUntilStart,
  evaluateGate,
  formatMinutes,
  groupBits,
  longestStreak,
  minutesOnDate,
  padBinary,
  programDay,
  shuffle,
} from './logic';

describe('evaluateGate', () => {
  const table: Record<string, [number, number, number][]> = {
    // [a, b, expected] for each row of the truth table
    AND: [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
    OR: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]],
    NAND: [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]],
    NOR: [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 0]],
    XOR: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]],
    XNOR: [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
  };
  for (const [gate, rows] of Object.entries(table)) {
    it(`matches the truth table for ${gate}`, () => {
      for (const [a, b, expected] of rows) {
        expect(evaluateGate(gate as never, a, b)).toBe(expected);
      }
    });
  }
  it('NOT inverts its first input', () => {
    expect(evaluateGate('NOT', 0, 0)).toBe(1);
    expect(evaluateGate('NOT', 1, 1)).toBe(0);
  });
});

describe('convertBase', () => {
  it('converts decimal 45 to binary, octal and hex', () => {
    expect(convertBase('45', 'dec')).toEqual({ bin: '101101', oct: '55', dec: '45', hex: '2D' });
  });
  it('converts binary 11010110 to decimal and hex', () => {
    expect(convertBase('11010110', 'bin')).toEqual({
      bin: '11010110',
      oct: '326',
      dec: '214',
      hex: 'D6',
    });
  });
  it('converts hex 2F to all bases', () => {
    expect(convertBase('2F', 'hex')).toEqual({ bin: '101111', oct: '57', dec: '47', hex: '2F' });
  });
  it('rejects digits that are invalid for the source base', () => {
    expect(convertBase('102', 'bin')).toBeNull();
    expect(convertBase('8', 'oct')).toBeNull();
    expect(convertBase('G1', 'hex')).toBeNull();
    expect(convertBase('', 'dec')).toBeNull();
  });
  it('handles large values beyond 32 bits', () => {
    expect(convertBase('4294967296', 'dec')?.hex).toBe('100000000');
  });
  it('handles zero and common base prefixes', () => {
    expect(convertBase('0', 'dec')).toEqual({ bin: '0', oct: '0', dec: '0', hex: '0' });
    expect(convertBase('0', 'bin')).toEqual({ bin: '0', oct: '0', dec: '0', hex: '0' });
    expect(convertBase('0xFF', 'hex')?.dec).toBe('255');
    expect(convertBase('0b1010', 'bin')?.dec).toBe('10');
    expect(convertBase('1010 B', 'bin')).toBeNull();
  });
});

describe('binary formatting helpers', () => {
  it('pads binary to a multiple of 4 (min 8)', () => {
    expect(padBinary('1011')).toBe('00001011');
    expect(padBinary('101101101')).toBe('000101101101');
  });
  it('groups bits in nibbles', () => {
    expect(groupBits('10111101')).toBe('1011 1101');
    expect(groupBits('101')).toBe('0101');
  });
});

describe('dates and streaks', () => {
  it('handles date keys without timezone drift', () => {
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysKey('2027-03-01', -1)).toBe('2027-02-28');
    expect(daysBetween('2026-12-20', '2027-01-01')).toBe(12);
  });
  it('computes program day and countdown', () => {
    expect(programDay('2027-01-01', '2026-12-20')).toBe(0);
    expect(daysUntilStart('2027-01-01', '2026-12-20')).toBe(12);
    expect(programDay('2027-01-01', '2027-01-01')).toBe(1);
    expect(programDay('2027-01-01', '2027-01-07')).toBe(7);
  });
  it('counts a streak that includes today', () => {
    expect(currentStreak(['2027-01-01', '2027-01-02', '2027-01-03'], '2027-01-03')).toBe(3);
  });
  it('keeps a streak alive if yesterday was active but today is not yet', () => {
    expect(currentStreak(['2027-01-01', '2027-01-02'], '2027-01-03')).toBe(2);
  });
  it('breaks a streak after a missed day', () => {
    expect(currentStreak(['2027-01-01', '2027-01-02'], '2027-01-04')).toBe(0);
  });
  it('finds the longest streak', () => {
    expect(
      longestStreak(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-06', '2027-01-07']),
    ).toBe(3);
  });
});

describe('study time and misc', () => {
  it('formats minutes as hours and minutes', () => {
    expect(formatMinutes(45)).toBe('45m');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(135)).toBe('2h 15m');
  });
  it('sums the minutes on a local calendar date', () => {
    const sessions = [
      { at: '2027-01-02T09:00:00', minutes: 30 },
      { at: '2027-01-02T20:00:00', minutes: 45 },
      { at: '2027-01-03T09:00:00', minutes: 25 },
    ];
    expect(minutesOnDate(sessions, '2027-01-02')).toBe(75);
  });
  it('shuffles deterministically with a seeded rng and does not mutate input', () => {
    const input = [1, 2, 3, 4, 5];
    const rng = () => 0.42;
    const out = shuffle(input, rng);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect(out.sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
