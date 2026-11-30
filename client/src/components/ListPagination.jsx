export default function ListPagination({ pagination, label }) {
  const { page, totalPages, setPage } = pagination;
  if (totalPages < 2) return null;
  return (
    <nav aria-label={`${label} pagination`} className="flex items-center gap-3 text-sm">
      <button type="button" className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span aria-live="polite">{label} · Page {page} of {totalPages}</span>
      <button type="button" className="btn-secondary" disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>
  );
}
