import type { Transition } from "./dynamics";
import type { LoadProfile } from "./loadProfile";

export const MAX_SAMPLE_SIZE = 10_000;
export const MAX_SAMPLE_TEXT = 300_000;

export const indicators = [
  { id: "functional", name: "Функциональная пригодность", weight: 22 },
  { id: "performance", name: "Эффективность производительности", weight: 16 },
  { id: "compatibility", name: "Совместимость", weight: 8 },
  { id: "interaction", name: "Способность к взаимодействию", weight: 12 },
  { id: "reliability", name: "Надёжность", weight: 16 },
  { id: "security", name: "Защищённость", weight: 14 },
  { id: "maintainability", name: "Сопровождаемость", weight: 7 },
  { id: "flexibility", name: "Гибкость", weight: 5 },
  { id: "safety", name: "Безопасность", weight: 0 },
] as const;

type Indicator = (typeof indicators)[number]["id"];
export const ratioIndicators = indicators.filter(
  ({ id }) => id !== "performance" && id !== "reliability",
);
export type PracticeInput = {
  title: string;
  context: string;
  delays: string;
  errors: string;
  timeouts: string;
  elapsed: string;
  downtime: string;
  critical: string;
  latencyTarget: string;
  downtimeTarget: string;
  minAvailability: string;
  minQuality: string;
  omitSafety: boolean;
  safetyReason: string;
  counts: Record<string, { passed: string; total: string }>;
  weights: Record<Indicator, string>;
  failureRate: string;
  repairRate: string;
  initialAvailability: string;
  hours: string;
  loadProfile: LoadProfile;
  loadTransition: Transition;
  p95Low: string;
  p95High: string;
  transferFrom: string;
  transferTo: string;
  transferPoints: string;
};

export function newPracticeInput(): PracticeInput {
  return {
    title: "",
    context: "",
    delays: "",
    errors: "",
    timeouts: "",
    elapsed: "",
    downtime: "",
    critical: "",
    latencyTarget: "300",
    downtimeTarget: "0.1",
    minAvailability: "99.9",
    minQuality: "0.90",
    omitSafety: false,
    safetyReason: "",
    counts: Object.fromEntries(
      ratioIndicators.map(({ id }) => [id, { passed: "", total: "" }]),
    ),
    weights: Object.fromEntries(
      indicators.map(({ id, weight }) => [id, String(weight)]),
    ) as PracticeInput["weights"],
    failureRate: "",
    repairRate: "",
    initialAvailability: "100",
    hours: "720",
    loadProfile: {},
    loadTransition: "smooth",
    p95Low: "",
    p95High: "",
    transferFrom: "compatibility",
    transferTo: "reliability",
    transferPoints: "",
  };
}

export function practiceExample(variant: "A" | "B" | "C"): PracticeInput {
  const input = newPracticeInput();
  const peak = variant === "A" ? 360 : 240;
  // The source gives only L95. This synthetic series reproduces it at rank 190.
  const delays = Array.from({ length: 200 }, (_, i) =>
    i < 189
      ? Math.round(peak * (0.35 + (0.64 * i) / 188))
      : peak + (i - 189) * 8,
  );
  const counts = [
    ["functional", variant === "A" ? 19 : 20, 20],
    ["compatibility", 10, 10],
    ["interaction", variant === "A" ? 18 : 19, 20],
    ["security", variant === "C" ? 19 : 20, 20],
    [
      "maintainability",
      variant === "A" ? 8 : variant === "B" ? 17 : 18,
      variant === "A" ? 10 : 20,
    ],
    ["flexibility", variant === "C" ? 4 : 3, 4],
  ] as const;
  return {
    ...input,
    title: `Вариант ${variant}`,
    delays: delays.join("\n"),
    context:
      "Условный пример из практической работы. Ряд задержек синтетический: исходная работа задаёт только P95.",
    errors: "0",
    timeouts: "0",
    elapsed: "43200",
    downtime: variant === "A" ? "86.4" : "21.6",
    critical: variant === "C" ? "1" : "0",
    omitSafety: true,
    safetyReason:
      "В учебном примере анализ рисков не выявил сценариев причинения вреда.",
    counts: {
      ...input.counts,
      ...Object.fromEntries(
        counts.map(([id, passed, total]) => [
          id,
          { passed: String(passed), total: String(total) },
        ]),
      ),
    },
    failureRate: "0.001",
    repairRate: "0.5",
    p95Low: variant === "A" ? "330" : "",
    p95High: variant === "A" ? "390" : "",
    transferPoints: variant === "A" ? "4" : "",
  };
}

