"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { AlertCircle, CalendarPlus, Plus, SearchX, User } from "lucide-react";
import {
  dayNumber,
  diffDays,
  formatLong,
  formatRange,
  formatShort,
  isWeekend,
  weekdayShort,
} from "@/lib/date";
import {
  durationDays,
  getTaskStatus,
  shiftTaskDates,
  type DragMode,
  type Timeline,
} from "@/lib/tasks";
import {
  PHASE_BY_ID,
  getInitials,
  type Phase,
  type Task,
} from "@/lib/types";

type EmptyKind = "none" | "filter" | "empty";

interface DragState {
  taskId: string;
  mode: DragMode;
  originX: number;
  deltaDays: number;
  dragging: boolean;
}

interface GanttChartProps {
  /** Filtered tasks in display order. */
  tasks: Task[];
  totalCount: number;
  today: string;
  timeline: Timeline;
  dayWidth: number;
  activeTaskId: string | null;
  emptyKind: EmptyKind;
  scrollRef: RefObject<HTMLDivElement | null>;
  onOpenTask: (taskId: string) => void;
  onCommitDrag: (taskId: string, next: { start: string; end: string }) => void;
  onCreateAt: (iso: string) => void;
  onAddTask: () => void;
  onClearFilters: () => void;
}

function phaseStyle(phase: Phase): CSSProperties {
  return {
    "--phase": phase.color,
    "--phase-soft": phase.soft,
    "--phase-ink": phase.ink,
  } as CSSProperties;
}

