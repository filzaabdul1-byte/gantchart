"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type CSSProperties,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CircleCheck,
  Clock,
  Download,
  GripVertical,
  Layers,
  ListFilter,
  Plus,
  RotateCcw,
  Search,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import GanttChart from "./gantt-chart";
import TaskDrawer from "./task-drawer";
import { INITIAL_TODAY, diffDays, formatMedium, localTodayISO } from "@/lib/date";
import {
  addTask,
  buildExportPayload,
  deleteTask,
  getServerSnapshot,
  getSnapshot,
  replaceTasks,
  resetTasks,
  restoreTask,
  subscribe,
  updateTask,
} from "@/lib/store";
import {
  buildTimeline,
  computeStats,
  parseTaskCollection,
} from "@/lib/tasks";
import {
  DEFAULT_VIEW,
  PHASES,
  PHASE_BY_ID,
  VIEW_OPTIONS,
  getInitials,
  getViewOption,
  type Phase,
  type PhaseId,
  type Task,
  type TaskDraft,
  type ViewKey,
} from "@/lib/types";

type PhaseFilter = "all" | PhaseId;

const noopSubscribe = () => () => {};

type DrawerState =
  | { key: string; mode: "create"; initialStart: string | null }
  | { key: string; mode: "edit"; taskId: string };

type ConfirmState =
  | { kind: "delete"; task: Task }
  | { kind: "reset" }
  | null;

type ToastTone = "info" | "error";

interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
  tone?: ToastTone;
}

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

function phaseStyle(phase: Phase): CSSProperties {
  return {
    "--phase": phase.color,
    "--phase-soft": phase.soft,
    "--phase-ink": phase.ink,
  } as CSSProperties;
}

interface ConfirmDialogProps {
  eyebrow: string;
  title: string;
  description: string;
  confirmLabel: string;
  tone: "danger" | "neutral";
  onCancel: () => void;
  onConfirm: () => void;
}

