import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page = 1, pages = 1, total = 0, limit = 20, onChange }) {
  const safePages = Math.max(1, Number(pages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safePages);
  const start = total ? (safePage - 1) * limit + 1 : 0;
  const end = Math.min(total, safePage * limit);

  const visible = [];
  const from = Math.max(1, safePage - 2);
  const to = Math.min(safePages, from + 4);
  for (let number = from; number <= to; number += 1) visible.push(number);

  return (
    <div className="pagination">
      <span className="pagination-info">Showing {start}–{end} of {total}</span>
      <div className="pagination-controls">
        <button type="button" className="btn btn-icon" disabled={safePage <= 1} onClick={() => onChange(safePage - 1)} aria-label="Previous page">
          <ChevronLeft size={17} />
        </button>
        {visible.map((number) => (
          <button
            key={number}
            type="button"
            className={`page-number ${number === safePage ? 'active' : ''}`}
            onClick={() => onChange(number)}
          >
            {number}
          </button>
        ))}
        <button type="button" className="btn btn-icon" disabled={safePage >= safePages} onClick={() => onChange(safePage + 1)} aria-label="Next page">
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}