export default function GanttChart({
  tasks,
  totalCount,
  today,
  timeline,
  dayWidth,
  activeTaskId,
  emptyKind,
  scrollRef,
  onOpenTask,
  onCommitDrag,
  onCreateAt,
  onAddTask,
  onClearFilters,
}: GanttChartProps) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    return () => {
      document.body.classList.remove("is-dragging");
    };
  }, []);

  const todayIndex = diffDays(timeline.start, today);
  const todayInRange =
    todayIndex >= 0 && todayIndex < timeline.days.length;
  const totalWidth = timeline.days.length * dayWidth;

  function displayTask(task: Task): Task {
    if (!drag || drag.taskId !== task.id || !drag.dragging) return task;
    const dates = shiftTaskDates(task, drag.mode, drag.deltaDays);
    return { ...task, start: dates.start, end: dates.end };
  }

  function beginDrag(
    event: ReactPointerEvent<HTMLElement>,
    task: Task,
    mode: DragMode,
  ) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();

    const initial: DragState = {
      taskId: task.id,
      mode: task.milestone ? "move" : mode,
      originX: event.clientX,
      deltaDays: 0,
      dragging: false,
    };
    dragRef.current = initial;
    setDrag(initial);

    function cleanup() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.body.classList.remove("is-dragging");
      dragRef.current = null;
      setDrag(null);
    }

    function onMove(moveEvent: PointerEvent) {
      const current = dragRef.current;
      if (!current) return;
      const dx = moveEvent.clientX - current.originX;
      const next: DragState = {
        ...current,
        deltaDays: Math.round(dx / dayWidth),
        dragging: current.dragging || Math.abs(dx) > 3,
      };
      dragRef.current = next;
      setDrag(next);
      if (next.dragging) document.body.classList.add("is-dragging");
    }

    function onUp() {
      const final = dragRef.current;
      cleanup();
      if (!final) return;
      const nextDates = shiftTaskDates(task, final.mode, final.deltaDays);
      const changed =
        nextDates.start !== task.start || nextDates.end !== task.end;
      if (changed) {
        onCommitDrag(task.id, nextDates);
      } else if (!final.dragging) {
        onOpenTask(task.id);
      }
    }

    function onCancel() {
      cleanup();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  }

  function openTaskWithKeyboard(
    event: ReactKeyboardEvent<HTMLElement>,
    taskId: string,
  ) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onOpenTask(taskId);
  }

  function handleRowDoubleClick(event: ReactMouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.floor((event.clientX - rect.left) / dayWidth);
    const safeIndex = Math.min(
      timeline.days.length - 1,
      Math.max(0, index),
    );
    onCreateAt(timeline.days[safeIndex]);
  }

  const hasTasks = tasks.length > 0;
  const emptyTitle =
    emptyKind === "filter" ? "Tidak ada yang cocok" : "Belum ada tugas";
  const emptyCopy =
    emptyKind === "filter"
      ? "Coba kata kunci lain atau tampilkan semua fase."
      : "Tambahkan tugas pertama untuk mulai menyusun linimasa.";

  return (
    <div
      className="gantt-scroll"
      ref={scrollRef}
      tabIndex={0}
      role="region"
      aria-label={`Linimasa proyek. Hari ini ${formatLong(today)}.`}
      style={{ "--day-w": `${dayWidth}px` } as CSSProperties}
    >
      <div className="flex min-w-max items-stretch">
        {/* Task list ------------------------------------------------ */}
        <aside className="gantt-side sticky left-0 z-30 shrink-0">
          <div className="gantt-side-head sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold tracking-[-0.01em] text-ink">
                Daftar tugas
              </span>
              <span className="count-pill">
                {hasTasks || totalCount === 0
                  ? tasks.length === totalCount
                    ? tasks.length
                    : `${tasks.length}/${totalCount}`
                  : "0"}
              </span>
            </div>
            <p>Klik tugas untuk melihat atau menyunting detail</p>
          </div>

          {hasTasks ? (
            tasks.map((task) => {
              const shown = displayTask(task);
              const phase = PHASE_BY_ID[task.phase];
              const status = getTaskStatus(shown, today);
              const overdue = status.tone === "overdue";
              return (
                <button
                  key={task.id}
                  type="button"
                  className={`side-row ${activeTaskId === task.id ? "is-active" : ""}`}
                  style={phaseStyle(phase)}
                  onClick={() => onOpenTask(task.id)}
                  aria-label={`Buka detail tugas ${task.title}`}
                >
                  <span className="side-row-dot" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="side-row-title">{task.title}</span>
                    <span
                      className={`side-row-meta ${overdue ? "is-overdue" : ""}`}
                    >
                      {overdue ? (
                        <AlertCircle
                          size={11}
                          strokeWidth={2.4}
                          aria-hidden="true"
                          className="shrink-0"
                        />
                      ) : null}
                      <span className="truncate">
                        {shown.milestone
                          ? `${formatShort(shown.start)} · Milestone`
                          : formatRange(shown.start, shown.end)}
                      </span>
                    </span>
                  </span>
                  {task.assignee ? (
                    <span className="avatar" title={task.assignee}>
                      {getInitials(task.assignee)}
                    </span>
                  ) : (
                    <span className="avatar is-empty" title="Belum ditugaskan">
                      <User size={11} aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="side-empty">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2eee7] text-ink">
                {emptyKind === "filter" ? (
                  <SearchX size={19} strokeWidth={1.9} aria-hidden="true" />
                ) : (
                  <CalendarPlus size={19} strokeWidth={1.9} aria-hidden="true" />
                )}
              </span>
              <div>
                <p className="text-[14px] font-bold tracking-[-0.015em] text-ink">
                  {emptyTitle}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                  {emptyCopy}
                </p>
              </div>
              <button
                type="button"
                className="btn-primary btn-compact"
                onClick={emptyKind === "filter" ? onClearFilters : onAddTask}
              >
                {emptyKind === "filter" ? (
                  "Hapus filter"
                ) : (
                  <>
                    <Plus size={14} strokeWidth={2.4} aria-hidden="true" />
                    Tambah tugas
                  </>
                )}
              </button>
            </div>
          )}
        </aside>

        {/* Timeline ------------------------------------------------- */}
        <div className="gantt-main" style={{ width: totalWidth }}>
          <div className="gantt-head sticky top-0 z-20">
            <div className="month-row">
              {timeline.months.map((month) => (
                <div
                  key={month.key}
                  className="month-cell"
                  style={{
                    left: month.startIndex * dayWidth,
                    width: month.count * dayWidth,
                  }}
                >
                  {month.label}
                </div>
              ))}
            </div>
            <div className="day-row">
              {timeline.days.map((day, index) => {
                const isToday = day === today;
                const weekend = isWeekend(day);
                const compact = dayWidth < 22;
                const wide = dayWidth >= 40;
                return (
                  <div
                    key={day}
                    className={[
                      "day-cell",
                      weekend && !isToday ? "is-weekend" : "",
                      isToday ? "is-today" : "",
                      compact ? "is-compact" : "",
                      wide ? "is-wide" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{ left: index * dayWidth, width: dayWidth }}
                    aria-hidden="true"
                  >
                    {!compact ? (
                      <span className="dow">{weekdayShort(day)}</span>
                    ) : null}
                    <span className="dom">{dayNumber(day)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="timeline-body">
            <div className="weekend-layer" aria-hidden="true">
              {timeline.days.map((day, index) =>
                isWeekend(day) ? (
                  <div
                    key={day}
                    className="weekend-col"
                    style={{ left: index * dayWidth, width: dayWidth }}
                  />
                ) : null,
              )}
            </div>

            {todayInRange ? (
              <div
                className="today-line"
                style={{ left: todayIndex * dayWidth + dayWidth / 2 }}
                aria-hidden="true"
              />
            ) : null}

            {hasTasks ? (
              tasks.map((task) => {
                const shown = displayTask(task);
                const phase = PHASE_BY_ID[task.phase];
                const style = phaseStyle(phase);
                const active = activeTaskId === task.id;
                const dragging = drag?.taskId === task.id && drag.dragging;
                const startIndex = diffDays(timeline.start, shown.start);

                if (task.milestone) {
                  const left = startIndex * dayWidth + dayWidth / 2 - 10;
                  return (
                    <div
                      key={task.id}
                      className={`gantt-row ${active ? "is-active" : ""}`}
                      onDoubleClick={handleRowDoubleClick}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        className={`gantt-milestone ${dragging ? "is-dragging" : ""}`}
                        style={{ ...style, left }}
                        aria-label={`Milestone ${task.title}, ${formatLong(shown.start)}. Seret untuk memindahkan atau tekan Enter untuk membuka detail.`}
                        title={`${task.title} · ${formatShort(shown.start)} · Milestone`}
                        onPointerDown={(event) =>
                          beginDrag(event, task, "move")
                        }
                        onDoubleClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) =>
                          openTaskWithKeyboard(event, task.id)
                        }
                      >
                        <span className="diamond" aria-hidden="true" />
                        {dayWidth >= 22 ? (
                          <span className="milestone-label">{task.title}</span>
                        ) : null}
                      </div>
                    </div>
                  );
                }

                const span = durationDays(shown);
                const barWidth = span * dayWidth - 4;
                const width = Math.max(barWidth, dayWidth >= 20 ? 18 : 10);
                const left = startIndex * dayWidth + 2;
                const showLabel = width >= 54;
                const showPercent = width >= 124;
                const complete = shown.progress >= 100;
                const narrow = width < 30;

                return (
                  <div
                    key={task.id}
                    className={`gantt-row ${active ? "is-active" : ""}`}
                    onDoubleClick={handleRowDoubleClick}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      className={[
                        "gantt-bar",
                        complete ? "is-complete" : "",
                        narrow ? "is-narrow" : "",
                        dragging ? "is-dragging" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={{ ...style, left, width }}
                      aria-label={`${task.title}, ${formatRange(shown.start, shown.end)}, progres ${shown.progress}%. Seret untuk memindahkan atau tekan Enter untuk membuka detail.`}
                      title={`${task.title} · ${formatRange(shown.start, shown.end)} · ${shown.progress}%`}
                      onPointerDown={(event) => beginDrag(event, task, "move")}
                      onDoubleClick={(event) => event.stopPropagation()}
                      onKeyDown={(event) => openTaskWithKeyboard(event, task.id)}
                    >
                      {showLabel ? (
                        <span className="bar-label">{task.title}</span>
                      ) : null}
                      {showPercent ? (
                        <span className="bar-pct">{shown.progress}%</span>
                      ) : null}
                      <span
                        className="bar-progress"
                        style={{ width: `${shown.progress}%` }}
                        aria-hidden="true"
                      />
                      <span
                        className="bar-handle is-start"
                        onPointerDown={(event) =>
                          beginDrag(event, task, "resize-start")
                        }
                        aria-hidden="true"
                      />
                      <span
                        className="bar-handle is-end"
                        onPointerDown={(event) =>
                          beginDrag(event, task, "resize-end")
                        }
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="empty-grid" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
