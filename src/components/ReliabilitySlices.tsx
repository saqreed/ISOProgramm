import { availabilityAt } from "../domain/practice";
import { measurement } from "./PracticeCharts";

const centerX = 310;
const centerY = 215;
const radius = 156;
const steps = 8;
const tickFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 4 });

function point(index: number, distance: number) {
  const angle = (2 * Math.PI * index) / (steps + 1) - Math.PI / 2;
  return [
    centerX + Math.cos(angle) * distance,
    centerY + Math.sin(angle) * distance,
  ];
}

export function ReliabilitySlices({
  time,
  hours,
  maximumLambda,
  mu,
  initial,
}: {
  time: number;
  hours: number;
  maximumLambda: number;
  mu: number;
  initial: number;
}) {
  const scenarios = Array.from({ length: steps + 1 }, (_, i) => {
    const lambda = (i * maximumLambda) / steps;
    const start = initial * 100;
    const end = availabilityAt(hours, lambda, mu, initial) * 100;
    return {
      lambda,
      start,
      end,
      selected: availabilityAt(time, lambda, mu, initial) * 100,
      // For fixed rates, p(t) is monotonic or constant.
      maximum: Math.max(start, end),
    };
  });
  const min = Math.min(...scenarios.flatMap(({ start, end }) => [start, end]));
  const max = Math.max(...scenarios.map(({ maximum }) => maximum));
  const lower = Math.max(0, Math.floor(min * 10) / 10 - 0.1);
  const upper = Math.min(100, Math.ceil(max * 10) / 10 + 0.1);
  const distance = (p: number) => (radius * (p - lower)) / (upper - lower);
  const contours = [
    { key: "maximum", title: "Максимум за период" },
    { key: "start", title: "Начальное состояние" },
    { key: "selected", title: `Выбранный срез, ${measurement(time)} ч` },
  ] as const;
  const grid = [0.2, 0.4, 0.6, 0.8, 1];
  return (
    <figure
      className="practice-chart reliability-slices"
      aria-labelledby="slices-title"
    >
      <figcaption>
        <strong id="slices-title">Радиальный временной срез</strong>
        <span>
          Лучи — сценарии λ (1/ч). Расстояние от центра — вероятность p, %.
        </span>
      </figcaption>
      <ul className="slice-legend">
        {[...contours].reverse().map(({ key, title }) => (
          <li key={key}>
            <i className={`slice-key ${key}`} />
            {title}
          </li>
        ))}
      </ul>
      <svg
        viewBox="0 0 620 432"
        role="img"
        aria-label={`Временные срезы надёжности, выбранный момент ${measurement(time)} ч`}
      >
        {grid.map((scale) => (
          <polygon
            key={scale}
            className="radar-grid"
            points={scenarios
              .map((_, i) => point(i, scale * radius).join(","))
              .join(" ")}
          />
        ))}
        {scenarios.map(({ lambda }, i) => {
          const [x, y] = point(i, radius);
          const [lx, ly] = point(i, radius + 16);
          return (
            <g key={i}>
              <line
                className="practice-chart-grid"
                x1={centerX}
                y1={centerY}
                x2={x}
                y2={y}
              />
              <text
                x={lx}
                y={ly + 4}
                textAnchor={i === 0 ? "middle" : lx > centerX ? "start" : "end"}
              >
                {measurement(lambda)}
              </text>
            </g>
          );
        })}
        {contours.map(({ key }) => (
          <polygon
            key={key}
            className={`slice-line ${key}`}
            points={scenarios
              .map((scenario, i) => point(i, distance(scenario[key])).join(","))
              .join(" ")}
          />
        ))}
        {[0, ...grid].map((scale) => (
          <text
            className="radar-scale"
            key={scale}
            x={centerX + 7}
            y={centerY - radius * scale - 4}
          >
            {tickFormat.format(lower + (upper - lower) * scale)} %
          </text>
        ))}
        {scenarios.map(({ lambda, selected, start, maximum }, i) => {
          const [cx, cy] = point(i, distance(selected));
          return (
            <circle key={i} className="slice-point" cx={cx} cy={cy} r="4.3">
              <title>{`λ = ${measurement(lambda)} 1/ч. Срез: ${measurement(selected)} %. Начало: ${measurement(start)} %. Максимум: ${measurement(maximum)} %.`}</title>
            </circle>
          );
        })}
      </svg>
      <p className="slice-scale-note">
        Центр шкалы: {tickFormat.format(lower)} %. Диапазон фиксирован для всего
        периода. Совпадающие контуры накладываются.
      </p>
      <details>
        <summary>Числа по лучам</summary>
        <div className="table-scroll">
          <table className="practice-examples">
            <thead>
              <tr>
                <th>λ, 1/ч</th>
                <th>Срез, %</th>
                <th>Начало, %</th>
                <th>Максимум, %</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map(({ lambda, selected, start, maximum }, i) => (
                <tr key={i}>
                  <td>{measurement(lambda)}</td>
                  <td>{measurement(selected)}</td>
                  <td>{measurement(start)}</td>
                  <td>{measurement(maximum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
