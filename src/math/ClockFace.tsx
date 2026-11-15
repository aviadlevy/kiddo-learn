import type { KeyboardEvent, PointerEvent } from "react";
import { hourAt } from "./clock";

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const C = 100;

/**
 * A clock face at a whole hour, the minute hand on 12. With `onHourChange` the Child moves the hour hand,
 * by dragging anywhere on the face (it snaps to whole hours) or with the arrow keys.
 */
export default function ClockFace({ hour, onHourChange }: { hour: number; onHourChange?(hour: number): void }) {
  const set = (h: number) => { if (h !== hour) onHourChange?.(h); };
  const follow = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    set(hourAt(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)));
  };
  const step = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    set(((hour - 1 + by + 12) % 12) + 1);
  };
  const interactive = !!onHourChange;

  return (
    <svg
      viewBox="0 0 200 200"
      // An image's children are hidden from assistive tech, so the movable clock is no image: its hand is a slider.
      role={interactive ? undefined : "img"}
      aria-label={interactive ? undefined : `${hour}:00`}
      className={`w-full max-w-xs ${interactive ? "cursor-grab touch-none select-none" : ""}`}
      onPointerDown={interactive ? (e) => { e.currentTarget.setPointerCapture(e.pointerId); follow(e); } : undefined}
      onPointerMove={interactive ? (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e); } : undefined}
    >
      <circle cx={C} cy={C} r={96} className="fill-card stroke-primary" strokeWidth={6} />
      {HOURS.map((h) => {
        const a = (h * Math.PI) / 6;
        return (
          <text key={h} x={C + 76 * Math.sin(a)} y={C - 76 * Math.cos(a)} textAnchor="middle" dominantBaseline="central"
            className="fill-foreground font-display text-[20px] font-bold">{h}</text>
        );
      })}
      <line x1={C} y1={C} x2={C} y2={C - 70} className="stroke-muted-foreground" strokeWidth={4} strokeLinecap="round" />
      <g
        transform={`rotate(${hour * 30} ${C} ${C})`}
        {...(interactive && {
          role: "slider", "aria-label": "מחוג השעות", "aria-valuemin": 1, "aria-valuemax": 12, "aria-valuenow": hour,
          "aria-valuetext": `${hour}:00`, tabIndex: 0, onKeyDown: step,
        })}
      >
        <line x1={C} y1={C} x2={C} y2={C - 48} className="stroke-primary" strokeWidth={9} strokeLinecap="round" />
        {interactive && <circle cx={C} cy={C - 48} r={11} className="fill-primary" />}
      </g>
      <circle cx={C} cy={C} r={6} className="fill-foreground" />
    </svg>
  );
}
