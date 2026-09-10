import type { Answer, Assessment, Model } from "./types";

export const formatNumber = (n: number | null, digits = 2) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }).format(
        n,
      );
export const missingAnswer: Answer = {
  status: "missing",
  score: null,
  comment: "",
};
export const validScore = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 10;
const positive = (n: number) => Number.isFinite(n) && n > 0 && n <= 100;
export const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
export const isHundred = (n: number) => Math.abs(n - 100) < 0.00001;

export function modelErrors(model: Model): string[] {
  const errors: string[] = [];
  if (!model.name.trim()) errors.push("Укажите название методики.");
  if (model.characteristics.length !== 9)
    errors.push("Методика должна содержать девять характеристик.");
  if (!isHundred(sum(model.characteristics.map((c) => c.weight))))
    errors.push("Сумма весов характеристик должна равняться 100%.");
  const ids = new Set<string>();
  for (const c of model.characteristics) {
    if (ids.has(c.id))
      errors.push(
        "Идентификаторы характеристик и вопросов должны быть уникальными.",
      );
    ids.add(c.id);
    if (!c.name.trim() || !positive(c.weight))
      errors.push(
        `${c.name || "Характеристика"}: укажите название и положительный вес до 100%.`,
      );
    if (!c.questions.length)
      errors.push(`${c.name}: добавьте хотя бы один вопрос.`);
    if (!isHundred(sum(c.questions.map((q) => q.weight))))
      errors.push(`${c.name}: сумма весов вопросов должна равняться 100%.`);
    for (const q of c.questions) {
      if (ids.has(q.id))
        errors.push(
          "Идентификаторы характеристик и вопросов должны быть уникальными.",
        );
      ids.add(q.id);
      if (!q.title.trim() || !q.subcharacteristic.trim() || !positive(q.weight))
        errors.push(
          `${c.name}: у каждого вопроса должны быть текст, подхарактеристика и положительный вес до 100%.`,
        );
      if (!validScore(q.threshold))
        errors.push(
          `${c.name}: порог вопроса должен быть целым числом от 1 до 10.`,
        );
    }
  }
  return [...new Set(errors)];
}

export function calculate(assessment: Assessment) {
  const errors = modelErrors(assessment.model);
  const totalWeight = sum(
    assessment.model.characteristics.map((c) => c.weight),
  );
  const groups = assessment.model.characteristics.map((c) => {
    let answered = 0,
      excluded = 0,
      pending = 0,
      weightedScore = 0,
      answeredWeight = 0;
    const issues: string[] = [];
    const critical: {
      title: string;
      state: "passed" | "failed" | "pending" | "excluded";
      threshold: number;
      score: number | null;
    }[] = [];
    for (const q of c.questions) {
      const answer = assessment.answers[q.id] ?? missingAnswer;
      if (answer.status === "answered" && validScore(answer.score)) {
        answered++;
        weightedScore += answer.score * q.weight;
        answeredWeight += q.weight;
      } else if (
        answer.status === "not_applicable" &&
        q.allowNA &&
        answer.comment.trim()
      ) {
        excluded++;
      } else {
        pending++;
        if (answer.status === "not_applicable")
          issues.push(
            `${q.subcharacteristic}: ${q.allowNA ? "обоснуйте исключение" : "исключение запрещено методикой"}.`,
          );
        else if (answer.status === "answered")
          issues.push(
            `${q.subcharacteristic}: балл должен быть целым числом от 1 до 10.`,
          );
      }
      if (q.critical)
        critical.push({
          title: q.subcharacteristic,
          threshold: q.threshold,
          score: answer.score,
          state:
            answer.status === "answered" && validScore(answer.score)
              ? answer.score >= q.threshold
                ? "passed"
                : "failed"
              : answer.status === "not_applicable" &&
                  q.allowNA &&
                  answer.comment.trim()
                ? "excluded"
                : "pending",
        });
    }
    const score =
      answeredWeight > 0 && errors.length === 0
        ? weightedScore / answeredWeight
        : null;
    return {
      id: c.id,
      name: c.name,
      weight: c.weight,
      score,
      answered,
      excluded,
      pending,
      total: c.questions.length,
      complete: pending === 0 && answered > 0,
      contribution:
        score === null || totalWeight <= 0
          ? null
          : (score * c.weight) / totalWeight,
      issues,
      critical,
    };
  });
  const answered = sum(groups.map((c) => c.answered));
  const excluded = sum(groups.map((c) => c.excluded));
  const pending = sum(groups.map((c) => c.pending));
  const total = sum(groups.map((c) => c.total));
  // A partial aggregate only exists when all nine groups have at least one score.
  const score =
    errors.length === 0 && groups.every((c) => c.score !== null)
      ? sum(groups.map((c) => c.contribution ?? 0))
      : null;
  const complete = errors.length === 0 && groups.every((c) => c.complete);
  const readiness = [...errors, ...groups.flatMap((c) => c.issues)];
  if (!assessment.name.trim()) readiness.push("Укажите название продукта.");
  if (!assessment.productVersion.trim())
    readiness.push("Укажите версию продукта.");
  if (!assessment.expert.trim()) readiness.push("Укажите имя эксперта.");
  if (pending) readiness.push(`Осталось заполнить вопросов: ${pending}.`);
  for (const c of groups)
    if (!c.answered && !c.pending)
      readiness.push(`${c.name}: все вопросы исключены, оценка отсутствует.`);
  return {
    groups,
    score,
    complete,
    answered,
    excluded,
    pending,
    total,
    progress: total ? ((answered + excluded) / total) * 100 : 0,
    readiness,
    canFinalize: complete && readiness.length === 0,
    critical: groups.flatMap((c) => c.critical),
  };
}

export function finalizeAssessment(assessment: Assessment): Assessment {
  const result = calculate(assessment);
  if (!result.canFinalize) throw new Error(result.readiness.join(" "));
  const now = new Date().toISOString();
  return {
    ...assessment,
    status: "completed",
    completedAt: now,
    updatedAt: now,
  };
}
