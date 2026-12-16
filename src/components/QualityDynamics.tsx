import { seriesPath, type Transition } from "../domain/dynamics";
import { TransitionControl } from "./TransitionControl";
import { useState } from "react";
import { calculatePractice, indicators, numberInput, type PracticeInput } from "../domain/practice";
import { downloadFile } from "../domain/export";

const storageKey = "kvalitet-quality-history-v1";
type Sample = {
  time: number;
  elapsedHours?: number;
  title: string;
  quality: number;
  profile: { id: string; score: number; weight: number }[];
};
const validUnit = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;

function readHistory(): { samples: Sample[]; error: string } {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { samples: [], error: "" };
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || data.length > 500 || !data.every((s) =>
      s && Number.isSafeInteger(s.time) && s.time > 0 && s.time <= 8640000000000000 &&
      typeof s.title === "string" && validUnit(s.quality) &&
      (s.elapsedHours === undefined || (typeof s.elapsedHours === "number" && Number.isFinite(s.elapsedHours) && s.elapsedHours >= 0 && s.elapsedHours <= 1e12)) &&
      Array.isArray(s.profile) && s.profile.length <= indicators.length &&
      s.profile.every((p: Sample["profile"][number]) => p && indicators.some((i) => i.id === p.id) &&
        validUnit(p.score) && typeof p.weight === "number" && Number.isFinite(p.weight) && p.weight >= 0 && p.weight <= 100)
    )) throw new Error();
    return { samples: data.sort((a, b) => a.time - b.time), error: "" };
  } catch {
    return { samples: [], error: "Не удалось прочитать историю качества. Сохранение отключено, чтобы не перезаписать данные." };
  }
}

const colors = ["#182e25", "#23694f", "#976017", "#5565a1", "#9b4866", "#427b88", "#775994", "#69752a", "#975035", "#646464"];
const dashes = ["", "", "8 4", "2 4", "8 3 2 3", "12 4", "4 4", "10 3 3 3", "2 3", "6 3"];
const format = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 4 });


