import { ArrowRight, BookOpen, GripVertical } from 'lucide-react'
import { Link } from 'react-router'
import { useEffect, useState } from 'react'

export const DEFAULT_BOOKS = [
  { label: 'Ewha Korean 1', file: 'level1.pdf', pages: 142 },
  { label: 'Ewha Korean 3-1', file: 'level3-1.pdf', pages: 177 },
  { label: 'Ewha Korean 3-2', file: 'level3-2.pdf', pages: 199 },
  { label: 'Ewha Korean 4', file: 'level4.pdf', pages: 220 },
  { label: 'Ewha Korean 5', file: 'level5.pdf', pages: 221 },
  { label: 'Ewha Korean 6', file: 'level6.pdf', pages: 221 },
  { label: 'Ewha Korean Study Guide 3-1', file: 'ewha-korean-study-guide-3-1.pdf', pages: 125 },
  { label: 'Ewha Korean Study Guide 3-2', file: 'ewha-korean-study-guide-3-2.pdf', pages: 139 },
  { label: 'Ewha Korean Workbook 1-1', file: 'ewha-korean-workbook-1-1.pdf', pages: 109 },
  { label: 'Ewha Korean Workbook 1-2', file: 'ewha-korean-workbook-1-2.pdf', pages: 120 },
  { label: 'Ewha Korean Workbook 3-1', file: 'ewha-korean-workbook-3-1.pdf', pages: 113 },
  { label: 'Ewha Korean Workbook 3-2', file: 'ewha-korean-workbook-3-2.pdf', pages: 125 },
  { label: 'Ewha Korean Workbook 4', file: 'ewha-korean-workbook-4.pdf', pages: 153 },
  { label: 'Ewha Korean Workbook 5', file: 'ewha-korean-workbook-5.pdf', pages: 153 },
  { label: 'Ewha Korean Workbook 6', file: 'ewha-korean-workbook-6.pdf', pages: 153 },
]

const STORAGE_KEY = 'ewha_books_order'
const PROGRESS_KEY = 'ewha_book_progress'

export type BookProgress = Record<string, { page: number; completed: boolean }>

export function loadProgress(): BookProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as BookProgress
      if (parsed && typeof parsed === 'object') return parsed
    }
  } catch {
    /* ignore */
  }
  return {}
}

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
  const [progress, setProgress] = useState<BookProgress>(() => loadProgress())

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

  useEffect(() => {
    const onStorage = () => setProgress(loadProgress())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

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

  const totalBooks = books.length
  const completedBooks = books.filter((b) => progress[b.file]?.completed).length
  const totalPages = books.reduce((n, b) => n + b.pages, 0)
  const studiedPages = books.reduce((n, b) => n + Math.min(progress[b.file]?.page ?? 0, b.pages), 0)

  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Reference</p>
      <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">Ewha books</h1>
      <p className="mt-1 max-w-2xl text-[14.5px] text-muted">
        The Ewha Korean textbooks these units are built from. Read page by page, or open the PDF in a new tab. Drag the handle to rearrange.
      </p>

      <div className="mt-4 flex flex-wrap gap-4 text-[13px] text-muted">
        <span>{completedBooks}/{totalBooks} books completed</span>
        <span>{studiedPages}/{totalPages} pages studied</span>
      </div>

      <h2 className="mt-6 text-[16px] font-semibold">Textbooks</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {books.map((b, i) => {
          const p = progress[b.file]
          const page = p?.page ?? 0
          const done = p?.completed ?? false
          return (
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
                <Link
                  to={`/books/read/${encodeURIComponent(b.file)}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <span className="grid size-10 place-items-center rounded-[13px] bg-accent-soft text-accent">
                    <BookOpen className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{b.label}</span>
                    <span className="mt-0.5 block text-[12.5px] text-muted">
                      {b.file} · {b.pages} pages
                      {page > 0 && !done && ` · page ${page} of ${b.pages}`}
                      {done && ' · completed'}
                    </span>
                  </span>
                  <ArrowRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href={`/books/${b.file}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[12px] font-medium text-accent hover:underline"
                  title="Open PDF in a new tab"
                >
                  PDF
                </a>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
