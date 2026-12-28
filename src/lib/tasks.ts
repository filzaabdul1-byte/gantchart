import {
  addDays,
  diffDays,
  endOfWeek,
  enumerateDays,
  formatShort,
  isValidISO,
  maxISO,
  minISO,
  monthShortUpper,
  startOfWeek,
} from "./date";
import {
  DEFAULT_PHASE,
  isPhaseId,
  type PhaseId,
  type Task,
  type TaskDraft,
} from "./types";

export const MAX_TITLE_LENGTH = 80;
export const MAX_ASSIGNEE_LENGTH = 40;
export const MAX_NOTES_LENGTH = 280;
export const MAX_TASK_DURATION_DAYS = 3660;

export const SEED_TASKS: readonly Task[] = [
  {
    id: "t-01",
    title: "Riset pengguna & wawancara",
    start: "2026-12-07",
    end: "2026-12-11",
    progress: 100,
    phase: "riset",
    assignee: "Nadia Putri",
    notes:
      "20 wawancara dengan mahasiswa, dosen, dan staf akademik. Insight utama sudah dirangkum dalam dokumen riset.",
    milestone: false,
  },
  {
    id: "t-02",
    title: "Pemetaan alur & arsitektur informasi",
    start: "2026-12-14",
    end: "2026-12-18",
    progress: 100,
    phase: "riset",
    assignee: "Raka Mahendra",
    notes:
      "Peta situs dan alur pendaftaran ulang sudah disepakati bersama tim produk.",
    milestone: false,
  },
  {
    id: "t-03",
    title: "Wireframe & prototipe interaktif",
    start: "2026-12-16",
    end: "2026-12-24",
    progress: 100,
    phase: "desain",
    assignee: "Nadia Putri",
    notes:
      "Prototipe klik-able untuk alur utama sudah diuji ke delapan responden.",
    milestone: false,
  },
  {
    id: "t-04",
    title: "Design system & komponen UI",
    start: "2026-12-21",
    end: "2027-01-05",
    progress: 65,
    phase: "desain",
    assignee: "Sekar Ayu",
    notes:
      "Token warna, tipografi, dan 24 komponen dasar. Sedang menyelesaikan komponen formulir.",
    milestone: false,
  },
  {
    id: "t-05",
    title: "Desain visual halaman utama",
    start: "2026-12-28",
    end: "2027-01-08",
    progress: 30,
    phase: "desain",
    assignee: "Sekar Ayu",
    notes:
      "Eksplorasi arah visual beranda, halaman profil, dan pengumuman kampus.",
    milestone: false,
  },
  {
    id: "t-06",
    title: "Setup repositori & pipeline CI/CD",
    start: "2026-12-14",
    end: "2026-12-18",
    progress: 100,
    phase: "teknologi",
    assignee: "Bagas Pratama",
    notes:
      "Monorepo, preview otomatis, dan linting sudah aktif di setiap pull request.",
    milestone: false,
  },
  {
    id: "t-07",
    title: "Pengembangan frontend portal",
    start: "2026-12-28",
    end: "2027-01-15",
    progress: 20,
    phase: "teknologi",
    assignee: "Bagas Pratama",
    notes:
      "Halaman beranda dan pengumuman sudah berjalan; lanjut ke modul jadwal.",
    milestone: false,
  },
  {
    id: "t-08",
    title: "Integrasi API & basis data",
    start: "2027-01-04",
    end: "2027-01-20",
    progress: 0,
    phase: "teknologi",
    assignee: "Raka Mahendra",
    notes: "Kontrak API disepakati. Menunggu skema autentikasi final.",
    milestone: false,
  },
  {
    id: "t-09",
    title: "Quality assurance & uji pengguna",
    start: "2027-01-18",
    end: "2027-01-27",
    progress: 0,
    phase: "teknologi",
    assignee: "Dimas Saputra",
    notes:
      "Skenario uji coba lintas perangkat dan uji kegunaan bersama pengguna.",
    milestone: false,
  },
  {
    id: "t-10",
    title: "Konten & dokumentasi pengguna",
    start: "2027-01-11",
    end: "2027-01-22",
    progress: 0,
    phase: "peluncuran",
    assignee: "Nadia Putri",
    notes: "Panduan pengguna, FAQ, dan materi pengumuman peluncuran.",
    milestone: false,
  },
  {
    id: "t-11",
    title: "Pelatihan pengguna & helpdesk",
    start: "2027-01-25",
    end: "2027-01-28",
    progress: 0,
    phase: "peluncuran",
    assignee: "Dimas Saputra",
    notes:
      "Sesi pelatihan untuk staf akademik dan penyiapan kanal bantuan.",
    milestone: false,
  },
  {
    id: "t-12",
    title: "Rilis produksi",
    start: "2027-01-29",
    end: "2027-01-29",
    progress: 0,
    phase: "peluncuran",
    assignee: "Bagas Pratama",
    notes:
      "Rilis ke produksi, pemantauan penuh, dan rencana rollback sudah siap.",
    milestone: true,
  },
];

