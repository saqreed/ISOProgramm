import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { downloadFile } from "../domain/export";
import { MAX_SAMPLE_SIZE, MAX_SAMPLE_TEXT } from "../domain/practice";
import {
  emptyProfile,
  evaluateProfile,
  restoreProfile,
  sampleProfile,
  type MeasureId,
  type Requirement,
} from "../domain/requirements";
import { DelayCharts, measurement } from "./PracticeCharts";

const storageKey = "kvalitet-sq-requirements-v1";
const reportUrl = `${import.meta.env.BASE_URL}reports/iso-quality-calculator.docx`;
const statusText = {
  passed: "Выполнен",
  failed: "Не выполнен",
  pending: "Нет подтверждения",
  excluded: "Вне профиля",
};
const scopeText = {
  required: "Обязательный",
  informational: "Справочный",
  excluded: "Вне профиля",
};
const format = (value: number | null, unit: string) =>
  value === null ? "—" : `${measurement(value)} ${unit}`;

export function Requirements() {
  const [profile, setProfile] = useState(() => {
    try {
      return restoreProfile(localStorage.getItem(storageKey));
    } catch {
      return emptyProfile();
    }
  });
  const [storageError, setStorageError] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const result = useMemo(() => evaluateProfile(profile), [profile]);
  const updateRule = (id: MeasureId, change: Partial<Requirement>) =>
    setProfile((p) => ({
      ...p,
      rules: { ...p.rules, [id]: { ...p.rules[id], ...change } },
    }));
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [profile]);
  const loadSample = () => {
    if (
      JSON.stringify(profile) !== JSON.stringify(emptyProfile()) &&
      !window.confirm("Заменить текущий черновик учебным примером?")
    )
      return;
    setUploadError("");
    setProfile(sampleProfile());
  };
  const save = () =>
    downloadFile(
      "sq-evaluation.json",
      JSON.stringify(
        {
          format: 1,
          references: [
            "ISO/IEC 25010:2023",
            "ISO/IEC 25023:2016",
            "ISO/IEC 25040:2024",
          ],
          input: profile,
          result,
        },
        null,
        2,
      ),
      "application/json",
    );

  return (
    <div className="practice-page requirements-page">
      <header className="page-heading">
        <div>
          <h1>Оценка качества по требованиям</h1>
          <p>
            Измерьте свойства продукта и сопоставьте результаты с согласованными
            порогами.
          </p>
        </div>
        <a className="button" href={reportUrl} download>
          <FileText size={16} />
          Отчёт Word
        </a>
      </header>
      <div className="practice-actions">
        <button className="button" onClick={loadSample}>
          Загрузить пример SQuaRE
        </button>
        <button className="button" onClick={save}>
          <Download size={15} />
          Скачать оценку JSON
        </button>
      </div>
      {storageError && (
        <p role="status" className="practice-alert">
          Не удалось сохранить черновик в браузере. Скачайте оценку в JSON.
        </p>
      )}
      <section
        className="practice-panel requirement-summary"
        aria-labelledby="requirement-summary-title"
      >
        <h2 id="requirement-summary-title">{result.decision}</h2>
        <dl className="practice-stats" aria-label="Обязательные требования">
          <div>
            <dt>Выполнено</dt>
            <dd>{result.passed}</dd>
          </div>
          <div>
            <dt>Нарушено</dt>
            <dd>{result.failed}</dd>
          </div>
          <div>
            <dt>Нужно подтвердить</dt>
            <dd>{result.pending}</dd>
          </div>
        </dl>
        <p className="practice-note">
          Положительное решение требует заполненного паспорта и выполнения всех
          обязательных критериев. Справочные меры поясняют результат. Для
          исключений нужно обоснование.
        </p>
        {result.unjustified > 0 && (
          <p className="practice-alert">
            Исключения без обоснования: {result.unjustified}.
          </p>
        )}
      </section>

      <section
        className="practice-panel"
        aria-labelledby="requirement-context-title"
      >
        <h2 id="requirement-context-title">Паспорт оценки</h2>
        <div className="practice-fields two">
          <label className="field">
            <span>Продукт и версия</span>
            <input
              maxLength={200}
              value={profile.product}
              onChange={(e) =>
                setProfile((p) => ({ ...p, product: e.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Область оценки и условия испытаний</span>
            <textarea
              maxLength={2000}
              rows={3}
              value={profile.context}
              onChange={(e) =>
                setProfile((p) => ({ ...p, context: e.target.value }))
              }
              placeholder="Версия требований, среда, нагрузка, период"
            />
          </label>
        </div>
        <p className="practice-note">
          ISO/IEC 25010:2023 задаёт характеристики, ISO/IEC 25023:2016 — функции
          измерения, ISO/IEC 25040:2024 — рамку оценки. Пороги и обязательность
          задаёт заказчик или команда проекта.
        </p>
      </section>

      <section
        className="practice-panel"
        aria-labelledby="requirement-measures-title"
      >
        <h2 id="requirement-measures-title">Меры и критерии</h2>
        <p>
          Укажите пороги и источники данных. Для долей порог вводится в
          процентах, для времени — в миллисекундах.
        </p>
        <div className="requirements-table table-scroll">
          <table className="practice-examples">
            <thead>
              <tr>
                <th scope="col">Мера</th>
                <th scope="col">Измерено</th>
                <th scope="col">Порог</th>
                <th scope="col">Статус</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <a
                      href={`#measure-${row.id}`}
                      onClick={() => {
                        const details = document.getElementById(
                          `measure-${row.id}`,
                        );
                        if (details instanceof HTMLDetailsElement)
                          details.open = true;
                      }}
                    >
                      {row.id}
                    </a>{" "}
                    <span>{row.label}</span>
                  </th>
                  <td>{format(row.value, row.unit)}</td>
                  <td>
                    {row.threshold === null
                      ? "—"
                      : `${row.time ? "≤" : "≥"} ${format(row.threshold, row.unit)}`}
                  </td>
                  <td>
                    <span className={`requirement-status ${row.status}`}>
                      {statusText[row.status]}
                    </span>
                    <small className="requirement-scope">
                      {scopeText[row.scope]}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {result.rows.map((row) => {
          const rule = profile.rules[row.id];
          return (
            <details
              id={`measure-${row.id}`}
              key={row.id}
              className="requirement-card"
            >
              <summary>
                <span>
                  <strong>{row.label}</strong>
                  <small>
                    {row.characteristic} · {row.id} · {row.source}
                  </small>
                </span>
                <span className={`requirement-status ${row.status}`}>
                  {statusText[row.status]}
                </span>
              </summary>
              <div className="requirement-card-content">
                <p>
                  <strong>Формула</strong> {row.formula}
                  {!row.time &&
                    ". Значение доли в таблице показано в процентах."}
                </p>
                <div className="practice-fields two">
                  <label className="field">
                    <span>Роль критерия</span>
                    <select
                      aria-label={`Роль критерия — ${row.id}`}
                      value={rule.scope}
                      onChange={(e) =>
                        updateRule(row.id, {
                          scope: e.target.value as Requirement["scope"],
                        })
                      }
                    >
                      {Object.entries(scopeText).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>
                      {rule.scope === "excluded"
                        ? "Обоснование исключения"
                        : "Источник и подтверждение"}
                    </span>
                    <input
                      aria-label={`Подтверждение — ${row.id}`}
                      maxLength={500}
                      value={rule.evidence}
                      onChange={(e) =>
                        updateRule(row.id, { evidence: e.target.value })
                      }
                      placeholder="Номер протокола, журнал, условия"
                    />
                  </label>
                  {rule.scope !== "excluded" && (
                    <>
                      {[
                        ["a", row.aLabel],
                        ["b", row.bLabel],
                      ].map(
                        ([key, label]) =>
                          label && (
                            <label className="field" key={key}>
                              <span>{label}</span>
                              <input
                                aria-label={`${label} — ${row.id}`}
                                type="text"
                                inputMode={
                                  row.kind === "availability"
                                    ? "decimal"
                                    : "numeric"
                                }
                                maxLength={24}
                                value={rule[key as "a" | "b"]}
                                onChange={(e) =>
                                  updateRule(row.id, { [key]: e.target.value })
                                }
                              />
                            </label>
                          ),
                      )}
                      <label className="field">
                        <span>
                          {row.time ? "Максимум" : "Минимум"}, {row.unit}
                        </span>
                        <input
                          aria-label={`Порог — ${row.id}`}
                          maxLength={24}
                          inputMode="decimal"
                          value={rule.limit}
                          onChange={(e) =>
                            updateRule(row.id, { limit: e.target.value })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
                {row.time && rule.scope !== "excluded" && (
                  <p>
                    <a href="#requirement-delays-title">
                      Перейти к ряду задержек
                    </a>
                  </p>
                )}
                {rule.scope !== "excluded" &&
                  !row.time &&
                  (rule.a || rule.b) &&
                  row.value === null && (
                    <p className="practice-alert">
                      Проверьте ввод. Должно выполняться 0 ≤ A ≤ B при B &gt; 0.
                      Для количества объектов нужны целые числа.
                    </p>
                  )}
                {rule.scope !== "excluded" &&
                  rule.limit &&
                  row.threshold === null && (
                    <p className="practice-alert">
                      Укажите допустимый порог в единицах меры.
                    </p>
                  )}
              </div>
            </details>
          );
        })}
      </section>

      <section
        className="practice-panel"
        aria-labelledby="requirement-delays-title"
      >
        <h2 id="requirement-delays-title">Замеры отклика и распределение</h2>
        <label className="field">
          <span>Задержки успешных операций, мс</span>
          <textarea
            rows={4}
            value={profile.delays}
            maxLength={MAX_SAMPLE_TEXT}
            aria-invalid={Boolean(result.inputError)}
            onChange={(e) =>
              setProfile((p) => ({ ...p, delays: e.target.value }))
            }
          />
        </label>
        <div className="practice-actions">
          <label className="button practice-upload">
            <Upload size={15} />
            Загрузить CSV или TXT
            <input
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              aria-label="Загрузить замеры CSV или TXT"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > MAX_SAMPLE_TEXT) {
                  setUploadError("Файл превышает 300 КБ.");
                  return;
                }
                try {
                  const delays = await file.text();
                  setProfile((p) => ({ ...p, delays }));
                  setUploadError("");
                } catch {
                  setUploadError("Не удалось прочитать файл.");
                }
              }}
            />
          </label>
          <p className="practice-note">
            До {measurement(MAX_SAMPLE_SIZE)} замеров. Один столбец, десятичная
            точка или запятая.
          </p>
        </div>
        {(uploadError || result.inputError) && (
          <p className="practice-alert" role="alert">
            {uploadError || result.inputError}
          </p>
        )}
        {result.delays && (
          <>
            <dl className="practice-stats" aria-label="Статистика отклика">
              {[
                ["Среднее", result.delays.avg],
                ["P50", result.delays.p50.value],
                ["P90", result.delays.p90.value],
                ["P95", result.delays.p95.value],
                ["P99", result.delays.p99.value],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{format(Number(value), "мс")}</dd>
                </div>
              ))}
            </dl>
            <p className="practice-note">
              P95 вычисляется методом ближайшего ранга из первой работы. Для{" "}
              {result.delays.count} замеров используется позиция{" "}
              {result.delays.p95.rank}.
            </p>
            <DelayCharts
              sorted={result.delays.sorted}
              p95={result.delays.p95.value}
            />
          </>
        )}
      </section>
    </div>
  );
}
