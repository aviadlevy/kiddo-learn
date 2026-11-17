import { Navigate, useLocation } from "react-router-dom";
import type { Grade } from "@/family/rules";

/** Router state a Math page leaves for the hub: where to continue once a Grade is picked. */
type HubState = { next?: unknown } | null;

/** Back to the Math hub from a page the Grade can't play; with no Grade yet, the hub returns here once one is picked. */
export function BackToMathHub({ grade }: { grade: Grade | null }) {
  const { pathname } = useLocation();
  return <Navigate to="/math" replace state={grade === null ? { next: pathname } : null} />;
}

/** The Math page that sent the device to the hub for lack of a Grade, if any. */
export function useMathPageToContinue(): string | undefined {
  const next = (useLocation().state as HubState)?.next;
  return typeof next === "string" && next.startsWith("/math/") ? next : undefined;
}
