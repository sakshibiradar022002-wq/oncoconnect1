import { ArrowRight, BookOpen, GripVertical } from 'lucide-react'
import { useEffect, useState } from 'react'

const DEFAULT_BOOKS = [
  { label: 'Ewha Korean 1', file: 'level1.pdf' },
  { label: 'Ewha Korean 3-1', file: 'level3-1.pdf' },
  { label: 'Ewha Korean 3-2', file: 'level3-2.pdf' },
  { label: 'Ewha Korean 4', file: 'level4.pdf' },
  { label: 'Ewha Korean 5', file: 'level5.pdf' },
  { label: 'Ewha Korean 6', file: 'level6.pdf' },
  { label: 'Ewha Korean Study Guide 3-1', file: 'ewha-korean-study-guide-3-1.pdf' },
  { label: 'Ewha Korean Study Guide 3-2', file: 'ewha-korean-study-guide-3-2.pdf' },
  { label: 'Ewha Korean Workbook 1-1', file: 'ewha-korean-workbook-1-1.pdf' },
  { label: 'Ewha Korean Workbook 1-2', file: 'ewha-korean-workbook-1-2.pdf' },
  { label: 'Ewha Korean Workbook 3-1', file: 'ewha-korean-workbook-3-1.pdf' },
  { label: 'Ewha Korean Workbook 3-2', file: 'ewha-korean-workbook-3-2.pdf' },
  { label: 'Ewha Korean Workbook 4', file: 'ewha-korean-workbook-4.pdf' },
  { label: 'Ewha Korean Workbook 5', file: 'ewha-korean-workbook-5.pdf' },
  { label: 'Ewha Korean Workbook 6', file: 'ewha-korean-workbook-6.pdf' },
]

const STORAGE_KEY = 'ewha_books_order'

function loadOrder(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as string[]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_BOOKS.map((b) => b.file)
}

export function Books() {
  const [order, setOrder] = useState<string[]>(() => loadOrder())
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  // Keep order in sync with the known book list (append any missing).
  useEffect(() => {
    const known = new Set(DEFAULT_BOOKS.map((b) => b.file))
    setOrder((prev) => {
      const filtered = prev.filter((f) => known.has(f))
      const missing = DEFAULT_BOOKS.map((b) => b.file).filter((f) => !filtered.includes(f))
      const next = [...filtered, ...missing]
      return next
    })
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(order))
  }, [order])

  const byFile = Object.fromEntries(DEFAULT_BOOKS.map((b) => [b.file, b]))
  const books = order.map((f) => byFile[f]).filter(Boolean)

  function handleDragStart(i: number) {
    setDragIndex(i)
  }
  function handleDragOver(e: React.DragEvent, i: number) {
    e.preventDefault()
    if (dragIndex === null || dragIndex === i) return
    setOrder((prev) => {
      const next = [...prev]
      const [moved] = next.splice(dragIndex, 1)
      next.splice(i, 0, moved)
      return next
    })
    setDragIndex(i)
  }
  function handleDragEnd() {
    setDragIndex(null)
  }

  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Reference</p>
      <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">Ewha books</h1>
      <p className="mt-1 max-w-2xl text-[14.5px] text-muted">
        The Ewha Korean textbooks these units are built from. Open a book in a new tab. Drag the handle to rearrange.
      </p>

      <h2 className="mt-6 text-[16px] font-semibold">Textbooks</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {books.map((b, i) => (
          <li
            key={b.file}
            draggable
            onDragStart={() => handleDragStart(i)}
            onDragOver={(e) => handleDragOver(e, i)}
            onDragEnd={handleDragEnd}
            className="cursor-move"
          >
            <div className="group flex items-center gap-3 rounded-card bg-surface px-5 py-3.5 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop">
              <span className="grid size-6 place-items-center text-faint">
                <GripVertical className="size-4" />
              </span>
              <a
                href={`/books/${b.file}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 flex-1 items-center gap-3"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="grid size-10 place-items-center rounded-[13px] bg-accent-soft text-accent">
                  <BookOpen className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{b.label}</span>
                  <span className="mt-0.5 block text-[12.5px] text-muted">{b.file}</span>
                </span>
                <ArrowRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}