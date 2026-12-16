import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { downloadFile } from "../domain/export";
import {
  calculatePractice,
  MAX_SAMPLE_SIZE,
  MAX_SAMPLE_TEXT,
  newPracticeInput,
  practiceExample,
  ratioIndicators,
  reliabilityModel,
  sensitivity,
  type PracticeInput,
} from "../domain/practice";
import { DelayCharts, measurement, ReliabilityChart } from "./PracticeCharts";
import { TimeSlices } from "./TimeSlices";
import { checkpoints, operations, validSeries } from "../domain/loadProfile";
import { QualityDynamics } from "./QualityDynamics";

const storageKey = "kvalitet-practice-v1";
const reportUrl = `${import.meta.env.BASE_URL}reports/iso-quality-calculator.docx`;
const examples = (["A", "B", "C"] as const).map((variant) => {
  const input = practiceExample(variant);
  return { variant, result: calculatePractice(input) };
});

function readDraft(): PracticeInput {
  const defaults = newPracticeInput();
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw || raw.length > MAX_SAMPLE_TEXT + 16_000) return defaults;
    const saved = JSON.parse(raw);
    for (const [key, value] of Object.entries(defaults)) {
      if (typeof value === "string" && typeof saved[key] === "string") {
        Object.assign(defaults, {
          [key]: saved[key].slice(0, key === "delays" ? MAX_SAMPLE_TEXT : 1000),
        });
      }
    }
    for (const { id } of operations) {
      const row = saved.loadProfile?.[id];
      if (validSeries(row)) defaults.loadProfile[id] = row;
    }
    defaults.loadTransition = saved.loadTransition === "step" ? "step" : "smooth";
    defaults.omitSafety = saved.omitSafety === true;
    for (const id of Object.keys(
      defaults.weights,
    ) as (keyof PracticeInput["weights"])[]) {
      if (typeof saved.weights?.[id] === "string")
        defaults.weights[id] = saved.weights[id].slice(0, 24);
    }
    for (const id of Object.keys(defaults.counts)) {
      const { passed, total } = saved.counts?.[id] ?? {};
      if (typeof passed === "string" && typeof total === "string")
        defaults.counts[id] = {
          passed: passed.slice(0, 24),
          total: total.slice(0, 24),
        };
    }
  } catch {
    return defaults;
  }
  return defaults;
}

function NumericField({
  label,
  value,
  onChange,
  integer = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  integer?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="text"
        inputMode={integer ? "numeric" : "decimal"}
        value={value}
        maxLength={24}
        placeholder="—"
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

const show = (value: number | null, suffix = "") =>
  value === null ? "—" : `${measurement(value)}${suffix}`;
const qualityFormat = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});
const score = (value: number | null) =>
  value === null ? "—" : qualityFormat.format(value);
const percent = (value: number | null) =>
  show(value === null ? null : value * 100, " %");
const gateLabel = (value: boolean | null) =>
  value === null
    ? "Нет данных или неверный ввод"
    : value
      ? "Выполнен"
      : "Нарушен";

