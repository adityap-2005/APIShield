export default function ListPagination({ pagination, label }) {
  const { page, totalPages, setPage } = pagination;
  if (totalPages < 2) return null;
  return (
    <nav aria-label={`${label} pagination`} className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span aria-live="polite" className="text-gray-300">Page {page} of {totalPages}</span>
      <button type="button" className="btn-secondary" disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>
  );
}
