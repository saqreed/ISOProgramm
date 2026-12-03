import { describe, expect, it } from "vitest";
import {
  calculatePractice,
  describeDelays,
  histogram,
  MAX_SAMPLE_SIZE,
  newPracticeInput,
  parseDelays,
  practiceExample,
  reliabilityModel,
  sensitivity,
} from "./practice";

describe("Практическая модель", () => {
  it("считает процентили по ближайшему рангу, включая целочисленный ранг", () => {
    const result = describeDelays(
      Array.from({ length: 200 }, (_, i) => 200 - i),
    )!;
    expect(result.p50).toEqual({ rank: 100, value: 100 });
    expect(result.p90).toEqual({ rank: 180, value: 180 });
    expect(result.p95).toEqual({ rank: 190, value: 190 });
    expect(result.p99).toEqual({ rank: 198, value: 198 });
    expect(describeDelays([2, 1, 5])?.p95.value).toBe(5);
    expect(describeDelays([1, 2, 3])?.deviation).toBe(1);
    expect(describeDelays([0])?.deviation).toBeNull();
    expect(describeDelays([])).toBeNull();
  });

  it("читает один столбец с десятичной запятой и отклоняет некорректные строки", () => {
    expect(
      parseDelays('\uFEFF"duration_ms"\r\n"12,5"; 8.25\n0').values,
    ).toEqual([12.5, 8.25, 0]);
    for (const invalid of [
      "9\nошибка",
      "-1",
      "Infinity",
      "1,2,3",
      "1000000001",
      "0 ".repeat(MAX_SAMPLE_SIZE + 1),
    ]) {
      expect(parseDelays(invalid).error).not.toBeNull();
      expect(parseDelays(invalid).values).toEqual([]);
    }
  });

  it("не теряет значения на правой границе интервала и в вырожденной выборке", () => {
    const bins = histogram([0, 1, 2, 3, 4]);
    expect(bins.reduce((total, bin) => total + bin.count, 0)).toBe(5);
    expect(bins.at(-1)?.end).toBe(4);
    expect(histogram([12, 12, 12])).toEqual([{ start: 12, end: 12, count: 3 }]);
  });

  it.each([
    ["A", 360, 0.998, 0.8438333333333333, 0, "Доработать"],
    ["B", 240, 0.9995, 0.971, 1, "Принять"],
    ["C", 240, 0.9995, 0.98, 0, "Доработать"],
  ] as const)(
    "воспроизводит вариант %s из первой работы",
    (variant, latency, availability, q, g, decision) => {
      const result = calculatePractice(practiceExample(variant));
      expect(result.delays?.p95).toEqual({ rank: 190, value: latency });
      expect(result.availability).toBeCloseTo(availability, 12);
      expect(result.quality).toBeCloseTo(q, 12);
      expect(result.gate).toBe(g);
      expect(result.decision).toBe(decision);
    },
  );

  it("отличает неполные данные от нулевых наблюдений и принимает равенство на пороге", () => {
    const empty = calculatePractice(newPracticeInput());
    expect(empty.quality).toBeNull();
    expect(empty.gate).toBeNull();
    const exact = {
      ...practiceExample("B"),
      elapsed: "1000",
      downtime: "1",
      delays: "0",
      errors: "1",
      timeouts: "2",
    };
    expect(calculatePractice(exact).gate).toBe(1);
    expect(calculatePractice(exact).availability).toBeCloseTo(0.999, 12);
    expect(calculatePractice(exact).failures).toBe(0.75);
    expect(
      calculatePractice(exact).profile.find(({ id }) => id === "performance")
        ?.score,
    ).toBe(1);
    expect(calculatePractice({ ...exact, delays: "" }).failures).toBe(1);
    expect(
      calculatePractice({ ...exact, downtime: "1001" }).availability,
    ).toBeNull();
    expect(
      calculatePractice({ ...exact, safetyReason: "" }).quality,
    ).toBeNull();
    expect(
      calculatePractice({
        ...exact,
        weights: { ...exact.weights, functional: "21" },
      }).quality,
    ).toBeNull();
  });

  it("воспроизводит прогноз и сценарный анализ варианта A", () => {
    const input = practiceExample("A");
    const forecast = reliabilityModel(input)!;
    expect(forecast.probability(0)).toBeCloseTo(1, 12);
    expect(forecast.steady).toBeCloseTo(0.998003992, 9);
    expect(forecast.downtime * 60).toBeCloseTo(86.2275, 3);
    expect(
      reliabilityModel({ ...input, failureRate: "0", repairRate: "0" }),
    ).toBeNull();
    const scenario = sensitivity(input, calculatePractice(input));
    expect(scenario.transfer).toBeCloseTo(-0.02, 12);
    expect(scenario.qualityAfterTransfer).toBeCloseTo(0.8238, 4);
    expect(scenario.interval?.min).toBeCloseTo(0.8336, 4);
    expect(scenario.interval?.max).toBeCloseTo(0.8559545454545454, 12);
  });
});