export function numberInput(raw: string, min = 0, max = 1e12): number | null {
  const value = raw.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

export function parseDelays(raw: string): {
  values: number[];
  error: string | null;
} {
  if (raw.length > MAX_SAMPLE_TEXT)
    return { values: [], error: "Слишком большой файл замеров." };
  const tokens = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/[;\s]+/)
    .filter(Boolean);
  if (
    /^(?:duration_ms|latency_ms|delay_ms)$/i.test(
      tokens[0]?.replace(/^"(.*)"$/, "$1") ?? "",
    )
  )
    tokens.shift();
  if (tokens.length > MAX_SAMPLE_SIZE)
    return {
      values: [],
      error: `Допустимо не более ${MAX_SAMPLE_SIZE.toLocaleString("ru-RU")} замеров.`,
    };
  const values: number[] = [];
  for (const [index, token] of tokens.entries()) {
    const value = numberInput(token.replace(/^"(.*)"$/, "$1"), 0, 1e9);
    if (value === null)
      return {
        values: [],
        error: `Замер №${index + 1}: введите число от 0 до 1 млрд мс. Для списка используйте перенос строки, пробел или точку с запятой.`,
      };
    values.push(value);
  }
  return { values, error: null };
}

export function nearestRank(sorted: readonly number[], percentile: number) {
  if (
    !sorted.length ||
    !Number.isFinite(percentile) ||
    percentile <= 0 ||
    percentile > 100
  )
    return null;
  const rank = Math.ceil((percentile * sorted.length) / 100);
  return { rank, value: sorted[rank - 1] };
}

export function describeDelays(values: readonly number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const avg = sorted.reduce((sum, value) => sum + value, 0) / count;
  const variance =
    count > 1
      ? sorted.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (count - 1)
      : null;
  return {
    sorted,
    count,
    avg,
    min: sorted[0],
    max: sorted[count - 1],
    deviation: variance === null ? null : Math.sqrt(variance),
    p50: nearestRank(sorted, 50)!,
    p90: nearestRank(sorted, 90)!,
    p95: nearestRank(sorted, 95)!,
    p99: nearestRank(sorted, 99)!,
  };
}

export function histogram(sorted: readonly number[]) {
  if (!sorted.length) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) return [{ start: min, end: max, count: sorted.length }];
  const bins = Math.ceil(1 + Math.log2(sorted.length));
  const width = (max - min) / bins;
  if (width === 0) return [{ start: min, end: max, count: sorted.length }];
  const counts = Array.from({ length: bins }, () => 0);
  sorted.forEach(
    (value) => counts[Math.min(bins - 1, Math.floor((value - min) / width))]++,
  );
  return counts.map((count, index) => ({
    start: min + index * width,
    end: index === bins - 1 ? max : min + (index + 1) * width,
    count,
  }));
}

const countInput = (raw: string) => {
  const count = numberInput(raw, 0, Number.MAX_SAFE_INTEGER);
  return count !== null && Number.isInteger(count) ? count : null;
};
const smallerIsBetter = (value: number, target: number) =>
  value <= target ? 1 : target / value;
