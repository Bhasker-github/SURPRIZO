"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

const REFRESH_INTERVAL_MS = 60_000;

function currentTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function DashboardRefreshControl() {
  const router = useRouter();
  const [lastRefreshRequested, setLastRefreshRequested] = useState("");

  const refresh = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    setLastRefreshRequested(currentTime());
    router.refresh();
  }, [router]);

  useEffect(() => {
    setLastRefreshRequested(currentTime());
    const interval = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refresh]);

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
      <span>Auto-refreshes every minute · checked {lastRefreshRequested || "—"}</span>
      <button
        type="button"
        onClick={refresh}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 font-semibold text-slate-200 transition hover:bg-white/10"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Refresh
      </button>
    </div>
  );
}
