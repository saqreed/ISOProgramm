import { describe, expect, it } from "vitest";
import {
  emptyProfile,
  evaluateProfile,
  restoreProfile,
  sampleProfile,
} from "./requirements";
import { availabilityAt } from "./practice";

describe("Оценка по требованиям SQuaRE", () => {
  it("рассчитывает стандартные меры в их единицах и сравнивает с порогами", () => {
    const output = evaluateProfile(sampleProfile());
    const row = (id: string) =>
      output.rows.find((measure) => measure.id === id);
    expect(row("FCp-1-G")).toMatchObject({ value: 95, status: "passed" });
    expect(row("PTb-1-G")).toMatchObject({
      value: 144.3,
      status: "passed",
      unit: "мс",
    });
    expect(row("P95")).toMatchObject({
      value: 210,
      status: "failed",
      scope: "informational",
    });
    expect(row("RAv-1-G")?.value).toBeCloseTo((1439 / 1440) * 100, 10);
    expect(output.decision).toBe("Требования не выполнены");
    expect(output.failed).toBe(1);
  });
  it("учитывает обязательное нарушение и игнорирует справочный порог при приёмке", () => {
    const input = sampleProfile();
    input.rules["SCo-1-G"].a = "0";
    expect(evaluateProfile(input).decision).toBe("Требования выполнены");
    input.rules.P95.scope = "required";
    expect(evaluateProfile(input).decision).toBe("Требования не выполнены");
  });
  it("не принимает пропуски, нулевой знаменатель или необоснованное исключение", () => {
    const input = sampleProfile();
    input.rules["SCo-1-G"].a = "0";
    input.rules["FCp-1-G"].b = "0";
    expect(evaluateProfile(input).pending).toBe(1);
    input.rules["FCp-1-G"].scope = "excluded";
    input.rules["FCp-1-G"].evidence = "";
    expect(evaluateProfile(input).decision).toBe("Оценка не завершена");
    input.rules["FCp-1-G"].evidence =
      "Функции проверены в самостоятельной оценке";
    expect(evaluateProfile(input).decision).toBe("Требования выполнены");
    expect(evaluateProfile(emptyProfile()).decision).toBe(
      "Оценка не завершена",
    );
  });
  it("не вводит веса и сохраняет определение критериев при восстановлении", () => {
    const input = sampleProfile();
    expect(restoreProfile(JSON.stringify(input))).toEqual(input);
    expect(
      restoreProfile('{"rules":{"P95":{"scope":"other"}}}').rules.P95.scope,
    ).toBe("informational");
    expect(restoreProfile("broken")).toEqual(emptyProfile());
  });
  it("вычисляет точки поверхности той же формулой, включая нулевое время и интенсивности", () => {
    expect(availabilityAt(0, 0.002, 0.5, 0.9)).toBe(0.9);
    expect(availabilityAt(720, 0, 0, 0.8)).toBe(0.8);
    expect(availabilityAt(720, 0.002, 0.5, 1)).toBeCloseTo(0.5 / 0.502, 12);
    expect(availabilityAt(720, 0.002, 0.5, 1)).toBeLessThan(
      availabilityAt(720, 0.001, 0.5, 1),
    );
  });
});
