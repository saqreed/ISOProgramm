import { z } from "zod";
import { calculate, modelErrors } from "./calculate";
import type { Workspace } from "./types";

const text = z.string().max(10000);
const id = z.string().min(1).max(200);
const date = z.string().datetime();
const question = z.object({
  id,
  title: text,
  subcharacteristic: text,
  evidence: text,
  weight: z.number().min(0).max(100),
  allowNA: z.boolean(),
  critical: z.boolean(),
  threshold: z.number().int().min(1).max(10),
});
const model = z.object({
  id,
  name: text,
  version: z.number().int().positive(),
  publishedAt: date,
  characteristics: z
    .array(
      z.object({
        id,
        name: text,
        english: text,
        description: text,
        weight: z.number().min(0).max(100),
        questions: z.array(question).min(1).max(100),
      }),
    )
    .length(9),
});
const answer = z.object({
  status: z.enum(["answered", "unknown", "not_applicable", "missing"]),
  score: z.number().int().min(1).max(10).nullable(),
  comment: text,
});
const assessment = z.object({
  id,
  name: text,
  productVersion: text,
  expert: text,
  purpose: text,
  environment: text,
  createdAt: date,
  updatedAt: date,
  completedAt: date.nullable(),
  status: z.enum(["draft", "completed"]),
  revisionOf: id.nullable(),
  demo: z.boolean(),
  algorithmVersion: z.literal("1.0"),
  model,
  answers: z.record(id, answer),
});
const workspace = z.object({
  format: z.literal(1),
  models: z.array(model).min(1).max(100),
  modelDraft: model.nullable(),
  assessments: z.array(assessment).max(500),
});

export function parseWorkspace(raw: string): Workspace {
  if (raw.length > 5_000_000)
    throw new Error("Файл превышает допустимый размер 5 МБ.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Не удалось прочитать JSON. Выберите резервную копию калькулятора.",
    );
  }
  const result = workspace.safeParse(parsed);
  if (!result.success)
    throw new Error(
      "Структура файла или значения не соответствуют формату калькулятора (версия 1).",
    );
  const data = result.data;
  if (
    new Set(data.assessments.map((a) => a.id)).size !==
      data.assessments.length ||
    new Set(data.models.map((m) => m.id)).size !== data.models.length
  )
    throw new Error("Файл содержит повторяющиеся идентификаторы.");
  for (const m of [...data.models, ...data.assessments.map((a) => a.model)]) {
    if (modelErrors(m).length)
      throw new Error(
        "В файле есть некорректная опубликованная методика или веса.",
      );
  }
  for (const a of data.assessments) {
    const questions = new Set(
      a.model.characteristics.flatMap((c) => c.questions.map((q) => q.id)),
    );
    for (const [key, value] of Object.entries(a.answers)) {
      if (!questions.has(key))
        throw new Error("Ответ ссылается на отсутствующий вопрос.");
      if (
        (value.status === "answered" && value.score === null) ||
        (value.status !== "answered" && value.score !== null)
      )
        throw new Error("Статус ответа не соответствует его баллу.");
    }
    if (
      a.status === "completed" &&
      (!a.completedAt || !calculate(a).canFinalize)
    )
      throw new Error(
        "Завершённая оценка содержит неполные или некорректные данные.",
      );
    if (a.status === "draft" && a.completedAt !== null)
      throw new Error("У черновика не может быть даты завершения.");
  }
  return data;
}
