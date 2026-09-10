import { describe, expect, it } from "vitest";
import { baseModel, clone, demoAssessment, newAssessment } from "./model";
import { calculate, finalizeAssessment, modelErrors } from "./calculate";

function fixture(score = 8) {
  const a = newAssessment(baseModel);
  a.name = "Продукт";
  a.productVersion = "1";
  a.expert = "Эксперт";
  for (const q of a.model.characteristics.flatMap((c) => c.questions))
    a.answers[q.id] = { status: "answered", score, comment: "" };
  return a;
}
describe("Weighted quality calculation", () => {
  it("ships nine groups and forty unique questions with normalized weights", () => {
    expect(baseModel.characteristics).toHaveLength(9);
    expect(baseModel.characteristics.flatMap((c) => c.questions)).toHaveLength(
      40,
    );
    expect(modelErrors(baseModel)).toEqual([]);
    expect(calculate(demoAssessment()).canFinalize).toBe(true);
  });
  it.each([1, 10])("preserves the lower and upper bound %i", (score) => {
    const r = calculate(fixture(score));
    expect(r.score).toBeCloseTo(score, 10);
    expect(r.groups.every((g) => Math.abs(g.score! - score) < 1e-10)).toBe(
      true,
    );
    expect(r.canFinalize).toBe(true);
  });
  it("reproduces the manual weighted example and exact contribution", () => {
    const a = fixture();
    const group = a.model.characteristics[0];
    group.weight = 15;
    a.model.characteristics.slice(1).forEach((c) => {
      c.weight = 85 / 8;
    });
    group.questions.forEach((q, i) => {
      q.weight = [50, 30, 20][i];
      a.answers[q.id].score = [8, 6, 10][i];
    });
    const r = calculate(a);
    expect(r.groups[0].score).toBeCloseTo(7.8, 10);
    expect(r.groups[0].contribution).toBeCloseTo(1.17, 10);
    expect(r.score).toBeCloseTo(7.97, 10);
    expect(r.groups.reduce((s, c) => s + c.contribution!, 0)).toBe(r.score);
  });
  it("excludes an N/A weight only with justification", () => {
    const a = fixture();
    const group = a.model.characteristics[0];
    group.questions.forEach((q, i) => {
      q.weight = [50, 30, 20][i];
      a.answers[q.id].score = [8, 6, 10][i];
    });
    a.answers[group.questions[2].id] = {
      status: "not_applicable",
      score: null,
      comment: "Вне границ оценки",
    };
    expect(calculate(a).groups[0].score).toBeCloseTo(7.25, 10);
    expect(calculate(a).canFinalize).toBe(true);
    a.answers[group.questions[2].id].comment = " ";
    expect(calculate(a).canFinalize).toBe(false);
    expect(calculate(a).excluded).toBe(0);
    expect(calculate(a).readiness.join(" ")).toContain("обоснуйте");
  });
  it("does not treat a missing answer as a low score or a final result", () => {
    const a = fixture();
    delete a.answers["functional-1"];
    const r = calculate(a);
    expect(r.score).toBeCloseTo(8);
    expect(r.pending).toBe(1);
    expect(r.canFinalize).toBe(false);
    expect(() => finalizeAssessment(a)).toThrow();
  });
  it("blocks the entire rating when a characteristic has no applicable score", () => {
    const a = fixture();
    a.model.characteristics[8].questions.forEach((q) => {
      a.answers[q.id] = {
        status: "not_applicable",
        score: null,
        comment: "Не относится",
      };
    });
    const r = calculate(a);
    expect(r.score).toBeNull();
    expect(r.canFinalize).toBe(false);
    expect(r.progress).toBe(100);
    expect(r.readiness.join(" ")).toContain("все вопросы исключены");
  });
  it.each([0, 11, 5.5, NaN])("rejects invalid answer %s", (score) => {
    const a = fixture();
    a.answers["functional-1"].score = score;
    expect(calculate(a).canFinalize).toBe(false);
    expect(calculate(a).pending).toBe(1);
  });
  it.each([0, -1, NaN, 101])(
    "rejects invalid weight %s without producing a score",
    (weight) => {
      const a = fixture();
      a.model.characteristics[0].weight = weight;
      expect(calculate(a).canFinalize).toBe(false);
      expect(calculate(a).score).toBeNull();
    },
  );
  it("keeps critical failure separate from the numerical score", () => {
    const a = fixture(9);
    const q = a.model.characteristics[0].questions[0];
    q.critical = true;
    q.threshold = 7;
    a.answers[q.id].score = 3;
    const r = calculate(a);
    expect(r.score).toBeGreaterThan(8);
    expect(r.critical[0].state).toBe("failed");
    expect(r.canFinalize).toBe(true);
  });
  it("does not change historical snapshots or weight groups by question count", () => {
    const a = fixture(7);
    const original = clone(a);
    const q = clone(a.model.characteristics[0].questions[0]);
    q.id = "extra";
    a.model.characteristics[0].questions.push(q);
    a.model.characteristics[0].questions.forEach((item) => {
      item.weight = 25;
    });
    a.answers.extra = { status: "answered", score: 7, comment: "" };
    expect(calculate(a).score).toBeCloseTo(calculate(original).score!);
    expect(baseModel.characteristics[0].questions).toHaveLength(3);
    expect(finalizeAssessment(a).status).toBe("completed");
    expect(a.status).toBe("draft");
  });
  it("is monotonic when a score increases", () => {
    const a = fixture(5);
    const before = calculate(a).score!;
    for (let score = 6; score <= 10; score++) {
      a.answers["functional-1"].score = score;
      expect(calculate(a).score).toBeGreaterThan(before);
    }
  });
});
