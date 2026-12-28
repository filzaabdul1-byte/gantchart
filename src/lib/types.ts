export type PhaseId = "riset" | "desain" | "teknologi" | "peluncuran";

export interface Phase {
  id: PhaseId;
  label: string;
  /** Solid accent used for bars, dots, and icons. */
  color: string;
  /** Tinted surface used behind bars and chips. */
  soft: string;
  /** Dark ink that stays readable on the tinted surface. */
  ink: string;
}

export const PHASES: readonly Phase[] = [
  {
    id: "riset",
    label: "Riset",
    color: "#C8553D",
    soft: "#FBECE8",
    ink: "#8E3523",
  },
  {
    id: "desain",
    label: "Desain",
    color: "#5B4FD6",
    soft: "#EEECFC",
    ink: "#3C339C",
  },
  {
    id: "teknologi",
    label: "Teknologi",
    color: "#0C7C86",
    soft: "#E3F3F5",
    ink: "#075961",
  },
  {
    id: "peluncuran",
    label: "Peluncuran",
    color: "#2F855A",
    soft: "#E4F2EA",
    ink: "#1E5C3D",
  },
] as const;

export const PHASE_BY_ID: Record<PhaseId, Phase> = PHASES.reduce(
  (map, phase) => {
    map[phase.id] = phase;
    return map;
  },
  {} as Record<PhaseId, Phase>,
);

export const DEFAULT_PHASE: PhaseId = "teknologi";

export function isPhaseId(value: unknown): value is PhaseId {
  return typeof value === "string" && value in PHASE_BY_ID;
}

export interface Task {
  id: string;
  title: string;
  /** Inclusive start date in YYYY-MM-DD. */
  start: string;
  /** Inclusive end date in YYYY-MM-DD. */
  end: string;
  progress: number;
  phase: PhaseId;
  assignee: string;
  notes: string;
  milestone: boolean;
}

export type TaskDraft = Omit<Task, "id">;

export interface ProjectState {
  version: 1;
  tasks: Task[];
}

export type ViewKey = "hari" | "minggu" | "bulan";

export interface ViewOption {
  key: ViewKey;
  label: string;
  dayWidth: number;
}

export const VIEW_OPTIONS: readonly ViewOption[] = [
  { key: "hari", label: "Hari", dayWidth: 44 },
  { key: "minggu", label: "Minggu", dayWidth: 28 },
  { key: "bulan", label: "Bulan", dayWidth: 12 },
] as const;

export const DEFAULT_VIEW: ViewKey = "minggu";

export function getViewOption(key: ViewKey): ViewOption {
  return VIEW_OPTIONS.find((option) => option.key === key) ?? VIEW_OPTIONS[1];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
