"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface ChunkedFetchOptions {
  endpoint: string;
  params?: Record<string, string | number | undefined>;
  pageSize?: number;
  dataKey: string;
  totalKey?: string;
  enabled?: boolean;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useChunkedFetch<T>({
  endpoint,
  params = {},
  pageSize = 20,
  dataKey,
  totalKey = "total",
  enabled = true,
}: ChunkedFetchOptions) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);

  const paramsKey = JSON.stringify(params);
  const abortRef = useRef<AbortController | null>(null);

  const buildUrl = useCallback(
    (pageIndex: number) => {
      const search = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== null) {
          search.set(k, String(v));
        }
      });
      search.set("limit", String(pageSize));
      search.set("offset", String(pageIndex * pageSize));
      return `${endpoint}?${search.toString()}`;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [endpoint, pageSize, paramsKey]
  );

  useEffect(() => {
    if (!enabled) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(() => {
      setItems([]);
      setPage(0);
      setHasMore(true);
      setInitialLoading(true);
      setError("");

      void (async () => {
        try {
          setLoading(true);
          const res = await fetch(buildUrl(0), {
            cache: "no-store",
            signal: controller.signal,
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Failed to load");

          const chunk: T[] = data[dataKey] || [];
          const totalCount = Number(data[totalKey]) || chunk.length;

          setItems(chunk);
          setTotal(totalCount);
          setHasMore(chunk.length === pageSize && chunk.length < totalCount);
        } catch (error) {
          if (!controller.signal.aborted && !isAbortError(error)) {
            setError(getErrorMessage(error));
          }
        } finally {
          if (!controller.signal.aborted) {
            setInitialLoading(false);
            setLoading(false);
          }
        }
      })();
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
      if (abortRef.current === controller) abortRef.current = null;
    };
  }, [buildUrl, enabled, dataKey, pageSize, totalKey]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    const nextPage = page + 1;
    try {
      const res = await fetch(buildUrl(nextPage), { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");

      const chunk: T[] = data[dataKey] || [];
      setItems((prev) => [...prev, ...chunk]);
      setPage(nextPage);
      setHasMore(chunk.length === pageSize);
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, page, buildUrl, dataKey, pageSize]);

  const refresh = useCallback(() => {
    setPage(0);
    setHasMore(true);
    setInitialLoading(true);
    setError("");

    (async () => {
      try {
        setLoading(true);
        const res = await fetch(buildUrl(0), { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load");

        const chunk: T[] = data[dataKey] || [];
        const totalCount = Number(data[totalKey]) || chunk.length;
        setItems(chunk);
        setTotal(totalCount);
        setHasMore(chunk.length === pageSize && chunk.length < totalCount);
      } catch (error) {
        setError(getErrorMessage(error));
      } finally {
        setInitialLoading(false);
        setLoading(false);
      }
    })();
  }, [buildUrl, dataKey, pageSize, totalKey]);

  return {
    items,
    setItems,
    total,
    page,
    loading,
    initialLoading,
    error,
    hasMore,
    loadMore,
    refresh,
  };
}
