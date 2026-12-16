import type { Transition } from "../domain/dynamics";
import { useState } from "react";
import { checkpoints, type LoadProfile } from "../domain/loadProfile";
import { numberInput, type reliabilityModel } from "../domain/practice";
import { measurement } from "./PracticeCharts";
import { ReliabilityProjection } from "./ReliabilityProjection";
import { ReliabilitySlices } from "./ReliabilitySlices";

export function TimeSlices({
  model,
  horizon,
  profile,
  mode,
  onModeChange,
  onChange,
}: {
  model: ReturnType<typeof reliabilityModel>;
  horizon: string;
  profile: LoadProfile;
  mode: Transition;
  onModeChange: (mode: Transition) => void;
  onChange: (rows: LoadProfile) => void;
}) {
  const [timePct, setTimePct] = useState(50);
  const [timeEntry, setTimeEntry] = useState<string | null>(null);
  const [showRates, setShowRates] = useState(false);
  const hours = numberInput(horizon, Number.MIN_VALUE);
  if (!hours)
    return (
      <p id="time-slices">Для среза задайте положительный горизонт прогноза.</p>
    );
  const exactTime =
    timeEntry === null ? null : numberInput(timeEntry, 0, hours);
  const time = exactTime ?? hours * (timePct / 100);
  const u = Math.min(1, time / hours);
  const chooseTime = (fraction: number) => {
    setTimeEntry(null);
    setTimePct(fraction * 100);
  };
  const rates = showRates && model ? model : null;

  return (
    <>
      {model && <ReliabilityProjection model={model} time={time} />}
      <section
        id="time-slices"
        className="practice-chart reliability-slices"
        aria-labelledby="slices-title"
      >
        <div className="slice-heading">
          <h3 id="slices-title">Лепестковая диаграмма</h3>
          {model && (
            <div
              className="practice-actions projection-controls"
              role="group"
              aria-label="Данные среза"
            >
              <button
                className="button"
                aria-pressed={!rates}
                onClick={() => setShowRates(false)}
              >
                Нагрузка U
              </button>
              <button
                className="button"
                aria-pressed={!!rates}
                onClick={() => setShowRates(true)}
              >
                Надёжность λ
              </button>
            </div>
          )}
        </div>
        <div className="projection-time-controls">
          <label className="field projection-slider">
            <span>Момент временного среза</span>
            <input
              aria-label="Время на проекции"
              type="range"
              min={0}
              max={100}
              step={0.1}
              value={100 * u}
              onChange={(e) => {
                setTimeEntry(null);
                setTimePct(Number(e.target.value));
              }}
            />
          </label>
          <label className="field">
            <span>Точное время среза, ч</span>
            <input
              inputMode="decimal"
              maxLength={24}
              value={timeEntry ?? String(Number(time.toPrecision(12)))}
              aria-invalid={timeEntry !== null && exactTime === null}
              onChange={(e) => {
                setTimeEntry(e.target.value);
                const value = numberInput(e.target.value, 0, hours);
                if (value !== null) setTimePct((value / hours) * 100);
              }}
            />
          </label>
        </div>
        <div
          className="practice-actions slice-presets"
          role="group"
          aria-label="Контрольные моменты"
        >
          <span>Доля периода</span>
          {checkpoints.map((fraction) => (
            <button
              key={fraction}
              type="button"
              className="button"
              aria-pressed={Math.abs(u - fraction) < 1e-8}
              onClick={() => chooseTime(fraction)}
            >
              {measurement(fraction)}
            </button>
          ))}
        </div>
        {timeEntry !== null && exactTime === null && (
          <p className="practice-alert">
            Введите время от 0 до {measurement(hours)} ч.
          </p>
        )}
        <ReliabilitySlices
          onTimeChange={chooseTime}
          time={time}
          hours={hours}
          model={rates}
          mode={mode}
          onModeChange={onModeChange}
          profile={profile}
          onChange={onChange}
        />
      </section>
    </>
  );
}
