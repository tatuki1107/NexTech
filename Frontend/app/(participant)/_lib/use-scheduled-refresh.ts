import { useEffect } from "react";
import { useEventClock } from "./use-event-clock";

// Fetch again at a release/end boundary, and when a suspended browser tab returns.
export function useScheduledRefresh(boundaries: Array<string | null | undefined>, refresh: () => void) {
  const now = useEventClock();
  const next = Math.min(...boundaries.flatMap((value) => value ? [new Date(value).getTime()] : []).filter((time) => time > now));
  useEffect(() => {
    const timer = Number.isFinite(next)
      ? window.setTimeout(refresh, Math.min(2_147_483_647, Math.max(1, next - Date.now() + 5))) : undefined;
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [next, refresh]);
}