function ConfirmDialog({
  eyebrow,
  title,
  description,
  confirmLabel,
  tone,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        className="modal-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-desc`}
      >
        <span
          className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${
            tone === "danger"
              ? "bg-[#fbece8] text-[#b54631]"
              : "bg-[#f1eee8] text-ink"
          }`}
          aria-hidden="true"
        >
          {tone === "danger" ? (
            <AlertTriangle size={19} strokeWidth={2} />
          ) : (
            <RotateCcw size={18} strokeWidth={2} />
          )}
        </span>
        <p className="mt-4 text-[10.5px] font-bold uppercase tracking-[0.13em] text-ink-muted">
          {eyebrow}
        </p>
        <h2
          id={`${id}-title`}
          className="mt-1 text-[19px] font-extrabold leading-tight tracking-[-0.03em] text-ink"
        >
          {title}
        </h2>
        <p
          id={`${id}-desc`}
          className="mt-2 text-[13px] leading-relaxed text-ink-soft"
        >
          {description}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            className="btn-secondary"
            onClick={onCancel}
          >
            Batal
          </button>
          <button
            type="button"
            className={tone === "danger" ? "btn-danger" : "btn-primary"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GanttApp() {
  const project = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  // Server renders the deterministic build date; the browser then resolves
  // the visitor's local calendar day without a hydration mismatch.
  const today = useSyncExternalStore(
    noopSubscribe,
    localTodayISO,
    () => INITIAL_TODAY,
  );
  const [query, setQuery] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [viewKey, setViewKey] = useState<ViewKey>(DEFAULT_VIEW);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const drawerCounter = useRef(0);
  const toastCounter = useRef(0);

  const timeline = useMemo(
    () => buildTimeline(project.tasks, today),
    [project.tasks, today],
  );
  const timelineRef = useRef(timeline);
  useEffect(() => {
    timelineRef.current = timeline;
  });

  const view = getViewOption(viewKey);
  const stats = useMemo(
    () => computeStats(project.tasks, today),
    [project.tasks, today],
  );

  const phaseCounts = useMemo(() => {
    const counts: Record<PhaseId, number> = {
      riset: 0,
      desain: 0,
      teknologi: 0,
      peluncuran: 0,
    };
    for (const task of project.tasks) counts[task.phase] += 1;
    return counts;
  }, [project.tasks]);

  const team = useMemo(() => {
    const members = new Map<string, PhaseId>();
    for (const task of project.tasks) {
      if (task.assignee && !members.has(task.assignee)) {
        members.set(task.assignee, task.phase);
      }
    }
    const all = Array.from(members, ([name, phase]) => ({ name, phase }));
    return { all, visible: all.slice(0, 4) };
  }, [project.tasks]);

  const filteredTasks = useMemo(() => {
    const order = new Map(PHASES.map((phase, index) => [phase.id, index]));
    const needle = query.trim().toLowerCase();
    return project.tasks
      .map((task, index) => ({ task, index }))
      .filter(({ task }) => {
        if (phaseFilter !== "all" && task.phase !== phaseFilter) return false;
        if (!needle) return true;
        return [task.title, task.assignee, task.notes, PHASE_BY_ID[task.phase].label].some(
          (value) => value.toLowerCase().includes(needle),
        );
      })
      .sort((a, b) => {
        const phaseDiff =
          (order.get(a.task.phase) ?? 99) - (order.get(b.task.phase) ?? 99);
        if (phaseDiff !== 0) return phaseDiff;
        const startDiff = a.task.start.localeCompare(b.task.start);
        if (startDiff !== 0) return startDiff;
        return a.index - b.index;
      })
      .map((entry) => entry.task);
  }, [project.tasks, phaseFilter, query]);

  const emptyKind =
    filteredTasks.length > 0
      ? "none"
      : project.tasks.length > 0
        ? "filter"
        : "empty";

  const editingTask =
    drawer?.mode === "edit"
      ? (project.tasks.find((task) => task.id === drawer.taskId) ?? null)
      : null;

  const showToast = useCallback(
    (message: string, options?: ToastOptions) => {
      toastCounter.current += 1;
      setToast({
        id: toastCounter.current,
        message,
        tone: options?.tone ?? "info",
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(
      () => setToast(null),
      toast.actionLabel ? 7000 : 4500,
    );
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openCreate = useCallback((initialStart?: string) => {
    drawerCounter.current += 1;
    setActiveTaskId(null);
    setDrawer({
      key: `create-${drawerCounter.current}`,
      mode: "create",
      initialStart: initialStart ?? null,
    });
  }, []);

  const openEdit = useCallback((taskId: string) => {
    drawerCounter.current += 1;
    setActiveTaskId(taskId);
    setDrawer({
      key: `edit-${drawerCounter.current}`,
      mode: "edit",
      taskId,
    });
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer(null);
    setActiveTaskId(null);
  }, []);

  const cancelConfirm = useCallback(() => setConfirmState(null), []);

  const handleCommitDrag = useCallback(
    (taskId: string, next: { start: string; end: string }) => {
      const task = getSnapshot().tasks.find((item) => item.id === taskId);
      if (!task) return;
      if (task.start === next.start && task.end === next.end) return;
      const previous = { start: task.start, end: task.end };
      updateTask(taskId, next);
      showToast(`Jadwal "${task.title}" diperbarui.`, {
        actionLabel: "Urungkan",
        onAction: () => updateTask(taskId, previous),
      });
    },
    [showToast],
  );

  const handleCreateAt = useCallback(
    (iso: string) => {
      if (drawer || confirmState) return;
      openCreate(iso);
    },
    [drawer, confirmState, openCreate],
  );

  const handleClearFilters = useCallback(() => {
    setQuery("");
    setPhaseFilter("all");
  }, []);

  const handleTaskSubmit = useCallback(
    (draft: TaskDraft) => {
      if (drawer?.mode === "edit") {
        if (!editingTask) return;
        const previous: TaskDraft = {
          title: editingTask.title,
          start: editingTask.start,
          end: editingTask.end,
          progress: editingTask.progress,
          phase: editingTask.phase,
          assignee: editingTask.assignee,
          notes: editingTask.notes,
          milestone: editingTask.milestone,
        };
        const taskId = editingTask.id;
        updateTask(taskId, draft);
        closeDrawer();
        showToast("Perubahan tugas disimpan.", {
          actionLabel: "Urungkan",
          onAction: () => updateTask(taskId, previous),
        });
        return;
      }

      addTask(draft);
      closeDrawer();
      showToast(`"${draft.title}" ditambahkan ke linimasa.`);
    },
    [closeDrawer, drawer, editingTask, showToast],
  );

  const handleRequestDelete = useCallback((task: Task) => {
    setConfirmState({ kind: "delete", task });
  }, []);

  function confirmPendingAction() {
    if (!confirmState) return;

    if (confirmState.kind === "delete") {
      const { task } = confirmState;
      const index = project.tasks.findIndex((item) => item.id === task.id);
      deleteTask(task.id);
      setConfirmState(null);
      closeDrawer();
      if (index >= 0) {
        showToast(`"${task.title}" dihapus dari linimasa.`, {
          actionLabel: "Urungkan",
          onAction: () => restoreTask(task, index),
        });
      }
      return;
    }

    const previous = project.tasks.map((task) => ({ ...task }));
    resetTasks();
    setConfirmState(null);
    showToast("Proyek contoh dikembalikan.", {
      actionLabel: "Urungkan",
      onAction: () => replaceTasks(previous),
    });
  }

  function handleExport() {
    const payload = buildExportPayload(project.tasks, new Date().toISOString());
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `alur-proyek-${today}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`${project.tasks.length} tugas diekspor ke JSON.`);
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    try {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error("Berkas terlalu besar (maksimal 2 MB).");
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(await file.text());
      } catch {
        throw new Error("Berkas JSON tidak dapat dibaca.");
      }

      const imported = parseTaskCollection(parsedJson);
      const previous = project.tasks.map((task) => ({ ...task }));
      replaceTasks(imported);
      showToast(`${imported.length} tugas diimpor dari ${file.name}.`, {
        actionLabel: "Urungkan",
        onAction: () => replaceTasks(previous),
      });
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Gagal mengimpor berkas.",
        { tone: "error" },
      );
    }
  }

  // Center the timeline on today initially and whenever the scale changes.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const timer = window.setTimeout(() => {
      const currentTimeline = timelineRef.current;
      if (currentTimeline.days.length === 0) return;
      const side =
        element.querySelector<HTMLElement>(".gantt-side")?.offsetWidth ?? 0;
      const dayWidth = getViewOption(viewKey).dayWidth;
      const todayIndex = diffDays(currentTimeline.start, today);
      const viewport = element.clientWidth - side;
      const target =
        side + todayIndex * dayWidth + dayWidth / 2 - viewport / 2;
      element.scrollLeft = Math.max(0, target);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [viewKey, today]);

  // Keyboard shortcuts: "/" or Ctrl/Cmd+K focuses search, "N" adds a task.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (drawer || confirmState) return;
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      const isSearchKey =
        event.key === "/" ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k");
      if (isSearchKey && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (isSearchKey && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }

      if (
        !typing &&
        (event.key === "n" || event.key === "N") &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        openCreate();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmState, drawer, openCreate]);

  const overdueTone = stats.overdue > 0;

  return (
    <div className="app-canvas min-h-screen text-ink">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportFile}
        aria-hidden="true"
        tabIndex={-1}
      />

      <div className="mx-auto flex min-h-screen w-full max-w-[1400px] flex-col px-4 pb-8 pt-5 sm:px-6 lg:px-8">
        {/* Header ------------------------------------------------------ */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 36 36" fill="none" className="h-full w-full">
                <rect width="36" height="36" rx="11" fill="#1F1D18" />
                <rect
                  x="7"
                  y="10"
                  width="14"
                  height="4.5"
                  rx="2.25"
                  fill="#E8552F"
                />
                <rect
                  x="13"
                  y="16.75"
                  width="16"
                  height="4.5"
                  rx="2.25"
                  fill="#D8F06B"
                />
                <rect
                  x="9"
                  y="23.5"
                  width="10"
                  height="4.5"
                  rx="2.25"
                  fill="#FFFEFC"
                  fillOpacity="0.9"
                />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[19px] font-extrabold leading-none tracking-[-0.035em] text-ink">
                Alur
              </p>
              <p className="mt-1 hidden text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink-muted sm:block">
                Linimasa proyek
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:block">
              <span className="saved-pill">
                <Check
                  size={13}
                  strokeWidth={2.6}
                  className="text-[#2f855a]"
                  aria-hidden="true"
                />
                Tersimpan di browser
              </span>
            </span>

            {team.all.length > 0 ? (
              <div
                className="hidden lg:block"
                aria-label={`${team.all.length} anggota tim terlibat`}
              >
                <div className="avatar-stack">
                  {team.visible.map((member) => (
                    <span
                      key={member.name}
                      className="avatar"
                      style={phaseStyle(PHASE_BY_ID[member.phase])}
                      title={member.name}
                    >
                      {getInitials(member.name)}
                    </span>
                  ))}
                  {team.all.length > team.visible.length ? (
                    <span
                      className="avatar is-empty"
                      title={`${team.all.length - team.visible.length} anggota lain`}
                    >
                      +{team.all.length - team.visible.length}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              className="btn-primary"
              onClick={() => openCreate()}
              title="Tambah tugas (N)"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
              <span className="hidden sm:inline">Tambah tugas</span>
              <span className="sm:hidden">Tugas</span>
            </button>
          </div>
        </header>

        <main className="mt-8 flex flex-1 flex-col gap-5">
          {/* Hero + stats ---------------------------------------------- */}
          <section>
            <div className="rise-in">
              <span className="eyebrow">
                Portal akademik · Hari ini {formatMedium(today)}
              </span>
              <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <h1 className="max-w-[20ch] text-[30px] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink sm:text-[40px]">
                  Satu linimasa, seluruh tim tahu langkah berikutnya.
                </h1>
                <p className="max-w-[44ch] text-[13.5px] leading-relaxed text-ink-soft lg:pb-1.5 lg:text-right">
                  Atur fase, geser jadwal, dan pantau progres tanpa rapat
                  tambahan. Semua perubahan tersimpan otomatis di browser ini.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <article
                className="stat-card rise-in"
                style={{ animationDelay: "40ms" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="stat-icon bg-[#1f1d18] text-[#d8f06b]"
                    aria-hidden="true"
                  >
                    <Layers size={14} strokeWidth={2.2} />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                    Total
                  </span>
                </div>
                <div>
                  <p className="stat-value">{stats.total}</p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-ink-soft">
                    tugas dalam {PHASES.length} fase
                  </p>
                </div>
              </article>

              <article
                className="stat-card rise-in"
                style={{ animationDelay: "90ms" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="stat-icon bg-[#EEECFC] text-[#5B4FD6]"
                    aria-hidden="true"
                  >
                    <TrendingUp size={14} strokeWidth={2.2} />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                    Progres
                  </span>
                </div>
                <div>
                  <p className="stat-value">
                    {stats.progress}
                    <small>%</small>
                  </p>
                  <div
                    className="stat-track mt-2.5"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={stats.progress}
                    aria-label="Progres proyek"
                  >
                    <span style={{ width: `${stats.progress}%` }} />
                  </div>
                </div>
              </article>

              <article
                className="stat-card rise-in"
                style={{ animationDelay: "140ms" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="stat-icon bg-[#FDF1D7] text-[#A16207]"
                    aria-hidden="true"
                  >
                    <Clock size={14} strokeWidth={2.2} />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                    Jatuh tempo
                  </span>
                </div>
                <div>
                  <p className="stat-value">{stats.dueSoon}</p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-ink-soft">
                    dalam 14 hari ke depan
                  </p>
                </div>
              </article>

              <article
                className="stat-card rise-in"
                style={{ animationDelay: "190ms" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`stat-icon ${
                      overdueTone
                        ? "bg-[#FBECE8] text-[#C8553D]"
                        : "bg-[#E4F2EA] text-[#2F855A]"
                    }`}
                    aria-hidden="true"
                  >
                    {overdueTone ? (
                      <AlertTriangle size={14} strokeWidth={2.2} />
                    ) : (
                      <CircleCheck size={14} strokeWidth={2.2} />
                    )}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                    Terlambat
                  </span>
                </div>
                <div>
                  <p className="stat-value">{stats.overdue}</p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-ink-soft">
                    {overdueTone
                      ? "perlu tindak lanjut segera"
                      : "semua sesuai jadwal"}
                  </p>
                </div>
              </article>
            </div>
          </section>

          {/* Planner ---------------------------------------------------- */}
          <section
            className="planner-card rise-in"
            style={{ animationDelay: "220ms" }}
            aria-label="Perencana linimasa"
          >
            <div className="flex flex-wrap items-center gap-2.5 border-b border-[#efebe4] p-3 sm:px-4">
              <label className="toolbar-search">
                <Search
                  size={15}
                  className="shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari tugas atau anggota…"
                  aria-label="Cari tugas atau anggota tim"
                  autoComplete="off"
                />
                {query ? (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => {
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                    aria-label="Hapus pencarian"
                    title="Hapus pencarian"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                ) : (
                  <span className="hidden sm:inline-flex">
                    <span className="kbd">/</span>
                  </span>
                )}
              </label>

              <div className="filter-select-wrap">
                <ListFilter
                  size={14}
                  className="pointer-events-none absolute left-3 text-ink-muted"
                  aria-hidden="true"
                />
                <select
                  value={phaseFilter}
                  onChange={(event) =>
                    setPhaseFilter(event.target.value as PhaseFilter)
                  }
                  aria-label="Filter berdasarkan fase"
                >
                  <option value="all">Semua fase</option>
                  {PHASES.map((phase) => (
                    <option key={phase.id} value={phase.id}>
                      {phase.label} ({phaseCounts[phase.id]})
                    </option>
                  ))}
                </select>
              </div>

              <div
                className="view-switch"
                role="group"
                aria-label="Skala tampilan linimasa"
              >
                {VIEW_OPTIONS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={viewKey === option.key}
                    onClick={() => setViewKey(option.key)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  className="icon-button"
                  onClick={handleExport}
                  aria-label="Ekspor tugas ke berkas JSON"
                  title="Ekspor JSON"
                >
                  <Download size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Impor tugas dari berkas JSON"
                  title="Impor JSON"
                >
                  <Upload size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setConfirmState({ kind: "reset" })}
                  aria-label="Kembalikan proyek contoh"
                  title="Kembalikan proyek contoh"
                >
                  <RotateCcw size={17} aria-hidden="true" />
                </button>
              </div>
            </div>

            <GanttChart
              tasks={filteredTasks}
              totalCount={project.tasks.length}
              today={today}
              timeline={timeline}
              dayWidth={view.dayWidth}
              activeTaskId={activeTaskId}
              emptyKind={emptyKind}
              scrollRef={scrollRef}
              onOpenTask={openEdit}
              onCommitDrag={handleCommitDrag}
              onCreateAt={handleCreateAt}
              onAddTask={() => openCreate()}
              onClearFilters={handleClearFilters}
            />

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#efebe4] bg-[#fcfbf8] px-4 py-3">
              {PHASES.map((phase) => (
                <span
                  key={phase.id}
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: phase.color }}
                    aria-hidden="true"
                  />
                  {phase.label}
                  <span className="font-mono text-[10.5px] font-medium text-ink-muted">
                    {phaseCounts[phase.id]}
                  </span>
                </span>
              ))}
              <span className="ml-auto hidden items-center gap-1.5 text-[11px] font-medium text-ink-muted lg:inline-flex">
                <GripVertical size={12} aria-hidden="true" />
                Seret bilah untuk menggeser · tarik ujungnya untuk mengubah
                durasi · klik dua kali area kosong untuk menambah tugas
              </span>
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1 text-[11.5px] leading-relaxed text-ink-muted">
            <p>
              Data disimpan di localStorage browser ini. Ekspor JSON untuk
              cadangan atau pindah perangkat.
            </p>
            <p className="inline-flex items-center gap-1.5">
              <span className="kbd">N</span> tugas baru
              <span className="kbd ml-2">/</span> cari
            </p>
          </footer>
        </main>
      </div>

      {/* Drawer ------------------------------------------------------- */}
      {drawer && (drawer.mode === "create" || editingTask) ? (
        <TaskDrawer
          key={drawer.key}
          mode={drawer.mode}
          task={drawer.mode === "edit" ? editingTask : null}
          today={today}
          initialStart={drawer.mode === "create" ? drawer.initialStart : null}
          paused={confirmState !== null}
          onClose={closeDrawer}
          onSubmit={handleTaskSubmit}
          onDelete={handleRequestDelete}
        />
      ) : null}

      {/* Confirmation dialog ------------------------------------------ */}
      {confirmState?.kind === "delete" ? (
        <ConfirmDialog
          eyebrow="Hapus tugas"
          title="Hapus tugas ini?"
          description={`"${confirmState.task.title}" akan dihapus dari linimasa. Kamu masih bisa mengurungkannya lewat notifikasi setelah dihapus.`}
          confirmLabel="Hapus tugas"
          tone="danger"
          onCancel={cancelConfirm}
          onConfirm={confirmPendingAction}
        />
      ) : null}

      {confirmState?.kind === "reset" ? (
        <ConfirmDialog
          eyebrow="Kembalikan proyek contoh"
          title="Ganti dengan proyek contoh?"
          description="Semua tugas dan perubahan saat ini akan diganti dengan 12 tugas contoh. Kamu bisa mengurungkannya lewat notifikasi setelahnya."
          confirmLabel="Kembalikan"
          tone="neutral"
          onCancel={cancelConfirm}
          onConfirm={confirmPendingAction}
        />
      ) : null}

      {/* Toast -------------------------------------------------------- */}
      {toast ? (
        <div className="pointer-events-none fixed inset-x-3 bottom-5 z-[80] flex justify-center sm:inset-x-auto sm:right-5 sm:justify-end">
          <div
            className={`toast pointer-events-auto ${
              toast.tone === "error" ? "is-error" : ""
            }`}
            role={toast.tone === "error" ? "alert" : "status"}
            aria-live={toast.tone === "error" ? "assertive" : "polite"}
          >
            {toast.tone === "error" ? (
              <AlertCircle
                size={16}
                className="shrink-0 text-[#ffb4a2]"
                aria-hidden="true"
              />
            ) : (
              <Check
                size={16}
                strokeWidth={2.6}
                className="shrink-0 text-[#d8f06b]"
                aria-hidden="true"
              />
            )}
            <p className="min-w-0 flex-1 text-[12.5px] font-medium leading-snug">
              {toast.message}
            </p>
            {toast.actionLabel && toast.onAction ? (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  const action = toast.onAction;
                  setToast(null);
                  action?.();
                }}
              >
                {toast.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              className="toast-close"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
