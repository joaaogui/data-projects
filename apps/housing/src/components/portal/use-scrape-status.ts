import { useCallback, useEffect, useRef, useState } from "react";
import type { ScrapeJobStatus } from "@/types/housing";

export function useScrapeStatus(refreshDatasetFromServer: () => Promise<void>) {
  const [scrapeStatus, setScrapeStatus] = useState<ScrapeJobStatus>({
    jobId: "none",
    status: "idle",
  });
  const prevScrapeStatusRef = useRef<ScrapeJobStatus["status"]>("idle");
  const fetchScrapeStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/scrape/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as ScrapeJobStatus;
      setScrapeStatus(data);
      if (
        prevScrapeStatusRef.current === "running" &&
        data.status === "completed"
      ) {
        void refreshDatasetFromServer();
      }
      prevScrapeStatusRef.current = data.status;
    } catch {
      // Ignore polling errors
    }
  }, [refreshDatasetFromServer]);

  useEffect(() => {
    void fetchScrapeStatus();
  }, [fetchScrapeStatus]);

  useEffect(() => {
    if (scrapeStatus.status !== "running") return;
    const interval = setInterval(() => {
      void fetchScrapeStatus();
    }, 1500);
    return () => clearInterval(interval);
  }, [scrapeStatus.status, fetchScrapeStatus]);

  return { scrapeStatus, setScrapeStatus, prevScrapeStatusRef };
}

export function useSnapshotRefresh(updatedAt: string | undefined, refresh: () => void) {
  useEffect(() => {
    const controller = new AbortController();
    const check = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/snapshot/version", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const latest = await response.json();
        if (!controller.signal.aborted && latest.updatedAt &&
          (!updatedAt || Date.parse(latest.updatedAt) > Date.parse(updatedAt))) refresh();
      } catch { /* Keep the current list when offline. */ }
    };
    const timer = window.setInterval(check, 300_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [updatedAt, refresh]);
}
