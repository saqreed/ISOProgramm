import { availabilityAt } from "../domain/practice";
import { measurement } from "./PracticeCharts";

const left = 104;
const right = 542;
const top = 24;
const bottom = 188;
const tickFormat = new Intl.NumberFormat("ru-RU", {
  maximumSignificantDigits: 8,
});

export function ReliabilitySlices({
  time,
  hours,
  maximumLambda,
  lambda,
  mu,
  initial,
}: {
  time: number;
  hours: number;
  maximumLambda: number;
  lambda: number;
  mu: number;
  initial: number;
}) {
  const steps = Array.from({ length: 81 }, (_, i) => i / 80);
  const curves = [
    { key: "start", title: "Начало", time: 0 },
    { key: "end", title: "Конец", time: hours },
    { key: "selected", title: "Выбранный срез", time },
  ].map((curve) => ({
    ...curve,
    values: steps.map(
      (r) => availabilityAt(curve.time, r * maximumLambda, mu, initial) * 100,
    ),
  }));
  const values = curves.flatMap((curve) => curve.values);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const lower = min === max ? Math.max(0, min - 0.1) : min;
  const upper = min === max ? Math.min(100, max + 0.1) : max;
  const py = (p: number) =>
    bottom - ((bottom - top) * (p - lower)) / (upper - lower);
  const px = (r: number) => left + (right - left) * r;
  const active = availabilityAt(time, lambda, mu, initial) * 100;

  return (
    <figure
      className="practice-chart reliability-slices"
      aria-labelledby="slices-title"
    >
      <figcaption>
        <strong id="slices-title">Временные срезы p(λ)</strong>
        <span>
          Каждая линия показывает вероятность при своём фиксированном времени.
        </span>
      </figcaption>
      <svg
        viewBox="0 0 590 231"
        role="img"
        aria-label={`Временные срезы надёжности, выбранный момент ${measurement(time)} ч`}
      >
        {[lower, lower + (upper - lower) / 2, upper].map((p, index) => (
          <g key={index}>
            <line
              className="practice-chart-grid"
              x1={left}
              x2={right}
              y1={py(p)}
              y2={py(p)}
            />
            <text x={left - 7} y={py(p) + 5} textAnchor="end">
              {tickFormat.format(p)} %
            </text>
          </g>
        ))}
        <path
          className="practice-chart-axis"
          d={`M${left},${top}V${bottom}H${right}`}
        />
        {curves.map(({ key, values }) => (
          <path
            key={key}
            className={`slice-line ${key}`}
            d={values
              .map(
                (p, i) =>
                  `${i === 0 ? "M" : "L"}${px(steps[i]).toFixed(2)},${py(p).toFixed(2)}`,
              )
              .join("")}
          />
        ))}
        <circle
          className="slice-point"
          cx={px(lambda / maximumLambda)}
          cy={py(active)}
          r="4.5"
        />
        <text x={left} y={bottom + 22}>
          0
        </text>
        <text x={right} y={bottom + 22} textAnchor="end">
          {measurement(maximumLambda)} 1/ч
        </text>
        <text x={left - 10} y="12" textAnchor="end">
          p, %
        </text>
      </svg>
      <ul className="slice-legend">
        {curves.map(({ key, title, time }) => (
          <li key={key}>
            <i className={`slice-key ${key}`} />
            {title}, {measurement(time)} ч
          </li>
        ))}
      </ul>
    </figure>
  );
}
