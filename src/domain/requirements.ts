import {
  describeDelays,
  MAX_SAMPLE_TEXT,
  numberInput,
  parseDelays,
} from "./practice";

export const measures = [
  [
    "FCp-1-G",
    "Функциональная пригодность",
    "Полнота реализации функций",
    "inverse",
    "Нереализованные функции",
    "Заданные функции",
    "§ 8.2.1",
  ],
  [
    "FCr-1-G",
    "Функциональная пригодность",
    "Корректность функций",
    "inverse",
    "Функции с неверным результатом",
    "Рассмотренные функции",
    "§ 8.2.2",
  ],
  [
    "PTb-1-G",
    "Эффективность производительности",
    "Среднее время отклика",
    "mean",
    "",
    "",
    "§ 8.3.1",
  ],
  [
    "P95",
    "Эффективность производительности",
    "95-й процентиль задержки",
    "percentile",
    "",
    "",
    "Проектная мера",
  ],
  [
    "CIn-1-G",
    "Совместимость",
    "Поддержка обмена форматами данных",
    "ratio",
    "Форматы, по которым подтверждён обмен",
    "Заданные форматы обмена",
    "§ 8.4.2",
  ],
  [
    "ULe-1-G",
    "Способность к взаимодействию",
    "Полнота руководства пользователя",
    "ratio",
    "Функции, достаточно описанные в справке",
    "Реализованные функции, требующие описания",
    "§ 8.5.2",
  ],
  [
    "RAv-1-G",
    "Надёжность",
    "Доступность системы",
    "availability",
    "Фактическое время работы, мин",
    "Запланированное время работы, мин",
    "§ 8.6.2",
  ],
  [
    "SCo-1-G",
    "Защищённость",
    "Контроль доступа к данным",
    "inverse",
    "Элементы, доступные без разрешения",
    "Элементы, требующие ограничения доступа",
    "§ 8.7.1",
  ],
  [
    "MAn-1-G",
    "Сопровождаемость",
    "Полнота системных журналов",
    "ratio",
    "Типы событий, фиксируемые в журнале",
    "Типы событий, необходимые для аудита",
    "§ 8.8.3",
  ],
  [
    "PAd-2-G",
    "Гибкость",
    "Адаптивность к программным средам",
    "inverse",
    "Функции, не прошедшие проверку в заданных средах",
    "Функции, проверенные в заданных средах",
    "§ 8.9.1",
  ],
  [
    "SAFE",
    "Безопасность",
    "Выполнение сценариев предотвращения вреда",
    "ratio",
    "Пройденные сценарии безопасности",
    "Заданные сценарии безопасности",
    "Проектная мера",
  ],
] as const;

export type MeasureId = (typeof measures)[number][0];
export type Scope = "required" | "informational" | "excluded";
export type Requirement = {
  scope: Scope;
  a: string;
  b: string;
  limit: string;
  evidence: string;
};
export type ProfileInput = {
  product: string;
  context: string;
  delays: string;
  rules: Record<MeasureId, Requirement>;
};

export function emptyProfile(): ProfileInput {
  return {
    product: "",
    context: "",
    delays: "",
    rules: Object.fromEntries(
      measures.map(([id]) => [
        id,
        {
          scope: id === "P95" ? "informational" : "required",
          a: "",
          b: "",
          limit: "",
          evidence: "",
        },
      ]),
    ) as ProfileInput["rules"],
  };
}

export function sampleProfile(): ProfileInput {
  const profile = emptyProfile();
  profile.product = "Учебный сервис, версия 2.1";
  profile.context =
    "Испытательный стенд, согласованный набор функций. Для отклика — один тип успешных запросов при постоянной нагрузке. Исходные данные условные.";
  profile.delays = "98\n110\n121\n135\n140\n149\n155\n158\n167\n210";
  const values = {
    "FCp-1-G": ["1", "20", "95", "Реестр функций: 19 из 20 реализованы"],
    "FCr-1-G": ["0", "19", "100", "Протокол проверки реализованных функций"],
    "PTb-1-G": ["", "", "150", "Серия из 10 откликов на учебном стенде"],
    P95: ["", "", "200", "Та же учебная серия откликов"],
    "CIn-1-G": ["3", "3", "100", "Протокол обмена тремя форматами"],
    "ULe-1-G": ["17", "19", "85", "Проверка покрытия справки"],
    "RAv-1-G": ["1439", "1440", "99.9", "Журнал стенда: 1 минута простоя"],
    "SCo-1-G": [
      "1",
      "20",
      "100",
      "Матрица доступа: выявлен один открытый элемент",
    ],
    "MAn-1-G": ["9", "10", "90", "Протокол проверки журналирования"],
    "PAd-2-G": ["1", "19", "90", "Протокол тестов в целевых средах"],
    SAFE: [
      "5",
      "5",
      "100",
      "Учебная проверка пяти сценариев предотвращения вреда",
    ],
  } satisfies Record<MeasureId, string[]>;
  for (const [id] of measures) {
    const [a, b, limit, evidence] = values[id];
    Object.assign(profile.rules[id], { a, b, limit, evidence });
  }
  return profile;
}

