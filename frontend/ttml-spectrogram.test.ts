import { expect, test } from "vitest";
import {
  colourIndex,
  noteName,
  paletteTable,
  pitchHzAt,
  pitchPosition,
  pitchTicks,
  rulerStep,
  vocalLanes,
} from "./ttml-spectrogram";

test("gain scales a level onto the palette and stops at the top", () => {
  const quarter = Math.round(65535 / 4);
  expect(colourIndex(0, 3)).toBe(0);
  expect(colourIndex(quarter, 1)).toBe(255);
  expect(colourIndex(quarter / 4, 1)).toBe(64);
  expect(colourIndex(quarter / 4, 2)).toBe(128);
  expect(colourIndex(65535, 8)).toBe(255);
});

test("logarithmic volume maps decibel steps evenly and keeps silence at zero", () => {
  expect(colourIndex(0, 8, "log")).toBe(0);
  expect(colourIndex(65535, 3, "log")).toBe(255);
  const encMinus24 = Math.round(((96 - 24) / 96) * 65535);
  const encMinus36 = Math.round(((96 - 36) / 96) * 65535);
  const encMinus48 = Math.round(((96 - 48) / 96) * 65535);
  const step1 =
    colourIndex(encMinus24, 3, "log") - colourIndex(encMinus36, 3, "log");
  const step2 =
    colourIndex(encMinus36, 3, "log") - colourIndex(encMinus48, 3, "log");
  expect(Math.abs(step1 - step2)).toBeLessThanOrEqual(1);
  // Each +2× gain step adds +12 dB in log mode.
  expect(colourIndex(encMinus48, 5, "log")).toBe(
    colourIndex(encMinus36, 3, "log"),
  );
});

test("logarithmic pitch scale maps octaves evenly and places 1 kHz at midpoint", () => {
  expect(pitchPosition(50, "log")).toBe(0);
  expect(pitchPosition(1000, "log")).toBeCloseTo(0.5, 6);
  expect(pitchPosition(20000, "log")).toBeCloseTo(1, 6);
  for (const hz of [80, 200, 440, 1000, 5000, 15000]) {
    expect(pitchHzAt(pitchPosition(hz, "log"), "log")).toBeCloseTo(hz, 4);
  }
  expect(pitchTicks("log", 210)).toEqual([
    20000, 10000, 5000, 2000, 1000, 500, 200, 100,
  ]);
  expect(pitchTicks("log", 120)).toEqual([10000, 5000, 1000, 500, 100]);
  expect(pitchTicks("linear", 210)).toEqual([20000, 15000, 10000, 5000]);
});

test("Icy Blue runs from black through blue to white", () => {
  const table = paletteTable("icy");
  const at = (index: number) => [...table.subarray(index * 4, index * 4 + 3)];
  expect(at(0)).toEqual([0, 0, 0]);
  const [r, g, b] = at(40);
  expect(b).toBeGreaterThan(r);
  expect(b).toBeGreaterThan(g);
  expect(at(255).every((part) => part > 240)).toBe(true);
});

test("hover readout names notes and the ruler keeps labels apart", () => {
  expect(noteName(440)).toBe("A4");
  expect(noteName(261.63)).toBe("C4");
  expect(rulerStep(200)).toBe(500);
  expect(rulerStep(2000)).toBe(50);
});

test("vocal headers stack overlapping leads and put backing vocals below", () => {
  const line = (start: number, end: number, background = false) => ({
    background,
    opposite: false,
    units: [{ text: "la", joined: false, start, end }],
  });
  expect(
    vocalLanes([
      line(0, 1000),
      line(500, 1500),
      line(600, 900, true),
      line(1200, 2000, true),
      line(2000, 3000),
      line(2200, 2600, true),
    ]),
  ).toEqual([
    { lane: 0, kind: "main" },
    { lane: 1, kind: "overlap" },
    { lane: 2, kind: "background" },
    { lane: 2, kind: "background" },
    { lane: 0, kind: "main" },
    { lane: 1, kind: "background" },
  ]);
});

test("a line sung in another line's gap stays on the top row", () => {
  const line = (words: [number, number][]) => ({
    background: false,
    opposite: false,
    units: words.map(([start, end]) => ({
      text: "la",
      joined: false,
      start,
      end,
    })),
  });
  const lanes = vocalLanes([
    line([
      [0, 400],
      [2000, 2400],
    ]),
    line([
      [900, 1300],
      [1300, 1600],
    ]),
    line([[2200, 2600]]),
  ]);
  expect(lanes.map((each) => each.lane)).toEqual([0, 0, 1]);
});
