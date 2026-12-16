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

it("плавно меняет нагрузку или удерживает предыдущую точку без смещения границ", () => {
  const rows = { U01: [0, 1, 0.25, 1, 0] };
  const value = (t: number, mode: "smooth" | "step") =>
    loadSlice(rows, t, mode)[0].selected;
  expect(value(0.0625, "smooth")).toBeCloseTo(0.15625);
  expect(value(0.249, "step")).toBe(0);
  expect(value(0.25, "step")).toBe(1);
  expect(value(0.499, "step")).toBe(1);
  expect(value(1, "step")).toBe(0);
  for (let i = 0; i <= 4; i++) {
    expect(value(i / 4, "smooth")).toBe(rows.U01[i]);
    expect(value(i / 4, "step")).toBe(rows.U01[i]);
  }
});
