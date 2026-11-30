import { useState } from "react";

export function useListPagination(rows, scope, pageSize = 20) {
  const [selection, setSelection] = useState({ scope, page: 1 });
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = selection.scope === scope ? Math.min(selection.page, totalPages) : 1;
  const items = rows.slice((page - 1) * pageSize, page * pageSize);
  return { items, page, totalPages, setPage: (next) => setSelection({ scope, page: next }) };
}
