"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Flag,
  Trash2,
  X,
} from "lucide-react";
import { addDays, isValidISO } from "@/lib/date";
import {
  MAX_ASSIGNEE_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  validateDraft,
} from "@/lib/tasks";
import {
  DEFAULT_PHASE,
  PHASES,
  PHASE_BY_ID,
  type Phase,
  type PhaseId,
  type Task,
  type TaskDraft,
} from "@/lib/types";

const MIN_DATE = "2020-01-01";
const MAX_DATE = "2035-12-31";

type FieldErrors = {
  title?: string;
  assignee?: string;
  dates?: string;
  notes?: string;
};

interface TaskDrawerProps {
  mode: "create" | "edit";
  task: Task | null;
  today: string;
  initialStart?: string | null;
  /** True while a confirmation dialog sits on top of the drawer. */
  paused?: boolean;
  onClose: () => void;
  onSubmit: (draft: TaskDraft) => void;
  onDelete?: (task: Task) => void;
}

function phaseStyle(phase: Phase): CSSProperties {
  return {
    "--phase": phase.color,
    "--phase-soft": phase.soft,
    "--phase-ink": phase.ink,
  } as CSSProperties;
}

export default function TaskDrawer({
  mode,
  task,
  today,
  initialStart,
  paused = false,
  onClose,
  onSubmit,
  onDelete,
}: TaskDrawerProps) {
  const fieldId = useId();
  const titleId = `${fieldId}-heading`;
  const titleInputRef = useRef<HTMLInputElement>(null);

  const fallbackStart =
    initialStart && isValidISO(initialStart) ? initialStart : today;
  const initialStartDate = task ? task.start : fallbackStart;
  const initialEndDate = task ? task.end : addDays(fallbackStart, 4);

  const [title, setTitle] = useState(task?.title ?? "");
  const [phase, setPhase] = useState<PhaseId>(task?.phase ?? DEFAULT_PHASE);
  const [start, setStart] = useState(initialStartDate);
  const [end, setEnd] = useState(initialEndDate);
  const [milestone, setMilestone] = useState(task?.milestone ?? false);
  const [progress, setProgress] = useState(task?.progress ?? 0);
  const [assignee, setAssignee] = useState(task?.assignee ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});

  const phaseInfo = PHASE_BY_ID[phase];

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }, 60);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || paused) return;
      event.preventDefault();
      onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, paused]);

  function clearError(key: keyof FieldErrors) {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function handleStartChange(value: string) {
    setStart(value);
    if (milestone) setEnd(value);
    clearError("dates");
  }

  function toggleMilestone() {
    const next = !milestone;
    setMilestone(next);
    if (next) setEnd(start);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateDraft({
      title,
      start,
      end,
      progress,
      phase,
      assignee,
      notes,
      milestone,
    });

    if (!result.ok || !result.value) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    onSubmit(result.value);
  }

  const progressTrack = `linear-gradient(to right, ${phaseInfo.color} 0%, ${phaseInfo.color} ${progress}%, #ebe7df ${progress}%, #ebe7df 100%)`;

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} aria-hidden="true" />
      <aside
        className="task-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={phaseStyle(phaseInfo)}
      >
        <div className="drawer-head">
          <span className="drawer-head-icon" aria-hidden="true">
            {milestone ? <Flag size={17} /> : <CalendarDays size={17} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.13em] text-ink-muted">
              {mode === "create" ? "Tugas baru" : "Detail tugas"}
            </p>
            <h2
              id={titleId}
              className="mt-0.5 truncate text-[17px] font-extrabold tracking-[-0.025em] text-ink"
            >
              {title.trim() ||
                (mode === "create" ? "Tugas tanpa nama" : "Sunting tugas")}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Tutup panel"
            title="Tutup (Esc)"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="drawer-body flex flex-col gap-5">
            {/* Title ------------------------------------------------- */}
            <div>
              <label className="field-label" htmlFor={`${fieldId}-title`}>
                Nama tugas
              </label>
              <input
                ref={titleInputRef}
                id={`${fieldId}-title`}
                className={`field-input ${errors.title ? "has-error" : ""}`}
                type="text"
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                placeholder="Contoh: Uji kegunaan prototipe"
                autoComplete="off"
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={
                  errors.title ? `${fieldId}-title-error` : undefined
                }
                onChange={(event) => {
                  setTitle(event.target.value);
                  clearError("title");
                }}
              />
              {errors.title ? (
                <p
                  id={`${fieldId}-title-error`}
                  className="field-error"
                  role="alert"
                >
                  <AlertCircle size={12} aria-hidden="true" />
                  {errors.title}
                </p>
              ) : (
                <p className="field-hint">
                  {title.trim().length}/{MAX_TITLE_LENGTH} karakter
                </p>
              )}
            </div>

            {/* Phase ------------------------------------------------- */}
            <fieldset>
              <legend className="field-label">Fase</legend>
              <div className="grid grid-cols-2 gap-2">
                {PHASES.map((option) => {
                  const active = option.id === phase;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={`phase-chip ${active ? "is-active" : ""}`}
                      style={phaseStyle(option)}
                      aria-pressed={active}
                      onClick={() => setPhase(option.id)}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: option.color }}
                        aria-hidden="true"
                      />
                      <span className="flex-1 truncate">{option.label}</span>
                      {active ? (
                        <Check
                          size={13}
                          strokeWidth={2.6}
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Dates ------------------------------------------------- */}
            <div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="field-label"
                    htmlFor={`${fieldId}-start`}
                  >
                    {milestone ? "Tanggal milestone" : "Mulai"}
                  </label>
                  <input
                    id={`${fieldId}-start`}
                    className={`field-input ${errors.dates ? "has-error" : ""}`}
                    type="date"
                    value={start}
                    min={MIN_DATE}
                    max={MAX_DATE}
                    aria-invalid={errors.dates ? true : undefined}
                    aria-describedby={
                      errors.dates ? `${fieldId}-dates-error` : undefined
                    }
                    onChange={(event) => handleStartChange(event.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor={`${fieldId}-end`}>
                    Selesai
                  </label>
                  <input
                    id={`${fieldId}-end`}
                    className={`field-input ${errors.dates ? "has-error" : ""}`}
                    type="date"
                    value={milestone ? start : end}
                    min={start || MIN_DATE}
                    max={MAX_DATE}
                    disabled={milestone}
                    aria-invalid={errors.dates ? true : undefined}
                    aria-describedby={
                      errors.dates ? `${fieldId}-dates-error` : undefined
                    }
                    onChange={(event) => {
                      setEnd(event.target.value);
                      clearError("dates");
                    }}
                  />
                </div>
              </div>
              {errors.dates ? (
                <p
                  id={`${fieldId}-dates-error`}
                  className="field-error"
                  role="alert"
                >
                  <AlertCircle size={12} aria-hidden="true" />
                  {errors.dates}
                </p>
              ) : (
                <p className="field-hint">
                  {milestone
                    ? "Milestone selalu satu tanggal."
                    : "Tanggal selesai sudah termasuk hari kerja tugas."}
                </p>
              )}
            </div>

            {/* Milestone toggle -------------------------------------- */}
            <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#e8e4dc] bg-[#fbfaf7] px-4 py-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[13px] font-bold tracking-[-0.01em] text-ink">
                  <Flag size={13} aria-hidden="true" />
                  Jadikan milestone
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-soft">
                  Satu tanggal penting tanpa rentang durasi.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={milestone}
                aria-label="Jadikan milestone"
                className="switch"
                onClick={toggleMilestone}
              />
            </div>

            {/* Progress ---------------------------------------------- */}
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <label
                  className="field-label !mb-0"
                  htmlFor={`${fieldId}-progress`}
                >
                  Progres
                </label>
                <span className="progress-value">{progress}%</span>
              </div>
              <input
                id={`${fieldId}-progress`}
                className="progress-range"
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                style={{ background: progressTrack }}
                aria-valuetext={`${progress} persen`}
                onChange={(event) => setProgress(Number(event.target.value))}
              />
              <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-ink-muted">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Assignee ---------------------------------------------- */}
            <div>
              <label className="field-label" htmlFor={`${fieldId}-assignee`}>
                Penanggung jawab{" "}
                <span className="font-medium normal-case tracking-normal text-ink-muted">
                  (opsional)
                </span>
              </label>
              <input
                id={`${fieldId}-assignee`}
                className="field-input"
                type="text"
                value={assignee}
                maxLength={MAX_ASSIGNEE_LENGTH}
                placeholder="Nama anggota tim"
                autoComplete="off"
                onChange={(event) => setAssignee(event.target.value)}
              />
            </div>

            {/* Notes ------------------------------------------------- */}
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <label
                  className="field-label !mb-0"
                  htmlFor={`${fieldId}-notes`}
                >
                  Catatan{" "}
                  <span className="font-medium normal-case tracking-normal text-ink-muted">
                    (opsional)
                  </span>
                </label>
                <span className="font-mono text-[10px] font-medium text-ink-muted">
                  {notes.length}/{MAX_NOTES_LENGTH}
                </span>
              </div>
              <textarea
                id={`${fieldId}-notes`}
                className="field-input"
                rows={3}
                value={notes}
                maxLength={MAX_NOTES_LENGTH}
                placeholder="Konteks, tautan, atau hal yang perlu diketahui tim…"
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </div>

          <div className="drawer-foot">
            {mode === "edit" && task && onDelete ? (
              <button
                type="button"
                className="icon-button is-danger"
                onClick={() => onDelete(task)}
                aria-label={`Hapus tugas ${task.title}`}
                title="Hapus tugas"
              >
                <Trash2 size={17} aria-hidden="true" />
              </button>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={onClose}
              >
                Batal
              </button>
              <button type="submit" className="btn-primary">
                <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                {mode === "create" ? "Tambah tugas" : "Simpan perubahan"}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </>
  );
}
