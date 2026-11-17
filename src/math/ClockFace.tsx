import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { addMinutes, dragHour, dragMinute, formatTime, grabbedHand, handAngles, minuteAt, type Time } from "./clock";

/** A round's clock: as big as fits on a phone with the Exercise, its answer and ✓ (or הבא); bigger held sideways, beside the Exercise. */
export const ROUND_CLOCK = "w-[min(20rem,30dvh)] short:w-[min(20rem,50dvh)]";

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const C = 100;
type Hand = "hour" | "minute";
const KEY_STEP: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

/**
 * A clock face showing `time`. With `onChange` the Child moves its hands, by dragging (the long hand snaps
 * to five minutes and carries the hour across 12; the short hand jumps whole hours) or with the arrow keys.
 */
export default function ClockFace({ time, onChange, className = "w-full max-w-xs" }: { time: Time; onChange?(time: Time): void; className?: string }) {
  const angles = handAngles(time);
  const label = formatTime(time);
  const set = (t: Time) => { if (t.hour !== time.hour || t.minute !== time.minute) onChange?.(t); };
  // The hand grabbed on pointer down, kept while dragging.
  const dragging = useRef<Hand>("minute");
  const follow = (e: PointerEvent<SVGSVGElement>, grab: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    // The face is 200 units across, whatever its size on screen.
    if (grab) dragging.current = grabbedHand(time, dx, dy, (Math.hypot(dx, dy) * 200) / r.width);
    set(dragging.current === "hour" ? dragHour(time, dx, dy) : dragMinute(time, minuteAt(dx, dy)));
  };
  const interactive = !!onChange;
  const handProps = (hand: Hand) => interactive && {
    role: "slider", tabIndex: 0, "aria-valuetext": label,
    ...(hand === "hour"
      ? { "aria-label": "מחוג השעות", "aria-valuemin": 1, "aria-valuemax": 12, "aria-valuenow": time.hour }
      : { "aria-label": "מחוג הדקות", "aria-valuemin": 0, "aria-valuemax": 55, "aria-valuenow": time.minute }),
    onKeyDown: (e: KeyboardEvent) => {
      const by = KEY_STEP[e.key];
      if (!by) return;
      e.preventDefault();
      set(addMinutes(time, by * (hand === "hour" ? 60 : 5)));
    },
  };

  return (
    <svg
      viewBox="0 0 200 200"
      // An image's children are hidden from assistive tech, so the movable clock is no image: its hands are sliders.
      role={interactive ? undefined : "img"}
      aria-label={interactive ? undefined : label}
      className={`${className} ${interactive ? "cursor-grab touch-none select-none" : ""}`}
      onPointerDown={interactive ? (e) => { e.currentTarget.setPointerCapture(e.pointerId); follow(e, true); } : undefined}
      onPointerMove={interactive ? (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e, false); } : undefined}
    >
      <circle cx={C} cy={C} r={96} className="fill-card stroke-primary" strokeWidth={6} />
      {HOURS.map((h) => {
        const a = (h * Math.PI) / 6;
        return (
          <text key={h} x={C + 76 * Math.sin(a)} y={C - 76 * Math.cos(a)} textAnchor="middle" dominantBaseline="central"
            className="fill-foreground font-display text-[20px] font-bold">{h}</text>
        );
      })}
      <g transform={`rotate(${angles.minute} ${C} ${C})`} {...handProps("minute")}>
        <line x1={C} y1={C} x2={C} y2={C - 70} className="stroke-muted-foreground" strokeWidth={5} strokeLinecap="round" />
        {interactive && <circle cx={C} cy={C - 70} r={9} className="fill-muted-foreground" />}
      </g>
      <g transform={`rotate(${angles.hour} ${C} ${C})`} {...handProps("hour")}>
        <line x1={C} y1={C} x2={C} y2={C - 48} className="stroke-primary" strokeWidth={9} strokeLinecap="round" />
        {interactive && <circle cx={C} cy={C - 48} r={11} className="fill-primary" />}
      </g>
      <circle cx={C} cy={C} r={6} className="fill-foreground" />
    </svg>
  );
}
