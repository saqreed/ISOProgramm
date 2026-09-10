import { describe, expect, it } from "vitest";
import { emptyWorkspace, demoAssessment, clone } from "./model";
import { parseWorkspace } from "./schema";
import { mergeWorkspace } from "./merge";
import { toCSV } from "./export";

describe("Data integrity and export", () => {
  it("round trips completed assessments with their exact methodology", () => {
    const data = emptyWorkspace();
    data.assessments.push(demoAssessment());
    expect(parseWorkspace(JSON.stringify(data))).toEqual(data);
  });
  it.each(["no json", "{}", '{"format":99}', "null"])(
    "rejects an invalid import: %s",
    (raw) => expect(() => parseWorkspace(raw)).toThrow(),
  );
  it("rejects incomplete completed records, invalid weights and unknown question ids", () => {
    const data = emptyWorkspace();
    data.assessments.push(demoAssessment());
    const badComplete = clone(data);
    badComplete.assessments[0].answers = {};
    expect(() => parseWorkspace(JSON.stringify(badComplete))).toThrow();
    const badWeights = clone(data);
    badWeights.models[0].characteristics[0].weight = 0;
    expect(() => parseWorkspace(JSON.stringify(badWeights))).toThrow();
    const unknown = clone(data);
    unknown.assessments[0].answers.fake = {
      status: "answered",
      score: 8,
      comment: "",
    };
    expect(() => parseWorkspace(JSON.stringify(unknown))).toThrow();
  });
  it("allows incomplete draft methodology to survive reload", () => {
    const data = emptyWorkspace();
    data.modelDraft = clone(data.models[0]);
    data.modelDraft.characteristics[0].weight = 0;
    expect(parseWorkspace(JSON.stringify(data)).modelDraft).not.toBeNull();
  });
  it("imports without overwriting originals and skips identical records", () => {
    const current = emptyWorkspace();
    current.assessments.push(demoAssessment());
    expect(mergeWorkspace(current, clone(current)).assessments).toHaveLength(1);
    const changed = clone(current);
    changed.assessments[0].name = "Изменённая копия";
    const merged = mergeWorkspace(current, changed);
    expect(merged.assessments).toHaveLength(2);
    expect(merged.assessments[0]).toEqual(current.assessments[0]);
    expect(merged.assessments[0].id).not.toBe(merged.assessments[1].id);
    expect(mergeWorkspace(merged, changed).assessments).toHaveLength(2);
  });
  it("advances an existing draft version after importing a newer methodology", () => {
    const current = emptyWorkspace();
    current.modelDraft = {
      ...clone(current.models[0]),
      id: "draft",
      version: 2,
    };
    const incoming = emptyWorkspace();
    incoming.models.push({
      ...clone(incoming.models[0]),
      id: "second",
      name: "New profile",
      version: 2,
    });
    const result = mergeWorkspace(current, incoming);
    expect(result.modelDraft?.version).toBe(3);
    expect(current.modelDraft.version).toBe(2);
  });
  it("escapes CSV formula injection, quotes, separators and line breaks", () => {
    const a = demoAssessment();
    a.name = '=HYPERLINK("bad")';
    a.expert = "A;B\nC";
    const csv = toCSV(a);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"\'=HYPERLINK(""bad"")"');
    expect(csv).toContain('"A;B\nC"');
    expect(csv).toContain("Базовая экспертная методика");
    expect(csv).toContain("Демонстрационные данные");
  });
});
