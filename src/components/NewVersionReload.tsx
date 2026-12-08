import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { isHub } from "@/guide/Guide";

/** Least time between two checks, so moving between hubs doesn't fetch index.html each time. */
const CHECK_EVERY_MS = 60_000;

const moduleScript = (doc: Document) => doc.querySelector('script[type="module"][src]')?.getAttribute("src") ?? null;

/**
 * Whether the server now serves another build than the one running: its index.html names another hashed script.
 * False offline, and where nothing is built (no script, or the same dev entry).
 */
export async function newVersionOut(fetchPage: typeof fetch = fetch): Promise<boolean> {
  const running = moduleScript(document);
  if (!running) return false;
  try {
    const res = await fetchPage("/", { cache: "no-store" });
    if (!res.ok) return false;
    const served = moduleScript(new DOMParser().parseFromString(await res.text(), "text/html"));
    return served !== null && served !== running;
  } catch {
    return false;
  }
}

const reloadPage = () => window.location.reload();

/**
 * Reloads the app once a new version is out, so a device left open through a deploy doesn't ask for hashed assets that are gone
 * (Pandi's voice, Sticker art). Only on a hub, where a reload loses nothing: checked on arriving at one and on coming back to the foreground.
 * shortcut: a device that never returns to a hub keeps the old build, and its missing assets fail; check mid-round too (e.g. on a 404) if that bites.
 */
export default function NewVersionReload({ check = newVersionOut, reload = reloadPage }: { check?: () => Promise<boolean>; reload?: () => void }) {
  const { pathname } = useLocation();
  const onHub = isHub(pathname);
  const onHubNow = useRef(onHub);
  onHubNow.current = onHub;
  const lastCheck = useRef(-Infinity);

  useEffect(() => {
    const maybeReload = async () => {
      if (!onHubNow.current || document.visibilityState !== "visible" || Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = Date.now();
      if (!(await check())) return;
      if (onHubNow.current) reload();
      // The Child left the hub while the check was under way: the next hub checks again at once.
      else lastCheck.current = -Infinity;
    };
    void maybeReload();
    document.addEventListener("visibilitychange", maybeReload);
    return () => document.removeEventListener("visibilitychange", maybeReload);
    // Each hub arrived at, also from another hub.
  }, [onHub && pathname, check, reload]);

  return null;
}