export function evaluateProfile(profile: ProfileInput) {
  const parsed = parseDelays(profile.delays);
  const delays = describeDelays(parsed.values);
  const rows = measures.map(
    ([id, characteristic, label, kind, aLabel, bLabel, source]) => {
      const { scope, a, b, limit, evidence } = profile.rules[id];
      const time = kind === "mean" || kind === "percentile";
      const max = time ? 1e9 : 100;
      const threshold = numberInput(limit, 0, max);
      const numerator = numberInput(a);
      const denominator = numberInput(b, Number.MIN_VALUE);
      const countsValid =
        numerator !== null &&
        denominator !== null &&
        numerator <= denominator &&
        (kind === "availability" ||
          (Number.isSafeInteger(numerator) &&
            Number.isSafeInteger(denominator)));
      let value: number | null;
      if (kind === "mean") value = delays?.avg ?? null;
      else if (kind === "percentile") value = delays?.p95.value ?? null;
      else if (!countsValid) value = null;
      else
        value =
          (kind === "inverse"
            ? (denominator - numerator) / denominator
            : numerator / denominator) * 100;
      const formula =
        kind === "mean"
          ? "Σtᵢ / n"
          : kind === "percentile"
            ? "L(⌈95 × n / 100⌉)"
            : kind === "inverse"
              ? "1 − A / B"
              : "A / B";
      const unit = time ? "мс" : "%";
      const compared =
        value !== null &&
        threshold !== null &&
        (Math.abs(value - threshold) <=
          2 * Number.EPSILON * Math.max(value, threshold) ||
          (time ? value <= threshold : value >= threshold));
      const status =
        scope === "excluded"
          ? evidence.trim()
            ? "excluded"
            : "pending"
          : value === null || threshold === null || !evidence.trim()
            ? "pending"
            : compared
              ? "passed"
              : "failed";
      return {
        id,
        characteristic,
        label,
        kind,
        aLabel,
        bLabel,
        source,
        scope,
        value: scope === "excluded" ? null : value,
        threshold: scope === "excluded" ? null : threshold,
        formula,
        unit,
        time,
        status,
      } as const;
    },
  );
  const required = rows.filter(({ scope }) => scope === "required");
  const passed = required.filter(({ status }) => status === "passed").length;
  const failed = required.filter(({ status }) => status === "failed").length;
  const pending = required.length - passed - failed;
  const unjustified = rows.filter(
    ({ scope, status }) => scope === "excluded" && status === "pending",
  ).length;
  const decision =
    failed > 0
      ? "Требования не выполнены"
      : !required.length ||
          pending ||
          unjustified ||
          !profile.product.trim() ||
          !profile.context.trim()
        ? "Оценка не завершена"
        : "Требования выполнены";
  return {
    rows,
    delays,
    inputError: parsed.error,
    passed,
    failed,
    pending,
    unjustified,
    decision,
  };
}

export function restoreProfile(raw: string | null): ProfileInput {
  const defaults = emptyProfile();
  if (!raw || raw.length > 400_000) return defaults;
  try {
    const saved = JSON.parse(raw);
    for (const [key, max] of [
      ["product", 200],
      ["context", 2000],
      ["delays", MAX_SAMPLE_TEXT],
    ] as const) {
      if (typeof saved?.[key] === "string")
        defaults[key] = saved[key].slice(0, max);
    }
    for (const [id] of measures) {
      const rule = saved?.rules?.[id];
      if (!rule) continue;
      for (const [key, max] of [
        ["a", 24],
        ["b", 24],
        ["limit", 24],
        ["evidence", 500],
      ] as const) {
        if (typeof rule[key] === "string")
          defaults.rules[id][key] = rule[key].slice(0, max);
      }
      if (
        rule.scope === "required" ||
        rule.scope === "informational" ||
        rule.scope === "excluded"
      )
        defaults.rules[id].scope = rule.scope;
    }
  } catch {
    return defaults;
  }
  return defaults;
}
