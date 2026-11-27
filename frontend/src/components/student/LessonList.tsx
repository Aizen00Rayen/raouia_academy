import { CheckCircle2, Circle, PlayCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseModule, VideoLesson } from "@/pages/Courses";

/** Play order: module by module (in module order), then lessons without a module;
 * inside a group, by lesson order. Numbering, "continue" and auto-advance use it. */
export function orderLessons(lessons: VideoLesson[] = [], modules: CourseModule[] = []): VideoLesson[] {
  const rank = new Map([...modules].sort((a, b) => a.order - b.order).map((m, i) => [m.id, i]));
  const groupOf = (l: VideoLesson) => (l.module != null && rank.has(l.module) ? rank.get(l.module)! : rank.size);
  return [...lessons].sort((a, b) => groupOf(a) - groupOf(b) || a.order - b.order);
}

interface Props {
  lessons: VideoLesson[]; // already in play order
  modules?: CourseModule[];
  completed: number[];
  activeId: number;
  onSelect: (id: number) => void;
  formatDuration: (seconds: number) => string;
}

// Lessons grouped by module, numbered in play order. Lessons without a module
// come last, under "Other lessons" (or with no heading if the course has no modules).
const LessonList = ({ lessons, modules = [], completed, activeId, onSelect, formatDuration }: Props) => {
  const { t } = useTranslation();
  const number = new Map(lessons.map((l, i) => [l.id, i + 1]));
  const ordered = [...modules].sort((a, b) => a.order - b.order);
  const known = new Set(ordered.map((m) => m.id));
  const groups = [
    ...ordered.map((m) => ({ key: `m${m.id}`, title: m.title, items: lessons.filter((l) => l.module === m.id) })),
    {
      key: "rest",
      title: ordered.length ? t("studentDashboard.player.otherLessons") : null,
      items: lessons.filter((l) => !l.module || !known.has(l.module)),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <div>
      {groups.map((g) => (
        <section key={g.key} aria-label={g.title ?? undefined}>
          {g.title && (
            <h4 className="px-4 pt-4 pb-2 text-sm font-bold text-foreground">
              {g.title}
              <span className="ms-2 font-normal text-muted-foreground">
                {g.items.filter((l) => completed.includes(l.id)).length}/{g.items.length}
              </span>
            </h4>
          )}
          <ol>
            {g.items.map((l) => {
              const done = completed.includes(l.id);
              const active = l.id === activeId;
              return (
                <li key={l.id}>
                  <button
                    onClick={() => onSelect(l.id)}
                    aria-current={active ? "true" : undefined}
                    className={`w-full text-start px-4 py-3 flex items-start gap-3 transition-colors hover:bg-muted/60 border-s-2 ${
                      active ? "bg-primary/10 border-primary" : "border-transparent"
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-primary" aria-label={t("studentDashboard.player.completed")} />
                      ) : active ? (
                        <PlayCircle className="w-4 h-4 text-primary" />
                      ) : (
                        <Circle className="w-4 h-4 text-muted-foreground/50" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-sm font-medium leading-snug ${active ? "text-primary" : done ? "text-muted-foreground" : ""}`}>
                        {number.get(l.id)}. {l.title}
                      </span>
                      <span className="block text-xs text-muted-foreground mt-0.5" dir="ltr">{formatDuration(l.duration_seconds)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
};

export default LessonList;