export function calculatePractice(input: PracticeInput) {
  const parsed = parseDelays(input.delays);
  const delays = describeDelays(parsed.values);
  const elapsed = numberInput(input.elapsed, Number.MIN_VALUE);
  const downtime = numberInput(input.downtime);
  const downtimeShare =
    elapsed !== null && downtime !== null && downtime <= elapsed
      ? downtime / elapsed
      : null;
  const availability =
    downtimeShare === null ? null : (elapsed! - downtime!) / elapsed!;
  const latencyTarget = numberInput(input.latencyTarget, Number.MIN_VALUE, 1e9);
  const downtimeTarget = numberInput(
    input.downtimeTarget,
    Number.MIN_VALUE,
    100,
  );
  const ratios = Object.fromEntries(
    ratioIndicators.map(({ id }) => {
      const passed = countInput(input.counts[id]?.passed ?? "");
      const total = countInput(input.counts[id]?.total ?? "");
      return [
        id,
        passed !== null && total && passed <= total ? passed / total : null,
      ];
    }),
  );
  const scores: Record<string, number | null> = {
    ...ratios,
    performance:
      delays && latencyTarget !== null
        ? smallerIsBetter(delays.p95.value, latencyTarget)
        : null,
    reliability:
      downtimeShare !== null && downtimeTarget !== null
        ? smallerIsBetter(downtimeShare, downtimeTarget / 100)
        : null,
  };
  const profile = indicators
    .filter(({ id }) => id !== "safety" || !input.omitSafety)
    .map(({ id, name }) => ({
      id,
      name,
      score: scores[id],
      weight: numberInput(input.weights[id], 0, 100),
    }));
  const weightSum = profile.reduce(
    (sum, indicator) => sum + (indicator.weight ?? 0),
    0,
  );
  const weightValid =
    profile.every(({ weight }) => weight !== null) &&
    Math.abs(weightSum - 100) < 1e-9;
  const safetyValid = !input.omitSafety || Boolean(input.safetyReason.trim());
  const quality =
    weightValid && safetyValid && profile.every(({ score }) => score !== null)
      ? profile.reduce(
          (sum, { score, weight }) => sum + score! * (weight! / 100),
          0,
        )
      : null;
  const minAvailability = numberInput(input.minAvailability, 0, 100);
  const minQuality = numberInput(input.minQuality, 0, 1);
  const critical = countInput(input.critical);
  const availabilityGate =
    availability === null || minAvailability === null
      ? null
      : availability + 1e-12 >= minAvailability / 100;
  const accessGate = critical === null ? null : critical === 0;
  const gate =
    availabilityGate === false || accessGate === false
      ? 0
      : availabilityGate === true && accessGate === true
        ? 1
        : null;
  const decision =
    quality === null || minQuality === null || gate === null
      ? "Недостаточно данных"
      : gate === 1 && quality + 1e-12 >= minQuality
        ? "Принять"
        : "Доработать";
  const errors = countInput(input.errors);
  const timeouts = countInput(input.timeouts);
  const operations = (errors ?? 0) + (timeouts ?? 0) + parsed.values.length;
  const failures =
    errors !== null && timeouts !== null && !parsed.error && operations > 0
      ? (errors + timeouts) / operations
      : null;
  return {
    delays,
    error: parsed.error,
    availability,
    downtimeShare,
    profile,
    weightSum,
    weightValid,
    safetyValid,
    quality,
    gate,
    availabilityGate,
    accessGate,
    decision,
    failures,
    latencyTarget,
  };
}

export function reliabilityModel(input: PracticeInput) {
  const lambda = numberInput(input.failureRate);
  const mu = numberInput(input.repairRate);
  const initial = numberInput(input.initialAvailability, 0, 100);
  const hours = numberInput(input.hours, Number.MIN_VALUE);
  if (
    lambda === null ||
    mu === null ||
    initial === null ||
    hours === null ||
    lambda + mu === 0
  )
    return null;
  const steady = mu / (lambda + mu);
  const probability = (time: number) =>
    availabilityAt(time, lambda, mu, initial / 100);
  return {
    steady,
    hours,
    lambda,
    mu,
    initial: initial / 100,
    downtime: hours * (lambda / (lambda + mu)),
    end: probability(hours),
    probability,
  };
}

export function availabilityAt(
  time: number,
  lambda: number,
  mu: number,
  initial: number,
) {
  const total = lambda + mu;
  if (total === 0 || time === 0) return initial;
  const steady = mu / total;
  return initial + (steady - initial) * -Math.expm1(-total * time);
}

export function sensitivity(
  input: PracticeInput,
  result: ReturnType<typeof calculatePractice>,
) {
  const donor = result.profile.find(({ id }) => id === input.transferFrom);
  const recipient = result.profile.find(({ id }) => id === input.transferTo);
  const points = numberInput(input.transferPoints, 0, 100);
  const low = numberInput(input.p95Low, 0, 1e9);
  const high = numberInput(input.p95High, 0, 1e9);
  const performance = result.profile.find(({ id }) => id === "performance")!;
  const { quality, latencyTarget } = result;
  const transfer =
    quality !== null &&
    donor &&
    recipient &&
    donor !== recipient &&
    donor.score !== null &&
    recipient.score !== null &&
    donor.weight !== null &&
    points !== null &&
    points <= donor.weight
      ? (points / 100) * (recipient.score - donor.score)
      : null;
  const scenarioQuality = (target: number, measured: number) =>
    quality! +
    (performance.weight! / 100) *
      (smallerIsBetter(measured, target) - performance.score!);
  const interval =
    quality !== null &&
    low !== null &&
    high !== null &&
    low <= high &&
    latencyTarget !== null
      ? {
          min: scenarioQuality(latencyTarget, high),
          max: scenarioQuality(latencyTarget, low),
        }
      : null;
  return {
    transfer,
    qualityAfterTransfer: transfer === null ? null : quality! + transfer,
    interval,
  };
}
