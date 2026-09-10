import { calculate, formatNumber } from "./calculate";
import type { Assessment, Workspace } from "./types";

export function downloadFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportWorkspace(workspace: Workspace) {
  downloadFile(
    `kvalitet-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(workspace, null, 2),
    "application/json;charset=utf-8",
  );
}
export function assessmentBackup(a: Assessment): Workspace {
  return { format: 1, models: [a.model], modelDraft: null, assessments: [a] };
}
// Quoting alone does not stop spreadsheet formula injection.
const cell = (value: unknown) => {
  let text = String(value ?? "");
  if (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};
export function toCSV(a: Assessment): string {
  const r = calculate(a);
  const rows: unknown[][] = [
    ["Продукт", a.name],
    ["Версия продукта", a.productVersion],
    ["Эксперт", a.expert],
    ["Цель", a.purpose],
    ["Среда", a.environment],
    ["Стандарт", "ISO/IEC 25010:2023"],
    ["Методика", a.model.name],
    ["Версия методики", a.model.version],
    ["Алгоритм", a.algorithmVersion],
    [
      "Статус",
      a.status === "completed" ? "Завершена" : "Предварительная оценка",
    ],
    ["Дата создания", a.createdAt],
    ["Дата завершения", a.completedAt],
    ["Демонстрация", a.demo ? "Да" : "Нет"],
    ["Общий рейтинг (1–10)", formatNumber(r.score)],
    ["Заполнено", r.answered],
    ["Исключено", r.excluded],
    ["Всего", r.total],
    ["Формула параметра", "Σ(балл × вес вопроса) / Σ(вес отвеченных вопросов)"],
    [
      "Формула рейтинга",
      "Σ(оценка параметра × вес параметра) / Σ(вес параметров)",
    ],
    [],
    [
      "Характеристика",
      "Вес, %",
      "Оценка (1–10)",
      "Вклад",
      "Подхарактеристика",
      "Вопрос",
      "Вес вопроса, %",
      "Статус ответа",
      "Балл",
      "Комментарий / обоснование",
      "Критический",
      "Порог",
      "Подтверждение",
    ],
  ];
  const labels = {
    answered: "Оценено",
    missing: "Без ответа",
    unknown: "Неизвестно",
    not_applicable: "Не применимо",
  };
  a.model.characteristics.forEach((c, index) =>
    c.questions.forEach((q) => {
      const answer = a.answers[q.id];
      rows.push([
        c.name,
        c.weight,
        formatNumber(r.groups[index].score),
        formatNumber(r.groups[index].contribution),
        q.subcharacteristic,
        q.title,
        q.weight,
        labels[answer?.status ?? "missing"],
        answer?.score,
        answer?.comment,
        q.critical ? "Да" : "Нет",
        q.critical ? q.threshold : "",
        q.evidence,
      ]);
    }),
  );
  return "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
