import { clone } from "./model";
import { parseWorkspace } from "./schema";
import type { Workspace } from "./types";

export function mergeWorkspace(
  current: Workspace,
  incoming: Workspace,
): Workspace {
  const next = clone(current);
  for (const model of incoming.models) {
    if (
      next.models.some(
        (m) =>
          JSON.stringify({ ...m, id: "", version: 0 }) ===
          JSON.stringify({ ...model, id: "", version: 0 }),
      )
    )
      continue;
    const copy = clone(model);
    if (
      next.models.some((m) => m.id === copy.id || m.version === copy.version)
    ) {
      copy.id = crypto.randomUUID();
      copy.version = Math.max(...next.models.map((m) => m.version)) + 1;
    }
    next.models.push(copy);
  }
  for (const assessment of incoming.assessments) {
    if (
      next.assessments.some(
        (a) =>
          JSON.stringify({ ...a, id: "" }) ===
          JSON.stringify({ ...assessment, id: "" }),
      )
    )
      continue;
    const copy = clone(assessment);
    if (next.assessments.some((a) => a.id === copy.id))
      copy.id = crypto.randomUUID();
    next.assessments.push(copy);
  }
  if (!next.modelDraft && incoming.modelDraft) {
    next.modelDraft = {
      ...clone(incoming.modelDraft),
      id: crypto.randomUUID(),
      version: Math.max(...next.models.map((m) => m.version)) + 1,
    };
  }
  if (next.modelDraft)
    next.modelDraft.version =
      Math.max(...next.models.map((m) => m.version)) + 1;
  return parseWorkspace(JSON.stringify(next));
}
