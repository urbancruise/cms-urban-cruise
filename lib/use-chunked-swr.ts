"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CHUNKED_CACHE_MAX_ENTRIES } from "./constants";

interface ChunkedOptions {
  endpoint: string;
  params?: Record<string, string | number | undefined>;
  pageSize?: number;
  dataKey: string;
  totalKey?: string;
  enabled?: boolean;
  refreshInterval?: number;
  noCache?: boolean;
}

interface CacheEntry {
  items: unknown[];
  total: number;
  ts: number;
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

const cache = new Map<string, CacheEntry>();

function cacheGet(key: string): CacheEntry | undefined {
  const hit = cache.get(key);
  if (hit) hit.ts = Date.now();
  return hit;
}

function cacheSet(key: string, items: unknown[], total: number) {
  cache.set(key, { items, total, ts: Date.now() });

  if (cache.size > CHUNKED_CACHE_MAX_ENTRIES) {
    // LRU eviction
    let oldestKey: string | null = null;
    let oldestTs = Infinity;
    for (const [k, v] of cache.entries()) {
      if (v.ts < oldestTs) {
        oldestTs = v.ts;
        oldestKey = k;
      }
    }
    if (oldestKey) cache.delete(oldestKey);
  }
}

export function useChunkedSWR<T>({
  endpoint,
  params = {},
  pageSize = 20,
  dataKey,
  totalKey = "total",
  enabled = true,
  refreshInterval = 0,
  noCache = false,
}: ChunkedOptions) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);

  const paramsKey = JSON.stringify(params);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const abortPendingRequest = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);
  const invalidatePendingRequests = useCallback(() => {
    requestIdRef.current++;
    abortPendingRequest();
  }, [abortPendingRequest]);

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

  const cacheKey = `${endpoint}::${paramsKey}::${pageSize}::0`;

  // ============================================================
  // First page (respects tab visibility + cache)
  // ============================================================
  useEffect(() => {
    const timer = setTimeout(() => {
      const requestId = ++requestIdRef.current;
      abortPendingRequest();

      if (!enabled || (typeof document !== "undefined" && document.hidden)) {
        setLoading(false);
        setInitialLoading(false);
        return;
      }

      const cached = cacheGet(cacheKey);
      if (cached) {
        setItems(cached.items as T[]);
        setTotal(cached.total);
        setHasMore(cached.items.length === pageSize && cached.items.length < cached.total);
        setLoading(false);
        setInitialLoading(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      setItems([]);
      setPage(0);
      setHasMore(true);
      setInitialLoading(true);
      setError("");

      void (async () => {
        try {
          setLoading(true);
          const res = await fetch(buildUrl(0), {
            cache: noCache ? "no-store" : "default",
            signal: controller.signal,
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || `HTTP ${res.status}`);
          }
          const data = await res.json();
          if (controller.signal.aborted || requestId !== requestIdRef.current) return;

          const chunk: T[] = data[dataKey] || [];
          const totalCount = Number(data[totalKey]) || chunk.length;

          setItems(chunk);
          setTotal(totalCount);
          setHasMore(chunk.length === pageSize && chunk.length < totalCount);
          cacheSet(cacheKey, chunk, totalCount);
        } catch (error) {
          if (
            !controller.signal.aborted &&
            requestId === requestIdRef.current &&
            !isAbortError(error)
          ) {
            setError(getErrorMessage(error));
          }
        } finally {
          if (!controller.signal.aborted && requestId === requestIdRef.current) {
            setInitialLoading(false);
            setLoading(false);
            if (abortRef.current === controller) abortRef.current = null;
          }
        }
      })();
    }, 0);

    return () => {
      clearTimeout(timer);
      invalidatePendingRequests();
    };
  }, [
    abortPendingRequest,
    invalidatePendingRequests,
    buildUrl,
    enabled,
    dataKey,
    pageSize,
    totalKey,
    paramsKey,
    endpoint,
    cacheKey,
    noCache,
  ]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    const nextPage = page + 1;
    abortPendingRequest();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    try {
      const res = await fetch(buildUrl(nextPage), {
        cache: noCache ? "no-store" : "default",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;

      const chunk: T[] = data[dataKey] || [];
      setItems((prev) => [...prev, ...chunk]);
      setPage(nextPage);
      setHasMore(chunk.length === pageSize);
    } catch (error) {
      if (
        !controller.signal.aborted &&
        requestId === requestIdRef.current &&
        !isAbortError(error)
      ) {
        setError(getErrorMessage(error));
      }
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoading(false);
        if (abortRef.current === controller) abortRef.current = null;
      }
    }
  }, [abortPendingRequest, loading, hasMore, page, buildUrl, dataKey, pageSize, noCache]);

  const refresh = useCallback(() => {
    cache.delete(cacheKey);
    abortPendingRequest();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;
    setPage(0);
    setHasMore(true);
    setInitialLoading(true);
    setError("");

    (async () => {
      try {
        setLoading(true);
        const res = await fetch(buildUrl(0), {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;

        const chunk: T[] = data[dataKey] || [];
        const totalCount = Number(data[totalKey]) || chunk.length;

        setItems(chunk);
        setTotal(totalCount);
        setHasMore(chunk.length === pageSize && chunk.length < totalCount);
        cacheSet(cacheKey, chunk, totalCount);
      } catch (error) {
        if (
          !controller.signal.aborted &&
          requestId === requestIdRef.current &&
          !isAbortError(error)
        ) {
          setError(getErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted && requestId === requestIdRef.current) {
          setInitialLoading(false);
          setLoading(false);
          if (abortRef.current === controller) abortRef.current = null;
        }
      }
    })();
  }, [abortPendingRequest, buildUrl, dataKey, pageSize, totalKey, cacheKey]);

  useEffect(() => {
    if (!refreshInterval || !enabled) return;
    const timer = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) refresh();
    }, refreshInterval);
    return () => clearInterval(timer);
  }, [enabled, refresh, refreshInterval]);

  return {
    items,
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
