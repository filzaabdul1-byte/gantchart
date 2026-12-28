import { SEED_TASKS, makeId, parseTaskCollection } from "./tasks";
import type { ProjectState, Task, TaskDraft } from "./types";

export const STORAGE_KEY = "alur.project.v1";

const INITIAL_STATE: ProjectState = {
  version: 1,
  tasks: SEED_TASKS.map((task) => ({ ...task })),
};

let cachedState: ProjectState | null = null;
let storageListenerAttached = false;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function readStoredProject(): ProjectState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const tasks = parseTaskCollection(parsed);
    return { version: 1, tasks };
  } catch {
    // Corrupt or unavailable storage: fall back to the sample project.
    return null;
  }
}

function freshSeed(): ProjectState {
  return { version: 1, tasks: INITIAL_STATE.tasks.map((task) => ({ ...task })) };
}

/** Client snapshot. Lazily hydrates from localStorage and stays referentially stable. */
export function getSnapshot(): ProjectState {
  if (!cachedState) {
    cachedState = readStoredProject() ?? freshSeed();
  }
  return cachedState;
}

/** Server / hydration snapshot: the deterministic sample project. */
export function getServerSnapshot(): ProjectState {
  return INITIAL_STATE;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window !== "undefined" && !storageListenerAttached) {
    storageListenerAttached = true;
    window.addEventListener("storage", (event) => {
      if (event.key !== STORAGE_KEY) return;
      cachedState = readStoredProject() ?? freshSeed();
      emit();
    });
  }

  return () => {
    listeners.delete(listener);
  };
}

function commit(next: ProjectState): void {
  cachedState = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be full or blocked; the in-memory state still works.
    }
  }
  emit();
}

/** Inserts a new task after the last task of the same phase. */
export function addTask(draft: TaskDraft): Task {
  const base = getSnapshot();
  const task: Task = { ...draft, id: makeId() };

  let insertAt = base.tasks.length;
  for (let index = base.tasks.length - 1; index >= 0; index -= 1) {
    if (base.tasks[index].phase === task.phase) {
      insertAt = index + 1;
      break;
    }
  }

  const tasks = [...base.tasks];
  tasks.splice(insertAt, 0, task);
  commit({ ...base, tasks });
  return task;
}

export function updateTask(
  id: string,
  patch: Partial<Omit<Task, "id">>,
): void {
  const base = getSnapshot();
  const tasks = base.tasks.map((task) => {
    if (task.id !== id) return task;
    const merged = { ...task, ...patch };
    return {
      ...merged,
      progress: Math.min(100, Math.max(0, Math.round(merged.progress))),
    };
  });
  commit({ ...base, tasks });
}

export function deleteTask(id: string): void {
  const base = getSnapshot();
  const tasks = base.tasks.filter((task) => task.id !== id);
  if (tasks.length === base.tasks.length) return;
  commit({ ...base, tasks });
}

/** Puts a removed task back at its previous position (undo). */
export function restoreTask(task: Task, index: number): void {
  const base = getSnapshot();
  if (base.tasks.some((item) => item.id === task.id)) return;
  const tasks = [...base.tasks];
  const safeIndex = Math.min(Math.max(index, 0), tasks.length);
  tasks.splice(safeIndex, 0, task);
  commit({ ...base, tasks });
}

export function replaceTasks(tasks: Task[]): void {
  const base = getSnapshot();
  commit({ ...base, tasks: tasks.map((task) => ({ ...task })) });
}

export function resetTasks(): void {
  commit(freshSeed());
}

export function buildExportPayload(tasks: readonly Task[], exportedAt: string) {
  return {
    app: "alur" as const,
    version: 1 as const,
    exportedAt,
    tasks,
  };
}
