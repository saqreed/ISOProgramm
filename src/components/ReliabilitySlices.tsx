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

const center = 280;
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
  time,
  hours,
  model,
  profile,
  onChange,
}: {
  time: number;
  hours: number;
  model: ReturnType<typeof reliabilityModel>;
  profile: LoadProfile;
  onChange: (rows: LoadProfile) => void;
}) {
  const [active, setActive] = useState(0);
  const rates = model && scenarios(model, time);
  const axes = rates ?? loadSlice(profile, Math.min(1, time / hours));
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
  const point = (index: number, fraction: number) => {
    const angle = (2 * Math.PI * index) / axes.length;
    return [
      center + Math.sin(angle) * radius * fraction,
      center - Math.cos(angle) * radius * fraction,
    ];
  };
  const polygon = (values: number[]) =>
    values.map((value, i) => point(i, value).join(",")).join(" ");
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
      <ul className="slice-legend">
        {[...contours].reverse().map(({ key, title }) => (
          <li key={key}>
            <i className={`slice-key ${key}`} />
            {title}
          </li>
        ))}
      </ul>
      <div className="slice-body">
        <svg
          viewBox="0 0 560 560"
          role="img"
          aria-label={`${title}, выбранный момент ${measurement(time)} ч`}
        >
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
                x1={center}
                y1={center}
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
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((level) => (
            <text
              key={level}
              className="radar-scale"
              x={center + 6}
              y={center - radius * level - 4}
            >
              {format(lower + (upper - lower) * level)}
            </text>
          ))}
          {axes.map(({ id, name, selected }, i) => {
            const [cx, cy] = point(i, scale(selected));
            const [x, y] = point(i, 1.105);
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
                  d={`M${center} ${center} L${x1} ${y1} L${x2} ${y2} Z`}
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
              <ol className="slice-history">
                {row.map((value, i) => (
                  <li key={i} title={measurement(value)}>
                    <span>{formatter.format(value)}</span>
                    <div style={{ height: value * 50 + "px" }} />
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
        {!rates &&
          "Между пятью контрольными точками используется линейная интерполяция. 1 соответствует пределу нагрузки."}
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
