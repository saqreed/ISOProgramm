import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Plus,
  RotateCcw,
  Trash2,
  BookOpen,
  LockKeyhole,
} from "lucide-react";
import { clone } from "../domain/model";
import { formatNumber, isHundred, modelErrors, sum } from "../domain/calculate";
import type { Model, Question } from "../domain/types";
import { Field } from "./ui";

export function Methodology({
  models,
  draft,
  onDraft,
  onPublish,
  onDiscard,
}: {
  models: Model[];
  draft: Model | null;
  onDraft: (m: Model) => void;
  onPublish: () => void;
  onDiscard: () => void;
}) {
  const [selectedVersion, setSelectedVersion] = useState(models.at(-1)!.id);
  const [index, setIndex] = useState(0);
  const selected =
    models.find((m) => m.id === selectedVersion) ?? models.at(-1)!;
  const model = draft ?? selected;
  const group = model.characteristics[index];
  const errors = modelErrors(model);
  const updateGroup = (patch: Partial<typeof group>) => {
    if (draft)
      onDraft({
        ...draft,
        characteristics: draft.characteristics.map((c, i) =>
          i === index ? { ...c, ...patch } : c,
        ),
      });
  };
  const updateQuestion = (id: string, patch: Partial<Question>) =>
    updateGroup({
      questions: group.questions.map((q) =>
        q.id === id ? { ...q, ...patch } : q,
      ),
    });
  const startDraft = () => {
    const copy = clone(selected);
    copy.id = crypto.randomUUID();
    copy.version = Math.max(...models.map((m) => m.version)) + 1;
    onDraft(copy);
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Методика оценки</h1>
          <p>Настройте вопросы и важность характеристик под свой продукт.</p>
        </div>
        {!draft && (
          <button className="button primary" onClick={startDraft}>
            <Copy size={17} />
            Создать новую версию
          </button>
        )}
      </div>
      <div className="method-info">
        <BookOpen size={22} />
        <p>
          <strong>ISO/IEC 25010:2023</strong> задаёт структуру характеристик.
          Вопросы, шкала и веса — настраиваемая экспертная методика. Базовый
          профиль содержит 40 авторских вопросов; равные веса — отправная точка.
        </p>
      </div>
      <div className="method-topbar">
        {draft ? (
          <Field label={`Редактирование версии ${draft.version}`}>
            <input
              aria-label="Название методики"
              maxLength={200}
              value={draft.name}
              onChange={(e) => onDraft({ ...draft, name: e.target.value })}
            />
          </Field>
        ) : (
          <Field label="Опубликованная версия">
            <select
              value={selectedVersion}
              onChange={(e) => setSelectedVersion(e.target.value)}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · v{m.version}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="method-locked">
          {draft ? (
            <>
              <span className="live-dot" />
              Черновик сохраняется автоматически
            </>
          ) : (
            <>
              <LockKeyhole size={16} />
              Существующие оценки сохраняют свою методику
            </>
          )}
        </div>
      </div>
      <section className="weights-panel">
        <div className="section-heading">
          <div>
            <h2>Веса характеристик</h2>
            <p>
              Сумма должна составлять 100%. Веса вопросов задаются отдельно
              внутри каждой характеристики.
            </p>
          </div>
          <div
            className={`weight-total ${isHundred(sum(model.characteristics.map((c) => c.weight))) ? "valid" : "invalid"}`}
          >
            Σ {formatNumber(sum(model.characteristics.map((c) => c.weight)))}%
          </div>
        </div>
        <div className="weight-grid">
          {model.characteristics.map((c, i) => (
            <label key={c.id}>
              <span>
                <small>{String(i + 1).padStart(2, "0")}</small>
                {c.name}
              </span>
              <div>
                <input
                  aria-label={`Вес: ${c.name}`}
                  type="number"
                  min="0.01"
                  max="100"
                  step="any"
                  disabled={!draft}
                  value={Number(c.weight.toFixed(6))}
                  onChange={(e) =>
                    onDraft({
                      ...model,
                      characteristics: model.characteristics.map((item) =>
                        item.id === c.id
                          ? {
                              ...item,
                              weight: Math.max(
                                0,
                                Math.min(100, Number(e.target.value)),
                              ),
                            }
                          : item,
                      ),
                    })
                  }
                />
                <span>%</span>
              </div>
            </label>
          ))}
        </div>
        {draft && (
          <button
            className="text-button"
            onClick={() =>
              onDraft({
                ...draft,
                characteristics: draft.characteristics.map((c) => ({
                  ...c,
                  weight: 100 / 9,
                })),
              })
            }
          >
            <RotateCcw size={14} />
            Распределить поровну
          </button>
        )}
      </section>
      <section className="method-questions">
        <div className="section-heading">
          <div>
            <h2>Вопросы и критерии</h2>
            <p>Баллы 1–10. Больший балл всегда означает лучшее выполнение.</p>
          </div>
          <select
            aria-label="Характеристика для редактирования"
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {model.characteristics.map((c, i) => (
              <option value={i} key={c.id}>
                {String(i + 1).padStart(2, "0")} · {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="question-group-summary">
          <span>{group.questions.length} вопросов</span>
          <span
            className={
              isHundred(sum(group.questions.map((q) => q.weight)))
                ? "text-green"
                : "text-red"
            }
          >
            Сумма весов:{" "}
            {formatNumber(sum(group.questions.map((q) => q.weight)))}%
          </span>
          {draft && (
            <button
              className="text-button"
              onClick={() =>
                updateGroup({
                  questions: group.questions.map((q) => ({
                    ...q,
                    weight: 100 / group.questions.length,
                  })),
                })
              }
            >
              Распределить поровну
            </button>
          )}
        </div>
        {group.questions.map((q, i) => (
          <div className="method-question" key={q.id}>
            <div className="method-question-number">
              {String(i + 1).padStart(2, "0")}
            </div>
            <div className="method-question-fields">
              <div className="form-grid">
                <Field label="Подхарактеристика">
                  <input
                    disabled={!draft}
                    maxLength={200}
                    value={q.subcharacteristic}
                    onChange={(e) =>
                      updateQuestion(q.id, {
                        subcharacteristic: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Вес вопроса, %">
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    max="100"
                    disabled={!draft}
                    value={Number(q.weight.toFixed(6))}
                    onChange={(e) =>
                      updateQuestion(q.id, {
                        weight: Math.max(
                          0,
                          Math.min(100, Number(e.target.value)),
                        ),
                      })
                    }
                  />
                </Field>
              </div>
              <Field label="Вопрос">
                <textarea
                  rows={2}
                  disabled={!draft}
                  value={q.title}
                  maxLength={10000}
                  onChange={(e) =>
                    updateQuestion(q.id, { title: e.target.value })
                  }
                />
              </Field>
              <Field label="Как проверить / ожидаемое подтверждение">
                <textarea
                  rows={2}
                  disabled={!draft}
                  value={q.evidence}
                  maxLength={10000}
                  onChange={(e) =>
                    updateQuestion(q.id, { evidence: e.target.value })
                  }
                />
              </Field>
              <div className="method-question-options">
                <label>
                  <input
                    type="checkbox"
                    disabled={!draft}
                    checked={q.allowNA}
                    onChange={(e) =>
                      updateQuestion(q.id, { allowNA: e.target.checked })
                    }
                  />
                  Разрешить «не применимо»
                </label>
                <label>
                  <input
                    type="checkbox"
                    disabled={!draft}
                    checked={q.critical}
                    onChange={(e) =>
                      updateQuestion(q.id, { critical: e.target.checked })
                    }
                  />
                  Критический вопрос
                </label>
                {q.critical && (
                  <label>
                    Порог{" "}
                    <input
                      className="threshold-input"
                      aria-label={`Порог: ${q.subcharacteristic}`}
                      type="number"
                      min="1"
                      max="10"
                      disabled={!draft}
                      value={q.threshold}
                      onChange={(e) =>
                        updateQuestion(q.id, {
                          threshold: Math.max(
                            1,
                            Math.min(10, Math.round(Number(e.target.value))),
                          ),
                        })
                      }
                    />
                  </label>
                )}
                {draft && (
                  <button
                    className="icon-button danger-hover"
                    disabled={group.questions.length === 1}
                    aria-label={`Удалить вопрос ${i + 1}`}
                    onClick={() =>
                      updateGroup({
                        questions: group.questions.filter(
                          (item) => item.id !== q.id,
                        ),
                      })
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {draft && (
          <button
            className="button"
            disabled={group.questions.length >= 100}
            onClick={() =>
              updateGroup({
                questions: [
                  ...group.questions,
                  {
                    id: crypto.randomUUID(),
                    title: "",
                    subcharacteristic: "",
                    evidence: "",
                    weight: 1,
                    allowNA: true,
                    critical: false,
                    threshold: 5,
                  },
                ],
              })
            }
          >
            <Plus size={17} />
            Добавить вопрос
          </button>
        )}
      </section>
      {draft && (
        <div className="publish-panel">
          <div>
            {errors.length ? (
              <>
                <h3>Проверьте методику перед публикацией</h3>
                <ul>
                  {errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <h3>
                  <CheckCircle2 size={18} />
                  Методика готова к публикации
                </h3>
                <p>
                  Новая версия будет доступна при создании оценки. Старые
                  результаты останутся прежними.
                </p>
              </>
            )}
          </div>
          <div className="button-row">
            <button className="button" onClick={onDiscard}>
              Отменить изменения
            </button>
            <button
              className="button primary"
              disabled={errors.length > 0}
              onClick={onPublish}
            >
              Опубликовать v{draft.version}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
