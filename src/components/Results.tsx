import {
  CheckCircle2,
  Download,
  FileJson,
  Printer,
  ArrowRight,
  Info,
  ShieldAlert,
  LockKeyhole,
} from "lucide-react";
import { calculate, formatNumber } from "../domain/calculate";
import {
  assessmentBackup,
  downloadFile,
  exportWorkspace,
  toCSV,
} from "../domain/export";
import type { Assessment } from "../domain/types";
import { dateLabel, Progress } from "./ui";

export function Results({
  assessment: a,
  onFinalize,
  onFix,
}: {
  assessment: Assessment;
  onFinalize: () => void;
  onFix: () => void;
}) {
  const r = calculate(a);
  const completed = a.status === "completed";
  const failed = r.critical.filter((c) => c.state === "failed");
  return (
    <div className="results">
      <div className="print-only print-heading">
        <h1>Отчёт об оценке качества ПО</h1>
        <p>
          ISO/IEC 25010:2023 ·{" "}
          {a.demo
            ? "Демонстрационные данные"
            : completed
              ? "Завершённая оценка"
              : "Предварительная оценка"}
        </p>
      </div>
      <div className="results-overview">
        <section className="rating-panel">
          <div className="rating-title">
            <span>
              {completed ? "Итоговый рейтинг" : "Предварительный рейтинг"}
            </span>
            {completed ? <CheckCircle2 size={21} /> : <Info size={21} />}
          </div>
          <div className="big-rating">
            {formatNumber(r.score)}
            <span>/ 10</span>
          </div>
          <p>
            {r.score === null
              ? "Общий рейтинг появится, когда в каждой из девяти характеристик будет хотя бы один балл."
              : completed
                ? "Взвешенная оценка по девяти характеристикам качества."
                : "Результат может измениться после заполнения всех вопросов и проверки данных."}
          </p>
          <div className="rating-bottom">
            {completed ? (
              <>
                <LockKeyhole size={15} />
                Зафиксировано {dateLabel(a.completedAt!)}
              </>
            ) : (
              <>
                <span className="live-dot" />
                Пересчитывается по вашим ответам
              </>
            )}
          </div>
        </section>
        <section className="completion-panel">
          <h2>Полнота оценки</h2>
          <div className="completion-number">
            {r.answered + r.excluded}
            <span> / {r.total} вопросов обработано</span>
          </div>
          <Progress value={r.progress} />
          <div className="completion-stats">
            <div>
              <b>{r.answered}</b>
              <span>Оценено</span>
            </div>
            <div>
              <b>{r.excluded}</b>
              <span>Исключено</span>
            </div>
            <div>
              <b>{r.pending}</b>
              <span>Без оценки</span>
            </div>
          </div>
          <p>
            Исключения:{" "}
            {formatNumber(r.total ? (r.excluded / r.total) * 100 : 0)}%
            вопросов. Исключённые вопросы не участвуют в расчёте.
          </p>
        </section>
      </div>
      {!completed && (
        <div className={`readiness no-print ${r.canFinalize ? "ready" : ""}`}>
          <div>
            <h3>
              {r.canFinalize
                ? "Оценка готова к завершению"
                : "До итогового результата осталось немного"}
            </h3>
            {r.canFinalize ? (
              <p>
                Ответы и методика будут зафиксированы. Для дальнейших изменений
                можно создать ревизию.
              </p>
            ) : (
              <ul>
                {r.readiness.slice(0, 5).map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
                {r.readiness.length > 5 && (
                  <li>И ещё {r.readiness.length - 5} замечаний в анкете.</li>
                )}
              </ul>
            )}
          </div>
          <button
            className={`button ${r.canFinalize ? "primary" : ""}`}
            onClick={r.canFinalize ? onFinalize : onFix}
          >
            {r.canFinalize ? "Завершить оценку" : "Продолжить заполнение"}
            <ArrowRight size={16} />
          </button>
        </div>
      )}
      {r.critical.length > 0 && (
        <section
          className={`critical-panel ${failed.length ? "critical-failed" : ""}`}
        >
          <ShieldAlert size={21} />
          <div>
            <h3>
              Критические требования:{" "}
              {failed.length
                ? `не пройдено ${failed.length}`
                : r.critical.some(
                      (c) => c.state === "pending" || c.state === "excluded",
                    )
                  ? "есть непроверенные или исключённые"
                  : "все пройдены"}
            </h3>
            <p>
              Средний рейтинг не отменяет результат проверки критических
              требований.
            </p>
            <ul>
              {r.critical.map((c, i) => (
                <li key={i}>
                  {c.title}:{" "}
                  {c.state === "failed"
                    ? "не пройдено"
                    : c.state === "passed"
                      ? "пройдено"
                      : c.state === "excluded"
                        ? "исключено с обоснованием"
                        : "не проверено"}{" "}
                  · балл {formatNumber(c.score)}, порог {c.threshold}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="result-breakdown">
        <div className="section-heading">
          <div>
            <h2>Профиль качества</h2>
            <p>Оценка каждой характеристики и её вклад в общий результат.</p>
          </div>
          <span className="muted">Шкала 1–10</span>
        </div>
        <div className="table-scroll">
          <table className="result-table">
            <thead>
              <tr>
                <th>Характеристика</th>
                <th>Оценка</th>
                <th>Вес</th>
                <th>Вклад в рейтинг</th>
              </tr>
            </thead>
            <tbody>
              {r.groups.map((c, i) => (
                <tr key={c.id}>
                  <td>
                    <span className="row-number">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {c.name}
                    {!c.complete && (
                      <small className="incomplete-label">Предварительно</small>
                    )}
                  </td>
                  <td>
                    <div className="bar-cell">
                      <div className="score-bar">
                        <span style={{ width: `${(c.score ?? 0) * 10}%` }} />
                      </div>
                      <b>{formatNumber(c.score)}</b>
                    </div>
                  </td>
                  <td>{formatNumber(c.weight)}%</td>
                  <td className="contribution">
                    {formatNumber(c.contribution)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Общий рейтинг</td>
                <td>{formatNumber(r.score)} / 10</td>
                <td>100%</td>
                <td>{formatNumber(r.score)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
      <div className="report-context">
        <h2>Паспорт оценки</h2>
        <dl>
          {[
            ["Продукт", a.name || "Не указан"],
            ["Версия", a.productVersion || "Не указана"],
            ["Эксперт", a.expert || "Не указан"],
            ["Среда", a.environment || "Не указана"],
            ["Цель", a.purpose || "Не указана"],
            ["Методика", `${a.model.name}, версия ${a.model.version}`],
            ["Алгоритм", a.algorithmVersion],
            ["Дата создания", dateLabel(a.createdAt)],
          ].map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <details className="formula-panel">
        <summary>Как рассчитывается результат</summary>
        <div>
          <p>
            <b>Характеристика:</b> Σ(балл × вес вопроса) / Σ(вес отвеченных
            вопросов).
          </p>
          <p>
            <b>Общий рейтинг:</b> Σ(оценка характеристики × её вес) / Σ(вес
            характеристик).
          </p>
          <p>
            При пропусках расчёт предварительный. «Не применимо» исключает
            вопрос только при наличии обоснования. Если вся характеристика
            исключена, итоговая оценка недоступна. Округление до двух знаков
            используется только при отображении: сумма округлённых вкладов может
            отличаться от итога на сотые.
          </p>
          <p>
            Вопросы и веса — авторская экспертная методика на основе модели ISO,
            а не процент соответствия стандарту или подтверждение сертификации.
          </p>
        </div>
      </details>
      <details className="answer-details">
        <summary>Все ответы и подтверждения · {r.total} вопросов</summary>
        <div>
          {a.model.characteristics.map((c) => (
            <section key={c.id}>
              <h3>{c.name}</h3>
              {c.questions.map((q) => {
                const answer = a.answers[q.id];
                return (
                  <div key={q.id} className="answer-detail">
                    <div>
                      <strong>{q.subcharacteristic}</strong>
                      <span>
                        {answer?.status === "answered"
                          ? `${answer.score} / 10`
                          : answer?.status === "not_applicable"
                            ? "Не применимо"
                            : "Нет оценки"}
                      </span>
                    </div>
                    <p>{q.title}</p>
                    <small>
                      Вес: {formatNumber(q.weight)}%
                      {q.critical ? ` · Критический порог: ${q.threshold}` : ""}
                    </small>
                    <p>{answer?.comment || "Без комментария"}</p>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </details>
      <div className="export-toolbar no-print">
        <div>
          <h3>Сохраните результат</h3>
          <p>Отчёт включает методику, веса и ответы эксперта.</p>
        </div>
        <div className="button-row">
          <button
            className="button"
            onClick={() => exportWorkspace(assessmentBackup(a))}
          >
            <FileJson size={17} />
            JSON
          </button>
          <button
            className="button"
            onClick={() =>
              downloadFile(
                `quality-${a.id.slice(0, 8)}.csv`,
                toCSV(a),
                "text/csv;charset=utf-8",
              )
            }
          >
            <Download size={17} />
            CSV
          </button>
          <button
            className="button primary"
            onClick={() => {
              document
                .querySelectorAll<HTMLDetailsElement>(".results details")
                .forEach((d) => {
                  d.dataset.wasOpen = String(d.open);
                  d.open = true;
                });
              window.print();
              document
                .querySelectorAll<HTMLDetailsElement>(".results details")
                .forEach((d) => {
                  d.open = d.dataset.wasOpen === "true";
                });
            }}
          >
            <Printer size={17} />
            Печать / PDF
          </button>
        </div>
      </div>
    </div>
  );
}
