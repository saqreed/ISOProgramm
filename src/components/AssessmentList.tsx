import { useState } from "react";
import {
  ArrowRight,
  Plus,
  Search,
  ClipboardList,
  CheckCheck,
  Clock3,
  ArrowUpRight,
  Trash2,
  Copy,
  SlidersHorizontal,
  FlaskConical,
} from "lucide-react";
import { calculate, formatNumber } from "../domain/calculate";
import type { Assessment } from "../domain/types";
import { dateLabel, Progress, Status } from "./ui";

interface Props {
  assessments: Assessment[];
  onCreate: () => void;
  onDemo: () => void;
  onOpen: (id: string) => void;
  onDelete: (a: Assessment) => void;
  onCopy: (a: Assessment) => void;
  onMethodology: () => void;
}
export function AssessmentList({
  assessments,
  onCreate,
  onDemo,
  onOpen,
  onDelete,
  onCopy,
  onMethodology,
}: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const real = assessments.filter((a) => !a.demo);
  const completed = real.filter((a) => a.status === "completed").length;
  const filtered = [...assessments]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter(
      (a) =>
        (filter === "all" || a.status === filter) &&
        `${a.name} ${a.expert} ${a.productVersion}`
          .toLocaleLowerCase("ru")
          .includes(query.toLocaleLowerCase("ru")),
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Оценки качества</h1>
          <p>От отдельных характеристик — к целостной картине продукта.</p>
        </div>
        <button className="button primary" onClick={onCreate}>
          <Plus size={18} />
          Новая оценка
        </button>
      </div>
      <section className="overview-strip" aria-label="Статистика оценок">
        <div>
          <span className="stat-icon">
            <ClipboardList />
          </span>
          <div>
            <span>Всего оценок</span>
            <strong>{real.length.toString().padStart(2, "0")}</strong>
          </div>
        </div>
        <div>
          <span className="stat-icon">
            <Clock3 />
          </span>
          <div>
            <span>В работе</span>
            <strong>
              {(real.length - completed).toString().padStart(2, "0")}
            </strong>
          </div>
        </div>
        <div>
          <span className="stat-icon">
            <CheckCheck />
          </span>
          <div>
            <span>Завершено</span>
            <strong>{completed.toString().padStart(2, "0")}</strong>
          </div>
        </div>
        <div className="method-summary">
          <span>Основа оценки</span>
          <strong>ISO/IEC 25010:2023</strong>
          <button onClick={onMethodology}>
            Посмотреть методику <ArrowUpRight size={15} />
          </button>
        </div>
      </section>
      {assessments.length === 0 ? (
        <section className="welcome-panel">
          <div className="welcome-copy">
            <span className="welcome-icon">
              <ClipboardList size={28} />
            </span>
            <h2>
              Качество начинается
              <br />с правильных вопросов.
            </h2>
            <p>
              Оцените продукт по девяти характеристикам. Калькулятор учтёт
              важность каждого ответа и покажет, из чего складывается результат.
            </p>
            <div className="button-row">
              <button className="button primary" onClick={onCreate}>
                Создать первую оценку <ArrowRight size={17} />
              </button>
              <button className="button quiet" onClick={onDemo}>
                <FlaskConical size={17} />
                Посмотреть пример
              </button>
            </div>
          </div>
          <div className="welcome-steps">
            <div>
              <b>01</b>
              <section>
                <h3>Опишите продукт</h3>
                <p>Укажите версию, цель и контекст проверки.</p>
              </section>
            </div>
            <div>
              <b>02</b>
              <section>
                <h3>Ответьте на вопросы</h3>
                <p>Один эксперт. Понятная шкала от 1 до 10.</p>
              </section>
            </div>
            <div>
              <b>03</b>
              <section>
                <h3>Получите картину качества</h3>
                <p>Девять оценок, общий рейтинг и подробный отчёт.</p>
              </section>
            </div>
          </div>
        </section>
      ) : (
        <section className="assessment-table-section">
          <div className="section-toolbar">
            <div className="filter-tabs" aria-label="Фильтр оценок">
              {[
                ["all", "Все оценки"],
                ["draft", "В работе"],
                ["completed", "Завершённые"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={filter === key}
                  className={filter === key ? "active" : ""}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="search">
              <Search size={17} />
              <input
                aria-label="Поиск оценок"
                placeholder="Найти продукт или эксперта"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          <div className="table-scroll">
            <table className="assessment-table">
              <thead>
                <tr>
                  <th>Продукт</th>
                  <th>Статус</th>
                  <th>Заполнение</th>
                  <th>Рейтинг</th>
                  <th>Обновлено</th>
                  <th>
                    <span className="sr-only">Действия</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const result = calculate(a);
                  return (
                    <tr key={a.id}>
                      <td>
                        <button
                          className="product-link"
                          onClick={() => onOpen(a.id)}
                        >
                          <span className="product-avatar">
                            {(a.name || "Н").slice(0, 1).toUpperCase()}
                          </span>
                          <span>
                            <strong>{a.name || "Без названия"}</strong>
                            <small>
                              {a.productVersion
                                ? `Версия ${a.productVersion}`
                                : "Версия не указана"}{" "}
                              · {a.expert || "Эксперт не указан"}
                            </small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <Status
                          completed={a.status === "completed"}
                          demo={a.demo}
                        />
                      </td>
                      <td>
                        <div className="table-progress">
                          <span>
                            {result.answered + result.excluded} / {result.total}
                          </span>
                          <Progress value={result.progress} />
                        </div>
                      </td>
                      <td>
                        <strong className="table-score">
                          {formatNumber(result.score)}
                        </strong>
                        <small className="score-denominator"> / 10</small>
                        {a.status === "draft" && result.score !== null && (
                          <small className="block muted">Предварительно</small>
                        )}
                      </td>
                      <td className="muted nowrap">{dateLabel(a.updatedAt)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon-button"
                            onClick={() => onCopy(a)}
                            aria-label={`Создать ревизию ${a.name}`}
                            title="Создать ревизию"
                          >
                            <Copy size={16} />
                          </button>
                          <button
                            className="icon-button danger-hover"
                            onClick={() => onDelete(a)}
                            aria-label={`Удалить ${a.name}`}
                            title="Удалить"
                          >
                            <Trash2 size={16} />
                          </button>
                          <button
                            className="icon-button"
                            onClick={() => onOpen(a.id)}
                            aria-label={`Открыть ${a.name}`}
                          >
                            <ArrowUpRight size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <p className="empty-search">
              Оценок по этому запросу нет. Попробуйте изменить поиск или фильтр.
            </p>
          )}
        </section>
      )}
      <div className="bottom-note">
        <SlidersHorizontal size={19} />
        <p>
          <strong>У каждой характеристики — своя важность.</strong> Настройте
          вопросы и веса под задачи вашего продукта.
        </p>
        <button className="text-button" onClick={onMethodology}>
          Настроить методику <ArrowRight size={16} />
        </button>
      </div>
    </>
  );
}
