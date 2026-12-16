import { progress, type Transition } from "./dynamics";

// Relative request rates at 0, 1/4, 1/2, 3/4 and 1 of the period.
// Illustrative workload only. It has no effect on Q or availability.
const example = [
  ["Вход", 0.65, 0.91, 0.74, 0.52, 0.83],
  ["Поиск", 0.72, 0.58, 0.81, 0.94, 0.69],
  ["Регистрация", 0.56, 0.39, 0.28, 0.62, 0.42],
  ["Просмотр карточек", 0.63, 0.76, 0.86, 0.68, 0.89],
  ["Создание записей", 0.41, 0.26, 0.54, 0.74, 0.33],
  ["Чтение данных", 0.83, 0.65, 0.92, 0.81, 0.76],
  ["Изменение записей", 0.32, 0.58, 0.43, 0.25, 0.47],
  ["Проверка прав", 0.65, 0.83, 0.67, 0.56, 0.79],
  ["Удаление записей", 0.28, 0.39, 0.21, 0.46, 0.34],
  ["Загрузка файлов", 0.47, 0.29, 0.75, 0.84, 0.59],
  ["Скачивание файлов", 0.75, 0.67, 0.49, 0.71, 0.87],
  ["Синхронизация", 0.81, 0.62, 0.93, 0.55, 0.73],
  ["Фильтрация", 0.58, 0.75, 0.64, 0.82, 0.54],
  ["Экспорт", 0.37, 0.56, 0.29, 0.42, 0.61],
  ["Сортировка", 0.67, 0.54, 0.78, 0.82, 0.43],
  ["Импорт", 0.25, 0.46, 0.42, 0.34, 0.66],
  ["Обновление сессии", 0.68, 0.57, 0.71, 0.85, 0.74],
  ["Отправка сообщений", 0.56, 0.68, 0.53, 0.75, 0.35],
  ["Чтение уведомлений", 0.73, 0.49, 0.84, 0.61, 0.68],
  ["Формирование отчётов", 0.48, 0.57, 0.31, 0.62, 0.42],
  ["Просмотр списков", 0.74, 0.86, 0.69, 0.53, 0.82],
  ["Проверка статуса", 0.61, 0.74, 0.79, 0.68, 0.52],
  ["Настройки профиля", 0.39, 0.24, 0.36, 0.51, 0.19],
  ["Выход", 0.51, 0.62, 0.47, 0.37, 0.73],
] as const;

export const checkpoints = [0, 0.25, 0.5, 0.75, 1];
export const operations = example.map(([name, ...values], i) => ({
  id: `U${String(i + 1).padStart(2, "0")}`,
  name,
  values,
}));

export type LoadProfile = Record<string, number[]>;

export function validSeries(values: unknown): values is number[] {
  return (
    Array.isArray(values) &&
    values.length === checkpoints.length &&
    values.every((v) => typeof v === "number" && v >= 0 && v <= 1)
  );
}

export function loadSlice(
  profile: LoadProfile,
  fraction: number,
  mode: Transition = "smooth",
) {
  const position = fraction * (checkpoints.length - 1);
  const left = Math.min(Math.floor(position), checkpoints.length - 2);
  const weight = progress(position - left, mode);
  return operations.map(({ id, name, values }) => {
    const row = profile[id] ?? values;
    const selected =
      fraction === 1
        ? row.at(-1)!
        : row[left] + weight * (row[left + 1] - row[left]);
    return { id, name, selected, start: row[0], maximum: Math.max(...row) };
  });
}
