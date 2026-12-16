import { expect, it } from "vitest";
import { loadSlice, validSeries } from "./loadProfile";

it("интерполирует нагрузку по соседним точкам и находит внутренний максимум", () => {
  const rows = { U01: [0.3, 0.9, 0.5, 0.1, 0.4] };
  expect(loadSlice(rows, 0)[0].selected).toBe(0.3);
  expect(loadSlice(rows, 0.375)[0]).toMatchObject({
    start: 0.3,
    maximum: 0.9,
    selected: 0.7,
  });
  expect(loadSlice(rows, 0.75)[0].selected).toBe(0.1);
  expect(loadSlice(rows, 1)[0].selected).toBe(0.4);
  expect(loadSlice(rows, 0.5)[1]).toEqual(loadSlice({}, 0.5)[1]);
});

it("принимает только пять долей в пределах шкалы", () => {
  expect(validSeries([0, 1, 0.3, 1, 0])).toBe(true);
  expect(validSeries([0, 1])).toBe(false);
  expect(validSeries([0, 1, 1.2, 1, 0])).toBe(false);
  expect(validSeries([0, 1, null, 1, 0])).toBe(false);
});