export function Practice() {
  const [input, setInput] = useState(readDraft);
  const [uploadError, setUploadError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const result = useMemo(() => calculatePractice(input), [input]);
  const reliability = reliabilityModel(input);
  const scenarios = sensitivity(input, result);
  const delays = result.delays;
  const change = <K extends keyof PracticeInput>(
    key: K,
    value: PracticeInput[K],
  ) => setInput((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(input));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [input]);

  useEffect(() => {
    if (window.location.hash === "#time-slices") {
      document.getElementById("time-slices")?.scrollIntoView();
    }
  }, []);

  const replace = (next: PracticeInput) => {
    if (
      JSON.stringify(input) !== JSON.stringify(newPracticeInput()) &&
      !window.confirm("Заменить текущие данные в практической модели?")
    )
      return;
    setUploadError("");
    setInput(next);
  };
  const download = () => {
    const { delays, ...summary } = result;
    downloadFile(
      "iso-quality-measurements.json",
      JSON.stringify(
        {
          format: 1,
          percentileMethod: "nearest-rank",
          loadFractions: checkpoints,
          loadSeries: operations.map(({ id, name, values }) => ({
            id,
            name,
            values: input.loadProfile[id] ?? values,
            source: input.loadProfile[id] ? "user" : "example",
          })),
          latencyUnit: "ms",
          input,
          summary: { ...summary, delays },
          reliability: reliability && {
            steady: reliability.steady,
            end: reliability.end,
            stationaryDowntimeHours: reliability.downtime,
          },
          sensitivity: scenarios,
        },
        null,
        2,
      ),
      "application/json",
    );
  };

  return (
    <div className="practice-page">
      <div className="page-heading">
        <div>
          <h1>Расчёт по практической работе</h1>
          <p>
            Учебная модель первой работы с заданными весами, баллом Q и
            прогнозом надёжности.
          </p>
        </div>
        <a className="button" href={reportUrl} download>
          <FileText size={16} />
          Отчёт Word
        </a>
      </div>
      <div className="practice-actions">
        {examples.map(({ variant }) => (
          <button
            type="button"
            className="button"
            key={variant}
            onClick={() => replace(practiceExample(variant))}
          >
            Загрузить вариант {variant}
          </button>
        ))}
        <button
          type="button"
          className="button"
          onClick={() => replace(newPracticeInput())}
        >
          Очистить ввод
        </button>
        <button type="button" className="button" onClick={download}>
          <Download size={15} />
          Скачать расчёт JSON
        </button>
      </div>
      <nav
        className="practice-actions practice-jumps"
        aria-label="Разделы расчёта"
      >
        <a href="#practice-latency-title">Процентили</a>
        <a href="#practice-quality-title">Оценка Q</a>
        <a href="#quality-dynamics-title">История замеров</a>
        <a href="#practice-reliability-title">Прогноз</a>
        <a href="#time-slices">Лепестковая диаграмма</a>
      </nav>
      {storageError && (
        <p role="status" className="practice-alert">
          Черновик не удалось сохранить в браузере. Скачайте его в JSON.
        </p>
      )}

      <section
        className="practice-panel"
        aria-labelledby="practice-input-title"
      >
        <h2 id="practice-input-title">Исходные данные</h2>
        <div className="practice-fields two">
          <label className="field">
            <span>Продукт и версия</span>
            <input
              value={input.title}
              maxLength={200}
              onChange={(e) => change("title", e.target.value)}
              placeholder="Название или вариант"
            />
          </label>
          <label className="field">
            <span>Контекст и условия испытаний</span>
            <textarea
              rows={2}
              value={input.context}
              maxLength={1000}
              onChange={(e) => change("context", e.target.value)}
              placeholder="Сценарий, стенд, нагрузка, период"
            />
          </label>
        </div>
        <div className="practice-latency-input">
          <label className="field">
            <span>Задержки успешных операций, мс</span>
            <textarea
              rows={5}
              value={input.delays}
              maxLength={MAX_SAMPLE_TEXT}
              onChange={(e) => change("delays", e.target.value)}
              placeholder={"100\n160,5\n240"}
              aria-invalid={result.error !== null}
              aria-describedby="delays-help"
            />
          </label>
          <div className="practice-actions">
            <label className="button practice-upload">
              <Upload size={15} />
              Загрузить CSV или TXT
              <input
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                aria-label="Загрузить CSV или TXT"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  if (file.size > MAX_SAMPLE_TEXT) {
                    setUploadError("Файл превышает 300 КБ.");
                    return;
                  }
                  try {
                    change("delays", await file.text());
                    setUploadError("");
                  } catch {
                    setUploadError("Не удалось прочитать файл.");
                  }
                }}
              />
            </label>
            <p id="delays-help">
              Один столбец, до {measurement(MAX_SAMPLE_SIZE)} значений.
              Разделители — перенос строки, пробел или точка с запятой. Дробные
              значения можно писать через точку или запятую.
            </p>
          </div>
          {(uploadError || result.error) && (
            <p className="practice-alert" role="alert">
              {uploadError || result.error}
            </p>
          )}
        </div>
        <div className="practice-fields">
          <NumericField
            label="Ошибки (без тайм-аутов)"
            value={input.errors}
            onChange={(v) => change("errors", v)}
            integer
          />
          <NumericField
            label="Тайм-ауты"
            value={input.timeouts}
            onChange={(v) => change("timeouts", v)}
            integer
          />
          <NumericField
            label="Целевой P95, мс"
            value={input.latencyTarget}
            onChange={(v) => change("latencyTarget", v)}
          />
          <NumericField
            label="Период наблюдения T, мин"
            value={input.elapsed}
            onChange={(v) => change("elapsed", v)}
          />
          <NumericField
            label="Объединённый простой D, мин"
            value={input.downtime}
            onChange={(v) => change("downtime", v)}
          />
          <NumericField
            label="Целевая доля простоя, %"
            value={input.downtimeTarget}
            onChange={(v) => change("downtimeTarget", v)}
          />
          <NumericField
            label="Минимум доступности, %"
            value={input.minAvailability}
            onChange={(v) => change("minAvailability", v)}
          />
          <NumericField
            label="Критические нарушения доступа"
            value={input.critical}
            onChange={(v) => change("critical", v)}
            integer
          />
          <NumericField
            label="Минимум Q (0–1)"
            value={input.minQuality}
            onChange={(v) => change("minQuality", v)}
          />
        </div>
        <p className="practice-note">
          Ошибки и тайм-ауты считаются отдельно от задержек. Суммарный простой D
          вводится после объединения пересекающихся интервалов недоступности.
        </p>
      </section>

      <section
        className="practice-panel"
        aria-labelledby="practice-latency-title"
      >
        <h2 id="practice-latency-title">Задержки и процентили</h2>
        {delays ? (
          <>
            <dl className="practice-stats" aria-label="Статистика задержек">
              {[
                ["P50", show(delays.p50.value, " мс")],
                ["P90", show(delays.p90.value, " мс")],
                ["P95", show(delays.p95.value, " мс")],
                ["P99", show(delays.p99.value, " мс")],
                ["Успешных замеров", show(delays.count)],
                ["Среднее", show(delays.avg, " мс")],
                ["Минимум", show(delays.min, " мс")],
                ["Максимум", show(delays.max, " мс")],
                ["Стандартное отклонение", show(delays.deviation, " мс")],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="practice-note">
              P95 = L(⌈95 × {delays.count} / 100⌉) = L({delays.p95.rank}) ={" "}
              <strong>{measurement(delays.p95.value)} мс</strong>. При малой
              выборке высокий процентиль может совпадать с максимумом.
            </p>
            <DelayCharts sorted={delays.sorted} p95={delays.p95.value} />
          </>
        ) : (
          <p>
            Добавьте хотя бы один числовой замер, чтобы увидеть статистику и
            графики.
          </p>
        )}
        <p className="practice-note">
          Доля ошибок и тайм-аутов: <strong>{percent(result.failures)}</strong>.
        </p>
        <details className="practice-formulas">
          <summary>Формулы статистики</summary>
          <ul>
            <li>
              Pₖ = L(⌈k × n / 100⌉). Ряд L отсортирован по возрастанию,
              индексация от 1. Интерполяции нет.
            </li>
            <li>
              Среднее x̄ = Σxᵢ / n. Выборочное отклонение s = √(Σ(xᵢ − x̄)² / (n −
              1)), при n ≥ 2.
            </li>
            <li>
              Доля неуспешных операций = (ошибки + тайм-ауты) / (успешные замеры
              + ошибки + тайм-ауты).
            </li>
          </ul>
        </details>
      </section>

      <section
        className="practice-panel"
        aria-labelledby="practice-quality-title"
      >
        <h2 id="practice-quality-title">
          Профиль качества и взвешенная оценка
        </h2>
        <p>
          Введите число пройденных и общее число проверок. Вес активных
          характеристик должен в сумме давать 100 %.
        </p>
        <label className="practice-check">
          <input
            type="checkbox"
            checked={input.omitSafety}
            onChange={(e) => change("omitSafety", e.target.checked)}
          />
          Исключить безопасность из расчётного профиля
        </label>
        {input.omitSafety && (
          <label className="field">
            <span>Обоснование исключения безопасности</span>
            <input
              value={input.safetyReason}
              maxLength={1000}
              onChange={(e) => change("safetyReason", e.target.value)}
            />
          </label>
        )}
        <div className="practice-profile">
          {result.profile.map(({ id, name, weight, score: value }) => {
            const ratio = ratioIndicators.some((item) => item.id === id);
            return (
              <div className="practice-indicator" key={id}>
                <div className="practice-indicator-name">
                  <strong>{name}</strong>
                  <small>
                    {ratio
                      ? "Доля успешных проверок"
                      : id === "performance"
                        ? `P95 ${show(delays?.p95.value ?? null, " мс")}`
                        : `Доступность ${percent(result.availability)}`}
                  </small>
                </div>
                {ratio &&
                  (["passed", "total"] as const).map((key) => (
                    <NumericField
                      key={key}
                      label={`${key === "passed" ? "Пройдено" : "Всего"} — ${name}`}
                      value={input.counts[id][key]}
                      onChange={(raw) =>
                        setInput((current) => ({
                          ...current,
                          counts: {
                            ...current.counts,
                            [id]: { ...current.counts[id], [key]: raw },
                          },
                        }))
                      }
                      integer
                    />
                  ))}
                {!ratio && <div className="practice-indicator-empty" />}
                <NumericField
                  label={`Вес, % — ${name}`}
                  value={input.weights[id]}
                  onChange={(raw) =>
                    setInput((current) => ({
                      ...current,
                      weights: { ...current.weights, [id]: raw },
                    }))
                  }
                />
                <div className="practice-indicator-score">
                  <span>Балл {score(value)}</span>
                  <progress
                    value={value ?? 0}
                    max={1}
                    aria-label={`Нормированный балл — ${name}`}
                  />
                  <small>
                    Вклад{" "}
                    {score(
                      value === null || weight === null
                        ? null
                        : (value * weight) / 100,
                    )}
                  </small>
                </div>
              </div>
            );
          })}
        </div>
        <p className={result.weightValid ? "practice-note" : "practice-alert"}>
          Сумма весов {show(result.weightSum, " %")}.{" "}
          {!result.weightValid &&
            "Укажите все веса от 0 до 100 и доведите сумму до 100 %."}
        </p>
        {!result.safetyValid && (
          <p className="practice-alert">
            Укажите, почему безопасность исключена из профиля.
          </p>
        )}
        <dl
          className="practice-stats practice-decision"
          aria-label="Решение о приёмке"
        >
          <div>
            <dt>Доступность A</dt>
            <dd>{percent(result.availability)}</dd>
          </div>
          <div>
            <dt>Доля простоя</dt>
            <dd>{percent(result.downtimeShare)}</dd>
          </div>
          <div>
            <dt>Интегральный балл Q</dt>
            <dd>{score(result.quality)}</dd>
          </div>
          <div>
            <dt>Обязательный признак G</dt>
            <dd>{show(result.gate)}</dd>
          </div>
          <div>
            <dt>Решение</dt>
            <dd>{result.decision}</dd>
          </div>
        </dl>
        {result.quality === null && (
          <p className="practice-note">
            Для Q нужны данные по всем активным характеристикам. Проверьте, что
            0 ≤ D ≤ T при T &gt; 0, а число пройденных проверок не превышает
            положительное общее число.
          </p>
        )}
        <p className="practice-note">
          Порог доступности — {gateLabel(result.availabilityGate)}. Ноль
          критических нарушений — {gateLabel(result.accessGate)}.
        </p>
        <details className="practice-formulas">
          <summary>Формулы качества и приёмки</summary>
          <ul>
            <li>
              Доли проверок f = n / N при N &gt; 0. Для этих долей цель τ = 1,
              нормированный балл min(1, f / τ) равен f.
            </li>
            <li>A = (T − D) / T. Доля простоя u = D / T = 1 − A.</li>
            <li>
              Для задержки и доли простоя s = min(1, τ / x) при x &gt; 0. При x
              = 0 балл равен 1.
            </li>
            <li>
              Q = Σ(wᵢ × sᵢ), где wᵢ — доля веса от 0 до 1. G = 1, если
              доступность не ниже минимума и критических нарушений нет. Приёмка
              требует G = 1 и Q ≥ Qₘᵢₙ.
            </li>
          </ul>
        </details>
      </section>

      <section
        className="practice-panel"
        aria-labelledby="practice-sensitivity-title"
      >
        <h2 id="practice-sensitivity-title">Чувствительность результата</h2>
        <div className="practice-fields">
          {(
            [
              ["transferFrom", "Откуда перенести вес"],
              ["transferTo", "Куда перенести вес"],
            ] as const
          ).map(([key, label]) => (
            <label className="field" key={key}>
              <span>{label}</span>
              <select
                value={input[key]}
                onChange={(e) => change(key, e.target.value)}
              >
                {result.profile.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <NumericField
            label="Перенос веса, процентные пункты"
            value={input.transferPoints}
            onChange={(v) => change("transferPoints", v)}
          />
        </div>
        <p className="practice-note">
          ΔQ = δ × (s получателя − s донора). Результат{" "}
          <strong>{score(scenarios.transfer)}</strong>, новый Q{" "}
          <strong>{score(scenarios.qualityAfterTransfer)}</strong>. Для расчёта
          нужны две разные активные характеристики, вычисленный Q и перенос в
          пределах веса донора.
        </p>
        <div className="practice-fields two">
          <NumericField
            label="Нижняя граница сценария P95, мс"
            value={input.p95Low}
            onChange={(v) => change("p95Low", v)}
          />
          <NumericField
            label="Верхняя граница сценария P95, мс"
            value={input.p95High}
            onChange={(v) => change("p95High", v)}
          />
        </div>
        <p className="practice-note">
          Диапазон Q при изменении только P95:{" "}
          <strong>
            {scenarios.interval
              ? `${score(scenarios.interval.min)}–${score(scenarios.interval.max)}`
              : "—"}
          </strong>
          . Приёмка и другие исходные показатели сохраняют свои значения.
          Диапазон показывает два сценария при заданных границах.
        </p>
      </section>

      <QualityDynamics input={input} />

      <section
        className="practice-panel"
        aria-labelledby="practice-reliability-title"
      >
        <h2 id="practice-reliability-title">Прогноз надёжности</h2>
        <div className="practice-fields two">
          <NumericField
            label="Интенсивность отказов λ, 1/ч"
            value={input.failureRate}
            onChange={(v) => change("failureRate", v)}
          />
          <NumericField
            label="Интенсивность восстановления μ, 1/ч"
            value={input.repairRate}
            onChange={(v) => change("repairRate", v)}
          />
          <NumericField
            label="Начальная вероятность p(0), %"
            value={input.initialAvailability}
            onChange={(v) => change("initialAvailability", v)}
          />
          <NumericField
            label="Горизонт прогноза, ч"
            value={input.hours}
            onChange={(v) => change("hours", v)}
          />
        </div>
        {reliability ? (
          <>
            <dl className="practice-stats">
              <div>
                <dt>Стационарная доступность A∞</dt>
                <dd>{percent(reliability.steady)}</dd>
              </div>
              <div>
                <dt>p(t) в конце периода</dt>
                <dd>{percent(reliability.end)}</dd>
              </div>
              <div>
                <dt>Ожидаемый простой в стационарном режиме</dt>
                <dd>{show(reliability.downtime * 60, " мин")}</dd>
              </div>
            </dl>
            <ReliabilityChart
              probability={reliability.probability}
              hours={reliability.hours}
            />
          </>
        ) : (
          <p className="practice-note">
            Для прогноза заполните параметры. Интенсивности неотрицательны, их
            сумма и горизонт прогноза должны быть положительными.
          </p>
        )}
        <TimeSlices
          model={reliability}
          horizon={input.hours}
          mode={input.loadTransition}
          onModeChange={(mode) => change("loadTransition", mode)}
          profile={input.loadProfile}
          onChange={(rows) => change("loadProfile", rows)}
        />
        <details className="practice-formulas">
          <summary>Формулы прогноза</summary>
          <ul>
            <li>A∞ = μ / (λ + μ).</li>
            <li>p(t) = A∞ + (p(0) − A∞) × exp(−(λ + μ)t).</li>
            <li>
              Ожидаемый простой в стационарном режиме = t × (1 − A∞) часов.
              Прогноз предполагает постоянные λ и μ и выводится отдельно от
              наблюдаемой доступности.
            </li>
          </ul>
        </details>
      </section>

      <section
        className="practice-panel"
        aria-labelledby="practice-examples-title"
      >
        <h2 id="practice-examples-title">Контрольные варианты из работы</h2>
        <p>
          Задержки синтезированы для воспроизведения таблицы работы. В исходном
          примере задан P95, полного ряда измерений нет.
        </p>
        <div className="table-scroll">
          <table className="practice-examples">
            <thead>
              <tr>
                <th scope="col">Вариант</th>
                <th scope="col">P95, мс</th>
                <th scope="col">Доступность</th>
                <th scope="col">Q</th>
                <th scope="col">G</th>
                <th scope="col">Решение</th>
              </tr>
            </thead>
            <tbody>
              {examples.map(({ variant, result: example }) => (
                <tr key={variant}>
                  <th scope="row">{variant}</th>
                  <td>{show(example.delays?.p95.value ?? null)}</td>
                  <td>{percent(example.availability)}</td>
                  <td>
                    <div className="practice-example-score">
                      <progress
                        max={1}
                        value={example.quality ?? 0}
                        aria-label={`Q варианта ${variant}`}
                      />
                      {score(example.quality)}
                    </div>
                  </td>
                  <td>{show(example.gate)}</td>
                  <td>{example.decision}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