export function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `t-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export type TaskStatusTone = "done" | "progress" | "todo" | "overdue";

export interface TaskStatus {
  label: string;
  tone: TaskStatusTone;
}

export function getTaskStatus(task: Task, today: string): TaskStatus {
  if (task.progress >= 100) return { label: "Selesai", tone: "done" };
  if (task.end < today) return { label: "Terlambat", tone: "overdue" };
  if (task.progress > 0) return { label: "Berjalan", tone: "progress" };
  return { label: "Belum mulai", tone: "todo" };
}

export interface ProjectStats {
  total: number;
  completed: number;
  progress: number;
  dueSoon: number;
  overdue: number;
}

export function computeStats(tasks: readonly Task[], today: string): ProjectStats {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.progress >= 100).length;
  const progress =
    total === 0
      ? 0
      : Math.round(tasks.reduce((sum, task) => sum + task.progress, 0) / total);
  const horizon = addDays(today, 13);
  const dueSoon = tasks.filter(
    (task) =>
      task.progress < 100 && task.end >= today && task.end <= horizon,
  ).length;
  const overdue = tasks.filter(
    (task) => task.progress < 100 && task.end < today,
  ).length;

  return { total, completed, progress, dueSoon, overdue };
}

export interface TimelineMonth {
  key: string;
  label: string;
  startIndex: number;
  count: number;
}

export interface Timeline {
  start: string;
  end: string;
  days: string[];
  months: TimelineMonth[];
}

const EMPTY_PADDING_BEFORE = 14;
const EMPTY_PADDING_AFTER = 21;
const TASK_PADDING_BEFORE = 10;
const TASK_PADDING_AFTER = 10;

/**
 * Builds a padded calendar window around the project. When there are no tasks
 * yet, the window falls back to a few weeks around today so the grid stays useful.
 */
export function buildTimeline(tasks: readonly Task[], today: string): Timeline {
  let start: string;
  let end: string;

  if (tasks.length === 0) {
    start = startOfWeek(addDays(today, -EMPTY_PADDING_BEFORE));
    end = endOfWeek(addDays(today, EMPTY_PADDING_AFTER));
  } else {
    let earliest = tasks[0].start;
    let latest = tasks[0].end;
    for (const task of tasks) {
      earliest = minISO(earliest, task.start);
      latest = maxISO(latest, task.end);
    }
    start = startOfWeek(addDays(earliest, -TASK_PADDING_BEFORE));
    end = endOfWeek(addDays(latest, TASK_PADDING_AFTER));
  }

  const days = enumerateDays(start, end);
  const months: TimelineMonth[] = [];

  days.forEach((day, index) => {
    const key = day.slice(0, 7);
    const last = months[months.length - 1];
    if (last && last.key === key) {
      last.count += 1;
    } else {
      months.push({
        key,
        label: monthShortUpper(day),
        startIndex: index,
        count: 1,
      });
    }
  });

  return { start, end, days, months };
}

export type DragMode = "move" | "resize-start" | "resize-end";

/** Returns the dates a task would have after `deltaDays`, clamped to valid ranges. */
export function shiftTaskDates(
  task: Pick<Task, "start" | "end" | "milestone">,
  mode: DragMode,
  deltaDays: number,
): { start: string; end: string } {
  if (task.milestone || mode === "move") {
    return {
      start: addDays(task.start, deltaDays),
      end: addDays(task.end, deltaDays),
    };
  }

  if (mode === "resize-start") {
    const nextStart = minISO(addDays(task.start, deltaDays), task.end);
    return { start: nextStart, end: task.end };
  }

  const nextEnd = maxISO(addDays(task.end, deltaDays), task.start);
  return { start: task.start, end: nextEnd };
}

export function durationDays(task: Pick<Task, "start" | "end">): number {
  return diffDays(task.start, task.end) + 1;
}

export interface TaskValidationResult {
  ok: boolean;
  value?: TaskDraft;
  errors: { title?: string; assignee?: string; dates?: string; notes?: string };
}

const MIN_YEAR = 2020;
const MAX_YEAR = 2035;

function withinSupportedYears(iso: string): boolean {
  const year = Number(iso.slice(0, 4));
  return year >= MIN_YEAR && year <= MAX_YEAR;
}

/** Validates and normalizes a draft coming from the form or an import file. */
export function validateDraft(input: {
  title: unknown;
  start: unknown;
  end: unknown;
  progress: unknown;
  phase: unknown;
  assignee: unknown;
  notes: unknown;
  milestone: unknown;
}): TaskValidationResult {
  const errors: TaskValidationResult["errors"] = {};

  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) {
    errors.title = "Nama tugas wajib diisi.";
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.title = `Nama tugas maksimal ${MAX_TITLE_LENGTH} karakter.`;
  }

  const assignee =
    typeof input.assignee === "string"
      ? input.assignee.trim().slice(0, MAX_ASSIGNEE_LENGTH)
      : "";
  const notes =
    typeof input.notes === "string"
      ? input.notes.trim().slice(0, MAX_NOTES_LENGTH)
      : "";

  const start = isValidISO(input.start) ? input.start : "";
  let end = isValidISO(input.end) ? input.end : "";
  const milestone = input.milestone === true;

  if (!start) {
    errors.dates = "Tanggal mulai tidak valid.";
  } else if (!withinSupportedYears(start)) {
    errors.dates = `Tahun tanggal harus antara ${MIN_YEAR} dan ${MAX_YEAR}.`;
  }

  if (milestone) {
    end = start;
  } else if (!end) {
    errors.dates = errors.dates ?? "Tanggal selesai tidak valid.";
  } else if (end < start) {
    errors.dates = errors.dates ?? "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  } else if (!withinSupportedYears(end)) {
    errors.dates = errors.dates ?? `Tahun tanggal harus antara ${MIN_YEAR} dan ${MAX_YEAR}.`;
  } else if (diffDays(start, end) > MAX_TASK_DURATION_DAYS) {
    errors.dates = errors.dates ?? "Durasi tugas terlalu panjang.";
  }

  const rawProgress =
    typeof input.progress === "number" && Number.isFinite(input.progress)
      ? Math.round(input.progress)
      : 0;
  const progress = Math.min(100, Math.max(0, rawProgress));
  const phase: PhaseId = isPhaseId(input.phase) ? input.phase : DEFAULT_PHASE;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors,
    value: {
      title,
      start,
      end,
      progress,
      phase,
      assignee,
      notes,
      milestone,
    },
  };
}

/** Reads tasks from persisted or imported JSON. Throws Indonesian error messages. */
export function parseTaskCollection(raw: unknown): Task[] {
  let source: unknown = raw;

  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    if (record.app !== undefined && record.app !== "alur") {
      throw new Error("Berkas ini bukan ekspor proyek Alur.");
    }
    source = record.tasks;
  }

  if (!Array.isArray(source)) {
    throw new Error("Format berkas tidak dikenali. Pilih hasil ekspor dari Alur.");
  }

  const seenIds = new Set<string>();
  const tasks: Task[] = [];

  source.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`Tugas ke-${index + 1} tidak valid.`);
    }

    const record = item as Record<string, unknown>;
    const rawTitle = typeof record.title === "string" ? record.title.trim() : "";
    if (!rawTitle) {
      throw new Error(`Tugas ke-${index + 1} tidak memiliki nama.`);
    }

    const rawStart = record.start;
    const rawEnd = record.end;
    const milestone = record.milestone === true;

    if (!isValidISO(rawStart) || !withinSupportedYears(rawStart)) {
      throw new Error(
        `Tanggal mulai tugas "${rawTitle}" tidak valid (tahun ${MIN_YEAR}–${MAX_YEAR}).`,
      );
    }
    const start = rawStart;

    // A milestone is always a single day, so its end mirrors its start.
    let end = start;
    if (!milestone) {
      if (!isValidISO(rawEnd) || !withinSupportedYears(rawEnd)) {
        throw new Error(
          `Tanggal selesai tugas "${rawTitle}" tidak valid (tahun ${MIN_YEAR}–${MAX_YEAR}).`,
        );
      }
      if (rawEnd < start) {
        throw new Error(
          `Tanggal selesai tugas "${rawTitle}" tidak boleh sebelum tanggal mulai.`,
        );
      }
      end = rawEnd;
    }

    const progressValue =
      typeof record.progress === "number" && Number.isFinite(record.progress)
        ? record.progress
        : 0;
    const phase = isPhaseId(record.phase) ? record.phase : DEFAULT_PHASE;

    let id =
      typeof record.id === "string" && record.id.trim()
        ? record.id.trim()
        : makeId();
    if (seenIds.has(id)) id = makeId();
    seenIds.add(id);

    tasks.push({
      id,
      title: rawTitle.slice(0, MAX_TITLE_LENGTH),
      start,
      end,
      progress: Math.min(100, Math.max(0, Math.round(progressValue))),
      phase,
      assignee:
        typeof record.assignee === "string"
          ? record.assignee.trim().slice(0, MAX_ASSIGNEE_LENGTH)
          : "",
      notes:
        typeof record.notes === "string"
          ? record.notes.trim().slice(0, MAX_NOTES_LENGTH)
          : "",
      milestone,
    });
  });

  return tasks;
}

/** Short text used in the hero eyebrow and footer. */
export function timelineSummary(timeline: Timeline): string {
  if (timeline.days.length === 0) return "";
  return `${formatShort(timeline.start)} – ${formatShort(timeline.end)}`;
}
