import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  ClipboardCheck,
  BarChart3,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { calculate, formatNumber, missingAnswer } from "../domain/calculate";
import { SCALE } from "../domain/model";
import type { Answer, Assessment, Question } from "../domain/types";
import { Field, Progress, Status } from "./ui";
import { Results } from "./Results";

interface Props {
  assessment: Assessment;
  initialTab?: "passport" | "questions" | "results";
  onChange: (a: Assessment) => void;
  onBack: () => void;
  onFinalize: () => void;
  onCopy: () => void;
}
export function AssessmentForm({
  assessment: a,
  initialTab,
  onChange,
  onBack,
  onFinalize,
  onCopy,
}: Props) {
  const [tab, setTab] = useState(
    initialTab ?? (a.status === "completed" ? "results" : "passport"),
  );
  const [index, setIndex] = useState(0);
  const result = calculate(a);
  const locked = a.status === "completed";
  const group = a.model.characteristics[index];
  const update = (patch: Partial<Assessment>) => {
    if (!locked)
      onChange({ ...a, ...patch, updatedAt: new Date().toISOString() });
  };
  const answer = (id: string, value: Answer) =>
    update({ answers: { ...a.answers, [id]: value } });
  const tabs = [
    { id: "passport" as const, label: "Паспорт продукта", icon: FileText },
    {
      id: "questions" as const,
      label: "Оценка характеристик",
      icon: ClipboardCheck,
    },
    { id: "results" as const, label: "Результаты", icon: BarChart3 },
  ];
  return (
    <>
      <button className="back-link no-print" onClick={onBack}>
        <ArrowLeft size={16} />
        Все оценки
      </button>
      <div className="page-heading compact no-print">
        <div>
          <div className="title-line">
            <h1>{a.name || "Новая оценка"}</h1>
            <Status completed={locked} demo={a.demo} />
          </div>
          <p>
            {a.model.name} · версия {a.model.version} · шкала 1–10
          </p>
        </div>
        {locked ? (
          <button className="button" onClick={onCopy}>
            Создать ревизию
          </button>
        ) : (
          <button className="button primary" onClick={() => setTab("results")}>
            Посмотреть результат <ArrowUpRightIcon />
          </button>
        )}
      </div>
      {a.demo && (
        <div className="notice no-print">
          Это демонстрационный пример с вымышленными результатами. Создайте
          новую оценку для своего продукта.
        </div>
      )}
      {locked && tab !== "results" && (
        <div className="notice no-print">
          <LockKeyhole size={17} />
          Оценка завершена. Для изменений создайте новую ревизию.
        </div>
      )}
      <div
        className="workspace-tabs no-print"
        role="tablist"
        aria-label="Разделы оценки"
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>
      {tab === "passport" && (
        <section className="passport-panel">
          <div className="section-intro">
            <h2>Контекст имеет значение</h2>
            <p>
              Зафиксируйте, какой продукт и в каких условиях оценивается.
              <br />
              Это поможет воспроизвести результат и сравнить версии.
            </p>
          </div>
          <div className="form-grid">
            <Field label="Название продукта *">
              <input
                maxLength={200}
                value={a.name}
                onChange={(e) => update({ name: e.target.value })}
                disabled={locked}
                placeholder="Например, корпоративный портал"
              />
            </Field>
            <Field label="Версия продукта *">
              <input
                maxLength={200}
                value={a.productVersion}
                onChange={(e) => update({ productVersion: e.target.value })}
                disabled={locked}
                placeholder="Например, 2.4.0"
              />
            </Field>
            <Field label="Эксперт *">
              <input
                maxLength={200}
                value={a.expert}
                onChange={(e) => update({ expert: e.target.value })}
                disabled={locked}
                placeholder="Имя и фамилия"
              />
            </Field>
            <Field label="Среда оценки">
              <input
                maxLength={1000}
                value={a.environment}
                onChange={(e) => update({ environment: e.target.value })}
                disabled={locked}
                placeholder="Окружение, платформа, нагрузка"
              />
            </Field>
            <div className="span-two">
              <Field label="Цель и границы оценки">
                <textarea
                  maxLength={10000}
                  value={a.purpose}
                  onChange={(e) => update({ purpose: e.target.value })}
                  disabled={locked}
                  placeholder="Какие сценарии проверяем и какое решение хотим принять?"
                  rows={3}
                />
              </Field>
            </div>
          </div>
          <div className="form-footer">
            <span className="muted">* Обязательно для завершения оценки</span>
            <button
              className="button primary"
              onClick={() => setTab("questions")}
            >
              Перейти к вопросам <ArrowRight size={17} />
            </button>
          </div>
        </section>
      )}
      {tab === "questions" && (
        <div className="evaluation-layout">
          <aside className="characteristics-nav">
            <div className="section-label">
              Характеристики <span>09</span>
            </div>
            {a.model.characteristics.map((c, i) => (
              <button
                key={c.id}
                className={i === index ? "active" : ""}
                onClick={() => setIndex(i)}
                aria-current={i === index ? "step" : undefined}
              >
                <span
                  className={`step-number ${result.groups[i].complete ? "done" : ""}`}
                >
                  {result.groups[i].complete ? (
                    <Check size={14} />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <span className="characteristic-label">
                  {c.name}
                  <small>
                    {result.groups[i].answered + result.groups[i].excluded} /{" "}
                    {c.questions.length} вопросов
                  </small>
                </span>
                <span className="nav-score">
                  {formatNumber(result.groups[i].score, 1)}
                </span>
              </button>
            ))}
            <div className="sidebar-progress">
              <span>
                Общий прогресс <b>{Math.round(result.progress)}%</b>
              </span>
              <Progress value={result.progress} />
              <small>
                {result.answered} оценено · {result.excluded} исключено
              </small>
            </div>
          </aside>
          <div className="question-area">
            <div className="characteristic-heading">
              <div>
                <span className="section-count">
                  Характеристика {String(index + 1).padStart(2, "0")} из 09
                </span>
                <h2>{group.name}</h2>
                <p>{group.description}</p>
              </div>
              <div className="weight-label">
                Вес в рейтинге
                <strong>
                  {formatNumber(group.weight)}
                  <small>%</small>
                </strong>
              </div>
            </div>
            <div className="scale-note">
              <CircleHelp size={17} />
              <span>
                1 — минимальный уровень, 10 — полное выполнение. Оценивайте по
                результатам проверки.
              </span>
            </div>
            {group.questions.map((q, i) => (
              <QuestionCard
                key={q.id}
                question={q}
                number={i + 1}
                answer={a.answers[q.id] ?? missingAnswer}
                disabled={locked}
                onChange={(value) => answer(q.id, value)}
              />
            ))}
            <div className="question-footer">
              <button
                className="button"
                disabled={index === 0}
                onClick={() => {
                  setIndex(index - 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <ArrowLeft size={16} />
                Назад
              </button>
              <span>
                {formatNumber(result.groups[index].score)}{" "}
                <small> / 10 по характеристике</small>
              </span>
              <button
                className="button primary"
                onClick={() => {
                  if (index < 8) setIndex(index + 1);
                  else setTab("results");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {index < 8 ? "Далее" : "К результатам"}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
      {tab === "results" && (
        <Results
          assessment={a}
          onFinalize={onFinalize}
          onFix={() => setTab(result.pending ? "questions" : "passport")}
        />
      )}
    </>
  );
}

function ArrowUpRightIcon() {
  return <ArrowRight size={17} />;
}

function QuestionCard({
  question: q,
  number,
  answer,
  disabled,
  onChange,
}: {
  question: Question;
  number: number;
  answer: Answer;
  disabled: boolean;
  onChange: (a: Answer) => void;
}) {
  const [showScale, setShowScale] = useState(false);
  return (
    <article
      className={`question-card ${answer.status === "answered" ? "has-answer" : ""}`}
    >
      <div className="question-meta">
        <span>
          {String(number).padStart(2, "0")} <i />
          {q.subcharacteristic}
        </span>
        <span>
          Вес {formatNumber(q.weight)}%
          {q.critical && (
            <b className="critical-label"> · порог {q.threshold}</b>
          )}
        </span>
      </div>
      <h3>{q.title}</h3>
      <p className="evidence">{q.evidence}</p>
      <div
        className="score-buttons"
        role="group"
        aria-label={`Балл: ${q.subcharacteristic}`}
      >
        {SCALE.map((description, i) => (
          <button
            type="button"
            key={i}
            disabled={disabled}
            aria-pressed={
              answer.status === "answered" && answer.score === i + 1
            }
            title={`${i + 1} — ${description}`}
            onClick={() =>
              onChange({ ...answer, status: "answered", score: i + 1 })
            }
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="score-captions">
        <span>Минимальный уровень</span>
        <span>Полное выполнение</span>
      </div>
      {answer.status === "answered" && (
        <p className="selected-description">
          <CheckCircle2 size={15} />
          {SCALE[(answer.score ?? 1) - 1]}
        </p>
      )}
      <div className="question-options">
        <label>
          <input
            type="checkbox"
            checked={answer.status === "unknown"}
            disabled={disabled}
            onChange={(e) =>
              onChange({
                ...answer,
                status: e.target.checked ? "unknown" : "missing",
                score: null,
              })
            }
          />
          Пока неизвестно
        </label>
        {q.allowNA && (
          <label>
            <input
              type="checkbox"
              checked={answer.status === "not_applicable"}
              disabled={disabled}
              onChange={(e) =>
                onChange({
                  ...answer,
                  status: e.target.checked ? "not_applicable" : "missing",
                  score: null,
                })
              }
            />
            Не применимо
          </label>
        )}
        <button
          className="text-button"
          onClick={() => setShowScale(!showScale)}
          aria-expanded={showScale}
        >
          Критерии баллов
        </button>
        {!disabled && answer.status !== "missing" && (
          <button
            className="text-button"
            onClick={() =>
              onChange({ ...answer, status: "missing", score: null })
            }
          >
            Сбросить
          </button>
        )}
      </div>
      {showScale && (
        <ol className="scale-details">
          {SCALE.map((item, i) => (
            <li key={i}>
              <b>{i + 1}</b>
              {item}
            </li>
          ))}
        </ol>
      )}
      <label className="comment-field">
        <span>
          {answer.status === "not_applicable"
            ? "Обоснование исключения *"
            : "Комментарий и подтверждение"}
        </span>
        <textarea
          rows={2}
          disabled={disabled}
          maxLength={10000}
          value={answer.comment}
          onChange={(e) => onChange({ ...answer, comment: e.target.value })}
          placeholder={
            answer.status === "not_applicable"
              ? "Почему этот вопрос не относится к продукту?"
              : "Результат теста, наблюдение или ссылка на документ"
          }
          aria-invalid={
            answer.status === "not_applicable" && !answer.comment.trim()
          }
        />
      </label>
    </article>
  );
}
