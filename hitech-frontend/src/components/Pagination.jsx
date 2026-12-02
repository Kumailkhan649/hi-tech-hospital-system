export default function Pagination({ currentPage, lastPage, onPageChange }) {
  if (lastPage <= 1) return null

  return (
    <nav className="d-flex justify-content-between align-items-center mt-3">
      <span className="text-muted small">Page {currentPage} of {lastPage}</span>
      <div className="d-flex gap-2">
        <button
          className="btn btn-sm btn-outline-secondary"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Previous
        </button>
        <button
          className="btn btn-sm btn-outline-secondary"
          disabled={currentPage === lastPage}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  )
}