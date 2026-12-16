import { useRadarCamera } from "../hooks/useRadarCamera";
import { TransitionControl } from "./TransitionControl";
import { seriesPath, type Transition } from "../domain/dynamics";
import { useState } from "react";
import {
  checkpoints,
  loadSlice,
  operations,
  type LoadProfile,
} from "../domain/loadProfile";
import {
  availabilityAt,
  numberInput,
  type reliabilityModel,
} from "../domain/practice";
import { measurement } from "./PracticeCharts";

const radius = 230;
const formatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 4 });
const grid = Array.from({ length: 10 }, (_, i) => (i + 1) / 10);

function scenarios(
  model: NonNullable<ReturnType<typeof reliabilityModel>>,
  time: number,
) {
  const { hours, lambda, mu, initial } = model;
  const maximumLambda = lambda === 0 ? mu : lambda * 2;
  return Array.from({ length: 9 }, (_, i) => {
    const rate = (i * maximumLambda) / 8;
    const start = initial * 100;
    const end = availabilityAt(hours, rate, mu, initial) * 100;
    return {
      id: `λ${i + 1}`,
      name: `λ = ${measurement(rate)} 1/ч`,
      start,
      end,
      selected: availabilityAt(time, rate, mu, initial) * 100,
      maximum: Math.max(start, end),
    };
  });
}

