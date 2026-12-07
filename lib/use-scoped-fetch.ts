"use client";

import useSWR, { type SWRConfiguration } from "swr";
import { useEffect, useState, useSyncExternalStore } from "react";

// ============================================================
// Tab visibility hook
// ============================================================
export function usePageVisible() {
  const [visible, setVisible] = useState(
    typeof document !== "undefined" ? !document.hidden : true
  );

  useEffect(() => {
    const handler = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);

  return visible;
}

// ============================================================
// Scoped SWR — only fetches when tab visible + mounted
// ============================================================
export function useScopedFetch<T = unknown>(
  key: string | null,
  options?: SWRConfiguration<T>
) {
  const visible = usePageVisible();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const shouldFetch = key && mounted && visible;

  return useSWR<T>(shouldFetch ? key : null, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
    ...options,
  });
}
