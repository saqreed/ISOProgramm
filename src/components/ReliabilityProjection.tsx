import { useMemo, useState } from "react";
import {
  availabilityAt,
  numberInput,
  type reliabilityModel,
} from "../domain/practice";
import { measurement } from "./PracticeCharts";
import { ReliabilitySlices } from "./ReliabilitySlices";

const columns = 30;
const rows = 20;
const x = 73;
const y = 24;
const width = 445;
const height = 185;

export function ReliabilityProjection({
  model,
}: {
  model: NonNullable<ReturnType<typeof reliabilityModel>>;
}) {
  const { hours, initial, lambda, mu } = model;
  const [view, setView] = useState<"surface" | "top">("surface");
  const [timePct, setTimePct] = useState(50);
  const [timeEntry, setTimeEntry] = useState<string | null>(null);
  const maximumLambda = lambda === 0 ? mu : lambda * 2;
  const surface = useMemo(
    () =>
      Array.from({ length: rows + 1 }, (_, j) =>
        Array.from({ length: columns + 1 }, (_, i) =>
          availabilityAt(
            (hours * i) / columns,
            (maximumLambda * j) / rows,
            mu,
            initial,
          ),
        ),
      ),
    [hours, initial, maximumLambda, mu],
  );
  const values = surface.flat();
  const min = Math.min(...values);
  const max = Math.max(...values);
  const relative = (v: number) => (max === min ? 0.5 : (v - min) / (max - min));
  const color = (v: number) =>
    `hsl(${39 + 127 * relative(v)} 54% ${71 - 34 * relative(v)}%)`;
  const project = (u: number, v: number, z: number) =>
    `${72 + 341 * u + 121 * v},${250 - 76 * v - 142 * z}`;
  const nominalRate = lambda / maximumLambda;
  const exactTime =
    timeEntry === null ? null : numberInput(timeEntry, 0, hours);
  const time = exactTime ?? (hours * timePct) / 100;
  const u = time / hours;
  const observed = availabilityAt(time, lambda, mu, initial);
  const cells = surface.slice(0, -1).flatMap((line, j) =>
    line.slice(0, -1).map((value, i) => ({
      i,
      j,
      value:
        (value + line[i + 1] + surface[j + 1][i] + surface[j + 1][i + 1]) / 4,
    })),
  );

  return (
    <figure
      className="practice-chart reliability-projection"
      aria-labelledby="projection-title"
    >
      <figcaption>
        <strong id="projection-title">Поверхность и проекция надёжности</strong>
        <span>
          p(t, λ) при постоянных μ = {measurement(mu)} 1/ч и p(0) ={" "}
          {measurement(initial * 100)} %
        </span>
      </figcaption>
      <div className="practice-actions projection-controls">
        <button
          className="button"
          aria-pressed={view === "surface"}
          onClick={() => setView("surface")}
        >
          3D-вид
        </button>
        <button
          className="button"
          aria-pressed={view === "top"}
          onClick={() => setView("top")}
        >
          Проекция сверху
        </button>
      </div>
      {view === "surface" ? (
        <svg
          viewBox="0 0 590 295"
          role="img"
          aria-label="Трёхмерная поверхность вероятности работоспособности, время и интенсивность отказов"
        >
          <path
            className="practice-chart-axis"
            d={`M${project(0, 0, 1)}L${project(0, 0, 0)}L${project(1, 0, 0)}L${project(1, 1, 0)}L${project(0, 1, 0)}Z`}
          />
          {[...cells].reverse().map(({ i, j, value }) => (
            <polygon
              key={`${i}-${j}`}
              fill={color(value)}
              stroke="#f4faf7"
              strokeWidth="0.42"
              points={[
                project(i / columns, j / rows, relative(surface[j][i])),
                project(
                  (i + 1) / columns,
                  j / rows,
                  relative(surface[j][i + 1]),
                ),
                project(
                  (i + 1) / columns,
                  (j + 1) / rows,
                  relative(surface[j + 1][i + 1]),
                ),
                project(
                  i / columns,
                  (j + 1) / rows,
                  relative(surface[j + 1][i]),
                ),
              ].join(" ")}
            />
          ))}
          <path
            className="projection-marker"
            d={`M${project(u, nominalRate, 0)}L${project(u, nominalRate, relative(observed))}`}
          />
          <path
            className="projection-section"
            d={Array.from({ length: rows + 1 }, (_, j) => {
              const v = j / rows;
              return `${j ? "L" : "M"}${project(u, v, relative(availabilityAt(time, v * maximumLambda, mu, initial)))}`;
            }).join("")}
          />
          <path
            className="projection-point"
            d={`M${project(u, nominalRate, relative(observed))}l0,0.01`}
          />
          <text x="43" y="92">
            p, %
          </text>
          <text x="65" y="272">
            0 ч
          </text>
          <text x="420" y="267" textAnchor="end">
            {measurement(hours)} ч
          </text>
          <text x="536" y="199" textAnchor="end">
            λ, 1/ч
          </text>
          <text x="536" y="218" textAnchor="end">
            {measurement(maximumLambda)}
          </text>
        </svg>
      ) : (
        <svg
          viewBox="0 0 590 257"
          role="img"
          aria-label="Проекция сверху на время и интенсивность отказов"
        >
          {cells.map(({ i, j, value }) => (
            <rect
              key={`${i}-${j}`}
              x={x + (i * width) / columns}
              y={y + height - ((j + 1) * height) / rows}
              width={width / columns + 0.1}
              height={height / rows + 0.1}
              fill={color(value)}
            />
          ))}
          <path
            className="practice-chart-axis"
            d={`M${x},${y}V${y + height}H${x + width}`}
          />
          <path
            className="projection-marker"
            d={`M${x},${y + height * (1 - nominalRate)}H${x + width}M${x + u * width},${y}V${y + height}`}
          />
          <circle
            cx={x + u * width}
            cy={y + height * (1 - nominalRate)}
            r="5"
            fill="#fff"
            stroke="#26342f"
            strokeWidth="2"
          />
          <text x="12" y="12">
            λ, 1/ч
          </text>
          <text x={x - 5} y={y + 5} textAnchor="end">
            {measurement(maximumLambda)}
          </text>
          <text x={x - 5} y={y + height} textAnchor="end">
            0
          </text>
          <text x={x} y={y + height + 20}>
            0 ч
          </text>
          <text x={x + width} y={y + height + 20} textAnchor="end">
            {measurement(hours)} ч
          </text>
        </svg>
      )}
      <div className="projection-legend" aria-label="Шкала цвета вероятности">
        <span>{measurement(min * 100)} %</span>
        <span className="projection-gradient" />
        <span>{measurement(max * 100)} %</span>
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
            onChange={(e) => setTimeEntry(e.target.value)}
          />
        </label>
      </div>
      <div
        className="practice-actions slice-presets"
        role="group"
        aria-label="Контрольные моменты"
      >
        <span>Доля периода</span>
        {[0, 25, 50, 75, 100].map((percent) => (
          <button
            key={percent}
            type="button"
            className="button"
            aria-pressed={Math.abs(100 * u - percent) < 1e-8}
            onClick={() => {
              setTimeEntry(null);
              setTimePct(percent);
            }}
          >
            {measurement(percent / 100)}
          </button>
        ))}
      </div>
      {timeEntry !== null && exactTime === null && (
        <p className="practice-alert">
          Введите время от 0 до {measurement(hours)} ч.
        </p>
      )}
      <p>
        При t = {measurement(time)} ч и λ = {measurement(lambda)} 1/ч модель
        даёт p = <strong>{measurement(observed * 100)} %</strong>. Поверхность
        показывает сценарный прогноз, цветовая шкала соответствует диапазону
        показанных вероятностей.
      </p>
      <ReliabilitySlices
        time={time}
        hours={hours}
        maximumLambda={maximumLambda}
        mu={mu}
        initial={initial}
      />
    </figure>
  );
}