export function ReliabilitySlices({
  onTimeChange,
  mode,
  onModeChange,
  time,
  hours,
  model,
  profile,
  onChange,
}: {
  onTimeChange: (fraction: number) => void;
  mode: Transition;
  onModeChange: (mode: Transition) => void;
  time: number;
  hours: number;
  model: ReturnType<typeof reliabilityModel>;
  profile: LoadProfile;
  onChange: (rows: LoadProfile) => void;
}) {
  const [active, setActive] = useState(0);
  const [spatial, setSpatial] = useState(true);
  const [compare, setCompare] = useState(true);
  const stacked = spatial && compare;
  const camera = useRadarCamera();
  const { azimuth, elevation, setElevation } = camera;
  const fraction = Math.min(1, time / hours);
  const rates = model && scenarios(model, time);
  const axes = rates ?? loadSlice(profile, fraction, mode);
  const lower = rates
    ? Math.max(
        0,
        Math.floor(Math.min(...rates.flatMap((r) => [r.start, r.end])) * 10) /
          10 -
          0.1,
      )
    : 0;
  const upper = rates
    ? Math.min(
        100,
        Math.ceil(Math.max(...rates.map((r) => r.maximum)) * 10) / 10 + 0.1,
      )
    : 1;
  const scale = (value: number) => (value - lower) / (upper - lower);
  const format = (value: number) =>
    formatter.format(value) + (rates ? " %" : "");
  // Orthographic view of the horizontal plane z = t. Elevation is measured
  // from the horizon, so the time axis disappears in the overhead view.
  const tilt = (elevation * Math.PI) / 180;
  const depth = spatial ? Math.sin(tilt) : 1;
  const height = spatial ? (stacked ? 550 : 305) * Math.cos(tilt) : 0;
  const centerX = spatial ? 366 : 280;
  const baseY = spatial ? (stacked ? 400 : 320) + height / 2 : 280;
  const centerY = baseY - height * fraction;
  const angleAt = (i: number) =>
    (2 * Math.PI * i) / axes.length + (spatial ? (azimuth * Math.PI) / 180 : 0);
  const point = (index: number, fraction: number, y = centerY) => {
    const angle = angleAt(index);
    return [
      centerX + Math.sin(angle) * radius * fraction,
      y - Math.cos(angle) * radius * fraction * depth,
    ];
  };
  const polygon = (values: number[], y = centerY) =>
    values.map((value, i) => point(i, value, y).join(",")).join(" ");

  const otherSlices = stacked
    ? checkpoints
        .filter((t) => Math.abs(t - fraction) > 1e-8)
        .map((t) => ({
          t,
          y: baseY - height * t,
          data: model
            ? scenarios(model, hours * t)
            : loadSlice(profile, t, mode),
        }))
    : [];
  const contours = [
    { key: "maximum", title: "Максимум за период" },
    { key: "start", title: "Начальное состояние" },
    { key: "selected", title: `Выбранный срез, ${measurement(time)} ч` },
  ] as const;
  const index = active < axes.length ? active : 0;
  const axis = axes[index];
  const title = rates
    ? "Временные срезы надёжности"
    : "Радиальный профиль нагрузки U01–U24";
  const row = profile[axis.id] ?? operations[index].values;
  const customCount = Object.keys(profile).length;

  return (
    <>
      <p className="slice-description">
        {rates
          ? `Девять сценариев отказов. Радиус показывает вероятность работоспособности от ${format(lower)} до ${format(upper)}.`
          : `Доля предельной нагрузки по 24 видам запросов. ${customCount === 0 ? "Учебный пример" : `Своих рядов — ${customCount}, учебных — ${axes.length - customCount}`}. На Q и прогноз надёжности не влияет.`}
      </p>
      <div className="chart-tools radar-tools">
        <div
          className="chart-switch"
          role="group"
          aria-label="Ракурс диаграммы"
        >
          <button
            type="button"
            aria-pressed={spatial}
            onClick={() => setSpatial(true)}
          >
            В объёме
          </button>
          <button
            type="button"
            aria-pressed={!spatial}
            onClick={() => setSpatial(false)}
          >
            Вид сверху
          </button>
        </div>
        {spatial && (
          <label className="radar-tilt">
            Наклон
            <input
              type="range"
              aria-label="Угол обзора"
              min="18"
              max="65"
              value={elevation}
              onChange={(e) => setElevation(Number(e.target.value))}
            />
            {elevation}°
          </label>
        )}
        {!rates && (
          <TransitionControl
            label="Динамика нагрузки"
            mode={mode}
            onChange={onModeChange}
          />
        )}
      </div>
      {spatial && (
        <div className="radar-interaction">
          <label>
            <input
              type="checkbox"
              checked={compare}
              onChange={(event) => setCompare(event.target.checked)}
            />{" "}
            Все срезы
          </label>
          <span id="radar-instructions">
            Перетащите диаграмму мышью или используйте стрелки. Поворот{" "}
            {azimuth}°
          </span>
          <button className="button" type="button" onClick={camera.reset}>
            Сбросить ракурс
          </button>
        </div>
      )}
      <ul className="slice-legend">
        {stacked && (
          <li>
            <i className="slice-key comparison" />
            Другие срезы
          </li>
        )}
        {[...contours].reverse().map(({ key, title }) => (
          <li key={key}>
            <i className={`slice-key ${key}`} />
            {title}
          </li>
        ))}
      </ul>
      <div className="slice-body">
        <svg
          {...(spatial ? camera.handlers : {})}
          className={spatial ? "radar-rotatable" : undefined}
          aria-describedby={spatial ? "radar-instructions" : undefined}
          viewBox={
            stacked ? "0 0 656 800" : spatial ? "0 0 656 640" : "0 0 560 560"
          }
          role="img"
          aria-label={`${title}, выбранный момент ${measurement(time)} ч`}
        >
          {spatial && (
            <g className="radar-space">
              <defs>
                <linearGradient id="radar-volume">
                  <stop stopColor="#deece7" />
                  <stop offset="0.45" stopColor="#f7faf9" />
                  <stop offset="1" stopColor="#deece7" />
                </linearGradient>
              </defs>
              <path
                fill="url(#radar-volume)"
                opacity="0.62"
                d={`M${centerX - radius} ${baseY}v${-height}a${radius} ${radius * depth} 0 0 1 ${2 * radius} 0v${height}a${radius} ${radius * depth} 0 0 1 ${-2 * radius} 0Z`}
              />
              {[baseY, baseY - height].map((y) => (
                <ellipse
                  key={y}
                  className="radar-bound"
                  cx={centerX}
                  cy={y}
                  rx={radius}
                  ry={radius * depth}
                />
              ))}
              {[-1, 1].map((side) => (
                <line
                  key={side}
                  className="radar-bound"
                  x1={centerX + side * radius}
                  y1={baseY}
                  x2={centerX + side * radius}
                  y2={baseY - height}
                />
              ))}
              <path
                d={`M78 ${baseY}v${-height - 18}m-5 6l5 -6 5 6`}
                fill="none"
                stroke="#657a71"
                strokeWidth="1.6"
              />
              <text x={78} y={baseY - height - 32} textAnchor="middle">
                t, ч
              </text>
              {checkpoints.map((t) => (
                <g key={t} transform={`translate(78 ${baseY - height * t})`}>
                  <path d="M-6 0h12" stroke="#657a71" />
                  <text x={-12} y={5} textAnchor="end">
                    {formatter.format(t * hours).length <= 7
                      ? formatter.format(t * hours)
                      : (t * hours).toExponential(1)}
                  </text>
                </g>
              ))}
              {otherSlices.map(({ t, y, data }) => {
                const value = data[index].selected;
                const [x1, y1] = point(index, scale(value), y);
                return (
                  <g
                    key={t}
                    className="radar-layer"
                    onClick={() => onTimeChange(t)}
                  >
                    <title>{`${measurement(t * hours)} ч · ${axis.id} · ${format(value)}`}</title>
                    <ellipse
                      cx={centerX}
                      cy={y}
                      rx={radius}
                      ry={radius * depth}
                    />
                    <polygon
                      points={polygon(
                        data.map((a) => scale(a.selected)),
                        y,
                      )}
                    />
                    <path
                      d={`M${centerX} ${y}L${x1} ${y1}`}
                      stroke="#a34e20"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x1}
                      cy={y1}
                      r="5"
                      stroke="white"
                      strokeWidth="1.5"
                      fill="#b04c14"
                    />
                  </g>
                );
              })}
              <path className="radar-time" d={`M73 ${centerY}H96`} />
              <ellipse
                className="radar-plane"
                cx={centerX}
                cy={centerY}
                rx={radius}
                ry={radius * depth}
              />
            </g>
          )}
          {grid.map((level) => (
            <polygon
              key={level}
              className="radar-grid"
              points={polygon(axes.map(() => level))}
            />
          ))}
          {axes.map(({ id }, i) => {
            const [x, y] = point(i, 1);
            return (
              <line
                key={id}
                className="practice-chart-grid"
                x1={centerX}
                y1={centerY}
                x2={x}
                y2={y}
              />
            );
          })}
          {contours.map(({ key }) => (
            <polygon
              key={key}
              className={`slice-line ${key}`}
              points={polygon(axes.map((a) => scale(a[key])))}
            />
          ))}
          {(spatial && (rates || elevation < 39)
            ? [0, 0.5, 1]
            : [0, 0.2, 0.4, 0.6, 0.8, 1]
          ).map((level) => (
            <text
              key={level}
              className="radar-scale"
              x={centerX + (spatial && level === 1 ? 23 : 6)}
              y={centerY - radius * depth * level - 3}
            >
              {format(lower + (upper - lower) * level)}
            </text>
          ))}
          {axes.map(({ id, name, selected }, i) => {
            const [cx, cy] = point(i, scale(selected));
            const [x, y] = point(
              i,
              spatial && Math.abs(Math.cos(angleAt(i))) > 0.9 ? 1.15 : 1.105,
            );
            const [x1, y1] = point(i - 0.5, 1.18);
            const [x2, y2] = point(i + 0.5, 1.18);
            return (
              <g
                key={id}
                className={i === index ? "radar-axis active" : "radar-axis"}
                onClick={() => setActive(i)}
              >
                <circle
                  className="slice-point"
                  cx={cx}
                  cy={cy}
                  r={i === index ? 6 : 4.5}
                />
                <text x={x} y={y + 5} textAnchor="middle">
                  {id}
                </text>
                <path
                  fill="transparent"
                  d={`M${centerX} ${centerY} L${x1} ${y1} L${x2} ${y2} Z`}
                >
                  <title>{`${id} · ${name} · ${format(selected)}`}</title>
                </path>
              </g>
            );
          })}
        </svg>
        <aside className="slice-reading">
          <label className="field">
            <span>Выбранный луч</span>
            <select
              value={index}
              onChange={(e) => setActive(Number(e.target.value))}
            >
              {axes.map(({ id, name }, i) => (
                <option key={id} value={i}>
                  {id} · {name}
                </option>
              ))}
            </select>
          </label>
          <div className="slice-value">{format(axis.selected)}</div>
          <p>
            {axis.name} · {measurement(time)} ч
          </p>
          <dl>
            <div>
              <dt>В начале</dt>
              <dd>{format(axis.start)}</dd>
            </div>
            <div>
              <dt>Максимум</dt>
              <dd>{format(axis.maximum)}</dd>
            </div>
            <div>
              <dt>Изменение</dt>
              <dd>
                {axis.selected > axis.start ? "+" : ""}
                {formatter.format(axis.selected - axis.start)}
                {rates ? " п. п." : ""}
              </dd>
            </div>
          </dl>
          {rates ? (
            <p>При совпадении значений контуры накладываются.</p>
          ) : (
            <>
              <p>Контрольные точки, ч</p>
              <svg
                className="slice-trend"
                viewBox="0 0 210 72"
                aria-label={`Нагрузка ${axis.id} за период`}
                role="img"
              >
                <path d="M6 65H204" stroke="#c8d9d1" />
                <path
                  d={seriesPath(
                    row.map((v, i) => ({
                      x: 6 + 198 * checkpoints[i],
                      y: 65 - 58 * v,
                    })),
                    mode,
                  )}
                  stroke="#28745b"
                  fill="none"
                  strokeWidth={2}
                />
                {row.map((v, i) => (
                  <circle
                    key={i}
                    cx={6 + 198 * checkpoints[i]}
                    cy={65 - 58 * v}
                    r={2.8}
                    fill="#28745b"
                  />
                ))}
                <path
                  d={`M${6 + 198 * fraction} 6V65`}
                  stroke="#b04c14"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={6 + 198 * fraction}
                  cy={65 - 58 * axis.selected}
                  r={4}
                  fill="#b04c14"
                />
              </svg>
              <ol className="slice-history">
                {row.map((value, i) => (
                  <li key={i} title={measurement(value)}>
                    <span>{formatter.format(value)}</span>
                    <br />
                    {formatter.format(checkpoints[i] * hours)}
                  </li>
                ))}
              </ol>
              <LoadEditor
                key={axis.id}
                index={index}
                hours={hours}
                profile={profile}
                onChange={onChange}
              />
            </>
          )}
        </aside>
      </div>
      <p className="slice-scale-note">
        Нажмите на луч, чтобы посмотреть значения.{" "}
        {stacked
          ? "Нажмите на голубой срез, чтобы выбрать его время. Оранжевые точки показывают один и тот же луч на всех уровнях. "
          : spatial && "Высота плоскости показывает время среза. "}
        {!rates &&
          (mode === "smooth"
            ? "Между контрольными точками нагрузка меняется плавно, без выхода за их значения."
            : "До следующей контрольной точки нагрузка сохраняет предыдущее значение.")}
      </p>
      <details>
        <summary>Числа по лучам</summary>
        <div className="table-scroll">
          <table className="practice-examples">
            <thead>
              <tr>
                <th>Луч</th>
                <th>{rates ? "Сценарий" : "Запрос"}</th>
                <th>Срез</th>
                <th>Начало</th>
                <th>Максимум</th>
              </tr>
            </thead>
            <tbody>
              {axes.map(({ id, name, selected, start, maximum }) => (
                <tr key={id}>
                  <td>{id}</td>
                  <td>{name}</td>
                  <td>{format(selected)}</td>
                  <td>{format(start)}</td>
                  <td>{format(maximum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function LoadEditor({
  index,
  hours,
  profile,
  onChange,
}: {
  index: number;
  hours: number;
  profile: LoadProfile;
  onChange: (rows: LoadProfile) => void;
}) {
  const { id, values } = operations[index];
  const [draft, setDraft] = useState<string[] | null>(null);
  const inputs = draft ?? (profile[id] ?? values).map(String);
  const parsed = inputs.map((v) => numberInput(v, 0, 1));
  const valid = parsed.every((v) => v !== null);
  return (
    <details>
      <summary>Изменить ряд {id}</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          onChange({ ...profile, [id]: parsed });
          setDraft(null);
        }}
      >
        <p>
          {profile[id] ? "Ваши данные" : "Учебные данные"}. Значения от 0 до 1.
        </p>
        {checkpoints.map((fraction, i) => (
          <label key={fraction}>
            {measurement(hours * fraction)} ч
            <input
              inputMode="decimal"
              maxLength={16}
              value={inputs[i]}
              aria-invalid={parsed[i] === null}
              onChange={(e) =>
                setDraft(inputs.map((v, j) => (j === i ? e.target.value : v)))
              }
            />
          </label>
        ))}
        <button className="button primary" disabled={!valid || !draft}>
          Применить
        </button>
        {profile[id] && (
          <button
            type="button"
            className="button"
            onClick={() => {
              const next = { ...profile };
              delete next[id];
              onChange(next);
              setDraft(null);
            }}
          >
            Вернуть пример
          </button>
        )}
      </form>
    </details>
  );
}
