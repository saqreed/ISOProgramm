import { useEffect, useState } from "react";
import { emptyWorkspace } from "../domain/model";
import { parseWorkspace } from "../domain/schema";
import type { Workspace } from "../domain/types";

export const STORAGE_KEY = "kvalitet-workspace-v1";
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return {
      data: raw ? parseWorkspace(raw) : emptyWorkspace(),
      error: "",
      blocked: false,
    };
  } catch {
    return {
      data: emptyWorkspace(),
      error:
        "Не удалось прочитать сохранённые данные. Исходная копия сохранена в браузере. Выгрузите её перед восстановлением.",
      blocked: true,
    };
  }
}
export function useWorkspace() {
  const [initial] = useState(load);
  const [workspace, setWorkspace] = useState<Workspace>(initial.data);
  const [storageError, setStorageError] = useState(initial.error);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [recoveryNeeded, setRecoveryNeeded] = useState(initial.blocked);
  const restore = (data: Workspace) => {
    const validated = parseWorkspace(JSON.stringify(data));
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) localStorage.setItem(`${STORAGE_KEY}-recovery-${Date.now()}`, raw);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
    setWorkspace(validated);
    setRecoveryNeeded(false);
    setBlocked(false);
    setStorageError("");
  };
  useEffect(() => {
    if (blocked) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      setStorageError("");
    } catch {
      setStorageError(
        "Не удалось сохранить данные в браузере. Выгрузите резервную копию JSON, чтобы не потерять изменения.",
      );
    }
  }, [workspace, blocked]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        setBlocked(true);
        setRecoveryNeeded(false);
        setStorageError(
          "Данные изменились в другой вкладке. Скачайте текущую копию при необходимости и перезагрузите страницу перед продолжением.",
        );
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return {
    workspace,
    setWorkspace,
    storageError,
    blocked,
    recoveryNeeded,
    restore,
  };
}