export function QualityDynamics({ input }: { input: PracticeInput }) {
  const [mode, setMode] = useState<Transition>("step");
  const [history, setHistory] = useState(readHistory);
  const [saveError, setSaveError] = useState("");
  const [selected, setSelected] = useState(["quality", "functional", "performance", "reliability", "security"]);
  const [timeEntry, setTimeEntry] = useState<{ title: string; value: string } | null>(null);
  const [stepEntry, setStepEntry] = useState<string | null>(null);
  const horizon = numberInput(input.hours, Number.MIN_VALUE) ?? 720;
  const step = numberInput(stepEntry ?? String(horizon / 10), Number.MIN_VALUE);
  const result = calculatePractice(input);
  const samples = history.samples.filter((s) => s.title === input.title.trim())
    .map((s, i) => ({ ...s, elapsedHours: s.elapsedHours ?? i * 72 }))
    .sort((a, b) => a.elapsedHours - b.elapsedHours);
  const suggestedTime = samples.length ? samples.at(-1)!.elapsedHours + (step ?? 0) : 0;
  const rawTime = timeEntry?.title === input.title.trim() ? timeEntry.value : String(suggestedTime);
  const time = numberInput(rawTime);
  const duplicateTime = samples.some((s) => s.elapsedHours === time);
  const invalidTime = time === null || step === null || duplicateTime;
  const series = [{ id: "quality", name: "Общее качество Q" }, ...indicators];
  const value = (s: Sample, id: string) => id === "quality" ? s.quality : s.profile.find((p) => p.id === id)?.score;
  const end = Math.max(horizon, samples.at(-1)?.elapsedHours ?? 0);
  const x = (hours: number) => 60 + 830 * hours / end;
  const y = (score: number) => 330 - score * 290;
  function save() {
    if (result.quality === null || !input.title.trim() || history.error || history.samples.length >= 500 || invalidTime) return;
    const stored = readHistory();
    if (stored.error || JSON.stringify(stored.samples) !== JSON.stringify(history.samples)) {
      setSaveError("История изменилась в другой вкладке или недоступна. Обновите страницу перед сохранением.");
      return;
    }
    const sample: Sample = {
      time: Math.max(Date.now(), (history.samples.at(-1)?.time ?? 0) + 1),
      elapsedHours: time!,
      title: input.title.trim(),
      quality: result.quality,
      profile: result.profile.map((p) => ({ id: p.id, score: p.score!, weight: p.weight! })),
    };
    const counters = new Map<string, number>();
    const next = [...history.samples.map((s) => {
      const index = counters.get(s.title) ?? 0;
      counters.set(s.title, index + 1);
      return { ...s, elapsedHours: s.elapsedHours ?? index * 72 };
    }), sample];
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setHistory({ samples: next, error: "" });
      setSaveError("");
      setTimeEntry(null);
    } catch { setSaveError("Не удалось сохранить замер. Проверьте доступность хранилища браузера."); }
  }
  return (
    <section className="practice-panel quality-dynamics" aria-labelledby="quality-dynamics-title">
      <h2 id="quality-dynamics-title">Динамика качества ПО</h2>
      <p>Сохраняйте замеры одного продукта под одинаковым названием. Q и характеристики рассчитываются по текущим данным и весам. История сохраняет значения и веса на момент замера.</p>
      <div className="practice-fields two">
        <label className="field"><span>Момент замера, ч от начала</span><input inputMode="decimal" value={rawTime} aria-invalid={time === null || duplicateTime} onChange={(e) => setTimeEntry({ title: input.title.trim(), value: e.target.value })} /></label>
        <label className="field"><span>Шаг между замерами, ч</span><input inputMode="decimal" value={stepEntry ?? String(horizon / 10)} aria-invalid={step === null} onChange={(e) => setStepEntry(e.target.value)} /></label>
      </div>
      <p>Период — {format(horizon)} ч, как в настройках прогноза надёжности. Первый замер — в 0 ч, следующие — с заданным шагом. Можно указать любой момент вручную.</p>
      {invalidTime && <p className="practice-alert">{duplicateTime ? "Замер для этого момента уже существует. Укажите другой момент времени." : "Введите неотрицательное время и положительный шаг до 1 трлн часов."}</p>}
      {samples.some((s) => history.samples.find((original) => original.time === s.time)?.elapsedHours === undefined) && <p>Старые замеры размещены с шагом 72 ч в порядке сохранения. Это условные временные отрезки, поскольку время от начала периода ранее не задавалось.</p>}
      <div className="practice-actions">
        <button className="button primary" onClick={save} disabled={result.quality === null || !input.title.trim() || Boolean(history.error) || history.samples.length >= 500 || invalidTime}>Сохранить замер качества</button>
        <button className="button" disabled={!samples.length} onClick={() => downloadFile("quality-dynamics.json", JSON.stringify(samples, null, 2), "application/json")}>Скачать историю JSON</button>
      </div>
      {(!input.title.trim() || result.quality === null) && <p>Для сохранения укажите название продукта и заполните данные для расчёта Q с корректными весами.</p>}
      {history.samples.length >= 500 && <p>Достигнут предел: 500 замеров. Выгрузите историю в JSON.</p>}
      {(history.error || saveError) && <p className="practice-alert" role="alert">{history.error || saveError}</p>}
      <div className="quality-series" role="group" aria-label="Линии графика качества">
        {series.map((s, i) => <label key={s.id}><input type="checkbox" checked={selected.includes(s.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, s.id] : selected.filter((id) => id !== s.id))} /><span style={{ color: colors[i] }}>{s.name}</span></label>)}
      </div>
      {!samples.length ? <p>Пока нет замеров для этого продукта. Сохраните текущий расчёт, затем повторите после следующей оценки.</p> : <>
        <figure className="practice-chart">
          <figcaption><strong>Динамика качества ПО — {input.title.trim()}</strong><span>Шкала 0–1 · период 0–{format(end)} ч · замеров: {samples.length}</span></figcaption>
          <div className="chart-tools">
            <TransitionControl label="Динамика качества" mode={mode} onChange={setMode} />
            <p>{mode === "step"
              ? "До следующего замера сохраняется последняя оценка."
              : "Кривая показывает возможный переход между замерами. Точки обозначают фактические оценки."}</p>
          </div>
          <div className="table-scroll">
            <svg viewBox="0 0 1060 410" role="img" aria-label="Динамика общего качества Q и выбранных характеристик по времени">
              {Array.from({ length: 11 }, (_, i) => i / 10).map((v) => <g key={v}><line className="practice-chart-grid" x1="60" x2="890" y1={y(v)} y2={y(v)} /><text x="48" y={y(v) + 4} textAnchor="end">{format(v)}</text></g>)}
              {Array.from({ length: 11 }, (_, i) => end * i / 10).map((t) => <g key={t}><line className="practice-chart-grid" x1={x(t)} x2={x(t)} y1="40" y2="330" /><text x={x(t)} y="355" textAnchor="middle">{format(t)}</text></g>)}
              <text x="475" y="398" textAnchor="middle">Время от начала периода, ч</text>
              {series.filter((s) => selected.includes(s.id)).map((s) => {
                const index = series.findIndex((item) => item.id === s.id);
                const path = seriesPath(samples.map((sample) => {
                  const score = value(sample, s.id);
                  return score === undefined ? undefined : { x: x(sample.elapsedHours), y: y(score) };
                }), mode);
                return <g key={s.id}>
                  <path d={path} fill="none" stroke={colors[index]} strokeWidth={s.id === "quality" ? 3 : 2} strokeDasharray={dashes[index]} />
                  {samples.map((sample) => { const score = value(sample, s.id); return score === undefined ? null : <circle key={sample.time} cx={x(sample.elapsedHours)} cy={y(score)} r="3" fill={colors[index]}><title>{s.name}: {format(score)} · {format(sample.elapsedHours)} ч</title></circle>; })}
                </g>;
              })}
            </svg>
          </div>
        </figure>
        {samples.length === 1 && <p>Первый замер сохранён. Линии появятся после второго замера.</p>}
        <p>При изменении весов или состава характеристик сопоставимость Q меняется. Исключённые характеристики показаны с разрывом.</p>
        <details><summary>Значения и веса замеров</summary><div className="table-scroll"><table><thead><tr><th>Время, ч</th><th>Q</th>{indicators.map((s) => <th key={s.id}>{s.name} / вес</th>)}</tr></thead><tbody>{samples.map((sample) => <tr key={sample.time}><td>{format(sample.elapsedHours)} ч</td><td>{format(sample.quality)}</td>{indicators.map((s) => { const p = sample.profile.find((p) => p.id === s.id); return <td key={s.id}>{p ? `${format(p.score)} / ${format(p.weight)} %` : "Исключено"}</td>; })}</tr>)}</tbody></table></div></details>
      </>}
    </section>
  );
}
