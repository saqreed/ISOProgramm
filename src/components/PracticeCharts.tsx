import { histogram } from "../domain/practice";

const number = new Intl.NumberFormat("ru-RU", { maximumSignificantDigits: 12 });
export const measurement = (value: number) => number.format(value);

const left = 52;
const top = 22;
const width = 396;
const height = 154;
const bottom = top + height;

function Grid({
  ticks,
  format,
}: {
  ticks: number[];
  format: (value: number) => string;
}) {
  const max = ticks.at(-1)!;
  return (
    <>
      {ticks.map((value) => {
        const y = bottom - (height * value) / max;
        return (
          <g key={value}>
            <line
              className="practice-chart-grid"
              x1={left}
              x2={left + width}
              y1={y}
              y2={y}
            />
            <text x={left - 7} y={y + 4} textAnchor="end">
              {format(value)}
            </text>
          </g>
        );
      })}
      <path
        className="practice-chart-axis"
        d={`M${left},${top}V${bottom}H${left + width}`}
      />
    </>
  );
}

export function DelayCharts({
  sorted,
  p95,
}: {
  sorted: number[];
  p95: number;
}) {
  const bins = histogram(sorted);
  const min = sorted[0];
  const max = sorted.at(-1)!;
  const maxAxis = max === min ? Math.max(1, max * 1.1) : max;
  const minAxis = max === min ? Math.max(0, min * 0.9) : min;
  const x = (value: number) =>
    left + (width * (value - minAxis)) / (maxAxis - minAxis);
  const steps = [`M${left},${bottom}`];
  for (let index = 0; index < sorted.length; index++) {
    if (sorted[index] === sorted[index + 1]) continue;
    steps.push(
      `H${x(sorted[index]).toFixed(2)}V${(bottom - (height * (index + 1)) / sorted.length).toFixed(2)}`,
    );
  }
  steps.push(`H${left + width}`);
  const topCount = Math.max(...bins.map(({ count }) => count));
  const barWidth = width / bins.length;
  const countTicks = [...new Set([0, Math.ceil(topCount / 2), topCount])];
  const label = (value: number) => measurement(value);
  return (
    <div className="practice-chart-grid-layout">
      <figure className="practice-chart">
        <figcaption>
          <strong>Распределение задержек</strong>
          <span>Количество замеров по интервалам, мс</span>
        </figcaption>
        <svg
          viewBox="0 0 470 215"
          role="img"
          aria-label="Гистограмма задержек по интервалам"
        >
          <Grid ticks={countTicks} format={String} />
          {bins.map((bin, i) => {
            const h = (height * bin.count) / topCount;
            return (
              <rect
                key={i}
                className="practice-chart-bar"
                x={left + i * barWidth + 2}
                y={bottom - h}
                width={barWidth - 4}
                height={h}
                rx={2}
              >
                <title>
                  {measurement(bin.start)}–{measurement(bin.end)} мс:{" "}
                  {bin.count}
                </title>
              </rect>
            );
          })}
          <text x={left} y={bottom + 20}>
            {label(min)} мс
          </text>
          {max !== min && (
            <text x={left + width} y={bottom + 20} textAnchor="end">
              {label(max)} мс
            </text>
          )}
        </svg>
        <details>
          <summary>Числа гистограммы</summary>
          <ul>
            {bins.map((bin, i) => (
              <li key={i}>
                {label(bin.start)}–{label(bin.end)} мс: {bin.count}
              </li>
            ))}
          </ul>
        </details>
      </figure>
      <figure className="practice-chart">
        <figcaption>
          <strong>Накопленная доля замеров</strong>
          <span>P95 = {measurement(p95)} мс</span>
        </figcaption>
        <svg
          viewBox="0 0 470 215"
          role="img"
          aria-label={`Накопленная доля задержек. P95 ${measurement(p95)} миллисекунд`}
        >
          <Grid ticks={[0, 25, 50, 75, 100]} format={(value) => `${value}%`} />
          <path className="practice-chart-line" d={steps.join("")} />
          <path
            className="practice-chart-marker"
            d={`M${left},${bottom - 0.95 * height}H${x(p95)}V${bottom}`}
          />
          <text x={left} y={bottom + 20}>
            {label(minAxis)} мс
          </text>
          <text x={left + width} y={bottom + 20} textAnchor="end">
            {label(maxAxis)} мс
          </text>
        </svg>
        <p>
          На каждой ступени показана доля задержек, не превышающих значение по
          оси X.
        </p>
      </figure>
    </div>
  );
}

export function ReliabilityChart({
  probability,
  hours,
}: {
  probability: (time: number) => number;
  hours: number;
}) {
  // Include closely spaced samples near t=0 so short transitions remain visible.
  const steps = Array.from({ length: 241 }, (_, i) => (i / 240) ** 3);
  const values = steps.map((fraction) => probability(hours * fraction) * 100);
  const min = Math.max(0, Math.floor(Math.min(...values) * 10) / 10 - 0.1);
  const max = Math.min(100, Math.ceil(Math.max(...values) * 10) / 10 + 0.1);
  const y = (value: number) => bottom - (height * (value - min)) / (max - min);
  const line = values
    .map(
      (value, i) =>
        `${i ? "L" : "M"}${(left + steps[i] * width).toFixed(2)},${y(value).toFixed(2)}`,
    )
    .join("");
  return (
    <figure className="practice-chart">
      <figcaption>
        <strong>Вероятность работоспособности p(t)</strong>
        <span>Модель с постоянными интенсивностями</span>
      </figcaption>
      <svg
        viewBox="0 0 470 215"
        role="img"
        aria-label="График прогноза вероятности работоспособности по времени"
      >
        {[min, (min + max) / 2, max].map((value) => (
          <g key={value}>
            <line
              className="practice-chart-grid"
              x1={left}
              x2={left + width}
              y1={y(value)}
              y2={y(value)}
            />
            <text x={left - 7} y={y(value) + 4} textAnchor="end">
              {Number(value.toFixed(2))}%
            </text>
          </g>
        ))}
        <path
          className="practice-chart-axis"
          d={`M${left},${top}V${bottom}H${left + width}`}
        />
        <path className="practice-chart-line" d={line} />
        <text x={left} y={bottom + 20}>
          0 ч
        </text>
        <text x={left + width} y={bottom + 20} textAnchor="end">
          {measurement(hours)} ч
        </text>
      </svg>
    </figure>
  );
}
