import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  FileText,
  Database,
  Menu,
  ChartNoAxesCombined,
  Settings2,
  X,
} from "lucide-react";
import { AssessmentList } from "./components/AssessmentList";
import { AssessmentForm } from "./components/AssessmentForm";
import { Methodology } from "./components/Methodology";
import { About } from "./components/About";
import { Practice } from "./components/Practice";
import { Requirements } from "./components/Requirements";
import "./practice.css";
import { Field, Modal } from "./components/ui";
import { clone, demoAssessment, newAssessment } from "./domain/model";
import { finalizeAssessment, modelErrors } from "./domain/calculate";
import { downloadFile, exportWorkspace } from "./domain/export";
import { parseWorkspace } from "./domain/schema";
import { mergeWorkspace } from "./domain/merge";
import { STORAGE_KEY, useWorkspace } from "./hooks/useWorkspace";
import type { Assessment, Page, Workspace } from "./domain/types";

function initialPage(): Page {
  const view = new URLSearchParams(window.location.search).get("view");
  return view === "assessments" ||
    view === "practice" ||
    view === "methodology" ||
    view === "about"
    ? view
    : "requirements";
}

export default function App() {
  const {
    workspace,
    setWorkspace,
    storageError,
    blocked,
    recoveryNeeded,
    restore,
  } = useWorkspace();
  const [page, setPage] = useState(initialPage);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [modelId, setModelId] = useState(workspace.models.at(-1)!.id);
  const [imported, setImported] = useState<Workspace | null>(null);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState<{
    title: string;
    body: string;
    label: string;
    action: () => void;
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const active = workspace.assessments.find((a) => a.id === activeId);
  const navigate = (target: Page) => {
    const url = new URL(window.location.href);
    if (target === "requirements") url.searchParams.delete("view");
    else url.searchParams.set("view", target);
    url.hash = "";
    window.history.replaceState(null, "", url);
    setPage(target);
    setActiveId(null);
    setMobileOpen(false);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(""), 6500);
    return () => clearTimeout(timeout);
  }, [message]);
  const addAssessment = (a: Assessment) => {
    setWorkspace((previous) => ({
      ...previous,
      assessments: [...previous.assessments, a],
    }));
    setActiveId(a.id);
    setPage("assessments");
    window.scrollTo(0, 0);
  };
  const updateAssessment = (a: Assessment) =>
    setWorkspace((previous) => ({
      ...previous,
      assessments: previous.assessments.map((item) =>
        item.id === a.id && item.status === "draft" ? a : item,
      ),
    }));
  const createRevision = (a: Assessment) => {
    const copy = clone(a);
    const now = new Date().toISOString();
    Object.assign(copy, {
      id: crypto.randomUUID(),
      status: "draft",
      completedAt: null,
      revisionOf: a.id,
      createdAt: now,
      updatedAt: now,
    });
    addAssessment(copy);
    setMessage("Создана новая ревизия. Исходная оценка сохранена.");
  };
  const requestDelete = (a: Assessment) =>
    setConfirm({
      title: "Удалить оценку?",
      body: `«${a.name || "Без названия"}» будет удалена из этого браузера. Для восстановления потребуется резервная копия JSON.`,
      label: "Удалить оценку",
      action: () => {
        setWorkspace((previous) => ({
          ...previous,
          assessments: previous.assessments.filter((item) => item.id !== a.id),
        }));
        setMessage("Оценка удалена.");
      },
    });
  const publish = () => {
    if (!workspace.modelDraft || modelErrors(workspace.modelDraft).length)
      return;
    const model = {
      ...clone(workspace.modelDraft),
      publishedAt: new Date().toISOString(),
    };
    setWorkspace((previous) => ({
      ...previous,
      models: [...previous.models, model],
      modelDraft: null,
    }));
    setModelId(model.id);
    setMessage(
      `Опубликована версия методики ${model.version}. Она доступна для новых оценок.`,
    );
  };
  const readImport = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 5_000_000)
        throw new Error("Размер файла превышает 5 МБ.");
      setImported(parseWorkspace(await file.text()));
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Не удалось импортировать файл.",
      );
    }
    if (fileInput.current) fileInput.current.value = "";
  };
  const navItems = [
    {
      id: "requirements" as const,
      label: "Оценка по требованиям",
      icon: ClipboardList,
    },
    {
      id: "assessments" as const,
      label: "Экспертные анкеты",
      icon: FileText,
    },
    {
      id: "practice" as const,
      label: "Практический расчёт",
      icon: ChartNoAxesCombined,
    },
    { id: "methodology" as const, label: "Настройки анкет", icon: Settings2 },
    { id: "about" as const, label: "Как это работает", icon: CircleHelp },
  ];
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Перейти к содержимому
      </a>
      {mobileOpen && (
        <button
          className="mobile-overlay"
          aria-label="Закрыть меню"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`app-sidebar no-print ${mobileOpen ? "is-open" : ""}`}>
        <button
          className="brand"
          onClick={() => navigate("requirements")}
          aria-label="Квалитет — главная"
        >
          <span className="brand-symbol">к</span>
          <span>
            квалитет<small>качество в деталях</small>
          </span>
        </button>
        <button
          className="mobile-close icon-button"
          aria-label="Закрыть меню"
          onClick={() => setMobileOpen(false)}
        >
          <X />
        </button>
        <div className="nav-caption">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav aria-label="Основная навигация">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => navigate(id)}
              aria-current={page === id ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
              {page === id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-note">
            <Database size={18} />
            <div>
              <strong>Локальное пространство</strong>
              <p>
                Данные хранятся в вашем браузере. Сохраняйте резервные копии.
              </p>
            </div>
          </div>
          <button
            className="sidebar-action"
            onClick={() => exportWorkspace(workspace)}
          >
            <ArrowDownToLine size={17} />
            Скачать резервную копию
          </button>
          <button
            className="sidebar-action"
            disabled={blocked}
            onClick={() => fileInput.current?.click()}
          >
            <ArrowUpFromLine size={17} />
            Импортировать JSON
          </button>
          <div className="sidebar-version">
            Квалитет <span>1.0</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar no-print">
          <div>
            <button
              className="mobile-menu icon-button"
              aria-label="Открыть меню"
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </button>
            <span className="breadcrumb-root">Рабочее пространство</span>
            <ChevronRight size={15} />
            <span>{navItems.find((item) => item.id === page)?.label}</span>
          </div>
          <span
            className={`save-indicator ${storageError ? "save-error" : ""}`}
          >
            {storageError ? <CircleHelp size={14} /> : <Check size={14} />}
            {storageError ? "Требуется внимание" : "Сохранено в браузере"}
          </span>
        </header>
        {storageError && (
          <div className="storage-error" role="alert">
            <p>{storageError}</p>
            <div className="button-row">
              {recoveryNeeded && (
                <button
                  className="button primary"
                  onClick={() => fileInput.current?.click()}
                >
                  Восстановить из JSON
                </button>
              )}
              <button
                className="button"
                onClick={() => exportWorkspace(workspace)}
              >
                Скачать текущие данные
              </button>
              {blocked && (
                <>
                  <button
                    className="button"
                    onClick={() => {
                      try {
                        downloadFile(
                          "kvalitet-recovery.json",
                          localStorage.getItem(STORAGE_KEY) ?? "{}",
                          "application/json",
                        );
                      } catch {
                        setMessage("Хранилище браузера недоступно.");
                      }
                    }}
                  >
                    Скачать исходную копию
                  </button>
                  <button
                    className="button"
                    onClick={() => window.location.reload()}
                  >
                    Перезагрузить
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        <main
          id="main-content"
          className="main-content"
          inert={blocked || undefined}
        >
          {page === "assessments" &&
            (active ? (
              <AssessmentForm
                key={active.id}
                assessment={active}
                onChange={updateAssessment}
                onBack={() => setActiveId(null)}
                onCopy={() => createRevision(active)}
                onFinalize={() => {
                  try {
                    updateAssessment(finalizeAssessment(active));
                    setMessage(
                      "Оценка завершена. Результат и методика зафиксированы.",
                    );
                  } catch (error) {
                    setMessage((error as Error).message);
                  }
                }}
              />
            ) : (
              <AssessmentList
                assessments={workspace.assessments}
                onCreate={() => {
                  setNewName("");
                  setModelId(workspace.models.at(-1)!.id);
                  setCreating(true);
                }}
                onDemo={() => {
                  const existing = workspace.assessments.find(
                    (a) => a.demo && a.status === "completed",
                  );
                  if (existing) setActiveId(existing.id);
                  else addAssessment(demoAssessment());
                }}
                onOpen={(id) => {
                  setActiveId(id);
                  window.scrollTo(0, 0);
                }}
                onDelete={requestDelete}
                onCopy={createRevision}
                onMethodology={() => navigate("methodology")}
              />
            ))}
          {page === "methodology" && (
            <Methodology
              key={workspace.models.at(-1)!.id}
              models={workspace.models}
              draft={workspace.modelDraft}
              onDraft={(model) =>
                setWorkspace((previous) => ({ ...previous, modelDraft: model }))
              }
              onPublish={publish}
              onDiscard={() =>
                setConfirm({
                  title: "Отменить изменения методики?",
                  body: "Неопубликованный черновик будет удалён. Опубликованные версии и оценки сохранятся.",
                  label: "Отменить изменения",
                  action: () =>
                    setWorkspace((previous) => ({
                      ...previous,
                      modelDraft: null,
                    })),
                })
              }
            />
          )}
          {page === "requirements" && <Requirements />}
          {page === "practice" && <Practice />}
          {page === "about" && <About />}
        </main>
        <footer className="app-footer no-print">
          <span>
            ISO/IEC 25010:2023 · Модель качества программного продукта
          </span>
          <span>Один эксперт. Девять характеристик.</span>
        </footer>
      </div>
      <input
        ref={fileInput}
        type="file"
        className="sr-only"
        accept=".json,application/json"
        aria-label="Выберите резервную копию JSON"
        onChange={(e) => void readImport(e.target.files?.[0])}
      />
      {message && (
        <div className="toast no-print" role="status">
          <span>{message}</span>
          <button
            className="icon-button"
            aria-label="Скрыть уведомление"
            onClick={() => setMessage("")}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {creating && (
        <Modal title="Новая оценка качества" onClose={() => setCreating(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const model =
                workspace.models.find((m) => m.id === modelId) ??
                workspace.models.at(-1)!;
              const a = newAssessment(model);
              a.name = newName.trim();
              addAssessment(a);
              setCreating(false);
            }}
          >
            <p className="modal-description">
              Начните с названия продукта и методики. Остальные данные можно
              заполнить в паспорте оценки.
            </p>
            <Field label="Название продукта">
              <input
                autoFocus
                maxLength={200}
                placeholder="Например, корпоративный портал"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </Field>
            <Field label="Методика">
              <select
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
              >
                {workspace.models.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name} · v{m.version}
                  </option>
                ))}
              </select>
            </Field>
            <div className="modal-actions">
              <button
                type="button"
                className="button"
                onClick={() => setCreating(false)}
              >
                Отмена
              </button>
              <button className="button primary" type="submit">
                Создать оценку
              </button>
            </div>
          </form>
        </Modal>
      )}
      {imported && (
        <Modal
          title={
            recoveryNeeded ? "Восстановление данных" : "Импорт резервной копии"
          }
          onClose={() => setImported(null)}
        >
          {recoveryNeeded && (
            <p className="notice">
              Проверенная резервная копия заменит повреждённое пространство.
              Исходные данные дополнительно сохранятся в отдельном ключе
              браузера.
            </p>
          )}
          <p className="modal-description">
            В файле: {imported.assessments.length} оценок и{" "}
            {imported.models.length} версий методики. Данные будут добавлены в
            текущее пространство. Совпадающие записи будут пропущены,
            отличающиеся — сохранены отдельно.
          </p>
          {imported.modelDraft && workspace.modelDraft && (
            <p className="notice">
              В пространстве уже есть черновик методики. Текущий черновик будет
              сохранён, черновик из файла не импортируется.
            </p>
          )}
          <div className="modal-actions">
            <button className="button" onClick={() => setImported(null)}>
              Отмена
            </button>
            <button
              className="button primary"
              onClick={() => {
                try {
                  if (recoveryNeeded) restore(imported);
                  else setWorkspace(mergeWorkspace(workspace, imported));
                  setImported(null);
                  setMessage("Резервная копия импортирована.");
                } catch (error) {
                  setMessage((error as Error).message);
                }
              }}
            >
              {recoveryNeeded ? "Восстановить данные" : "Добавить данные"}
            </button>
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="modal-description">{confirm.body}</p>
          <div className="modal-actions">
            <button className="button" onClick={() => setConfirm(null)}>
              Назад
            </button>
            <button
              className="button danger"
              onClick={() => {
                confirm.action();
                setConfirm(null);
              }}
            >
              {confirm.label}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
