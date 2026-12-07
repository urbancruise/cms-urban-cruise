"use client";

import { useCallback, useState } from "react";

export function usePagination(total: number, pageSize = 20) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = page > totalPages ? 1 : page;

  const next = useCallback(
    () => setPage(Math.min(currentPage + 1, totalPages)),
    [currentPage, totalPages]
  );
  const prev = useCallback(() => setPage(Math.max(currentPage - 1, 1)), [currentPage]);
  const goTo = useCallback(
    (p: number) => setPage(Math.min(Math.max(1, p), totalPages)),
    [totalPages]
  );
  const reset = useCallback(() => setPage(1), []);

  return {
    page: currentPage,
    totalPages,
    next,
    prev,
    goTo,
    reset,
    offset: (currentPage - 1) * pageSize,
  };
}
