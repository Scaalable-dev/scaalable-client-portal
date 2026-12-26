import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Reusable server-side pagination bar with Prev/Next, page numbers, and custom page jump input.
 * Uses 0-based `page` for API compatibility while displaying 1-based page numbers to the user.
 */
export default function PaginationBar({
  page = 0,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  loading = false,
  onPageChange
}) {
  const safeTotalPages = Math.max(1, Number(totalPages) || 1)
  const safePage = Math.max(0, Math.min(safeTotalPages - 1, Number(page) || 0))
  const [jumpValue, setJumpValue] = useState(String(safePage + 1))

  useEffect(() => {
    setJumpValue(String(safePage + 1))
  }, [safePage])

  if (!totalItems) return null

  const startItem = safePage * pageSize + 1
  const endItem = Math.min(totalItems, (safePage + 1) * pageSize)

  function goTo(zeroBasedPage) {
    if (loading || !onPageChange) return
    const clamped = Math.max(0, Math.min(safeTotalPages - 1, zeroBasedPage))
    if (clamped !== safePage) {
      onPageChange(clamped)
    }
  }

  function handleJumpSubmit(e) {
    e.preventDefault()
    const parsed = Number.parseInt(jumpValue, 10)
    if (Number.isNaN(parsed)) {
      setJumpValue(String(safePage + 1))
      return
    }
    const clampedHuman = Math.max(1, Math.min(safeTotalPages, parsed))
    setJumpValue(String(clampedHuman))
    goTo(clampedHuman - 1)
  }

  // Build compact visible page buttons around current page
  const pages = []
  const maxButtons = 5
  let windowStart = Math.max(0, safePage - Math.floor(maxButtons / 2))
  let windowEnd = Math.min(safeTotalPages - 1, windowStart + maxButtons - 1)
  windowStart = Math.max(0, windowEnd - maxButtons + 1)
  for (let i = windowStart; i <= windowEnd; i++) {
    pages.push(i)
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        paddingTop: '14px',
        marginTop: '14px',
        borderTop: '1px solid var(--line)'
      }}
    >
      <span style={{ fontSize: '12.5px', color: '#64748b' }}>
        Showing <b>{startItem}–{endItem}</b> of <b>{totalItems}</b> · Page <b>{safePage + 1}</b> of <b>{safeTotalPages}</b>
      </span>

      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <button
          type="button"
          className="button button-outline button-small"
          disabled={loading || safePage <= 0}
          onClick={() => goTo(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={14} /> Prev
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            disabled={loading}
            onClick={() => goTo(p)}
            className={`button button-small ${p === safePage ? 'button-primary' : 'button-outline'}`}
            style={{ minWidth: '34px', justifyContent: 'center' }}
            aria-current={p === safePage ? 'page' : undefined}
          >
            {p + 1}
          </button>
        ))}

        <button
          type="button"
          className="button button-outline button-small"
          disabled={loading || safePage >= safeTotalPages - 1}
          onClick={() => goTo(safePage + 1)}
          aria-label="Next page"
        >
          Next <ChevronRight size={14} />
        </button>

        <form onSubmit={handleJumpSubmit} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginLeft: '4px' }}>
          <label htmlFor="page-jump-input" style={{ fontSize: '12px', color: '#64748b' }}>
            Page
          </label>
          <input
            id="page-jump-input"
            type="number"
            min={1}
            max={safeTotalPages}
            value={jumpValue}
            onChange={(e) => setJumpValue(e.target.value)}
            disabled={loading || safeTotalPages <= 1}
            aria-label="Custom page number"
            style={{
              width: '56px',
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid var(--line)',
              fontSize: '12.5px',
              textAlign: 'center'
            }}
          />
          <button
            type="submit"
            className="button button-outline button-small"
            disabled={loading || safeTotalPages <= 1}
          >
            Go
          </button>
        </form>
      </div>
    </div>
  )
}
