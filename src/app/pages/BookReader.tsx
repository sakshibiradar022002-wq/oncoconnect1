import { ArrowLeft, ChevronLeft, ChevronRight, CheckCircle2, Eye, EyeOff, Sparkles, Undo2 } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc

import { DEFAULT_BOOKS, type BookProgress, loadProgress } from './Books'
import { generateStudy, loadStudy, type StudyPayload } from '../lib/api'

const PROGRESS_KEY = 'ewha_book_progress'

function saveProgress(p: BookProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
  } catch {
    /* ignore */
  }
}

type StudyTab = 'text' | 'flashcards' | 'quiz' | 'mindmap' | 'cheatsheet'

export function BookReader() {
  const { file: rawFile } = useParams()
  const file = rawFile ? decodeURIComponent(rawFile) : ''
  const book = DEFAULT_BOOKS.find((b) => b.file === file)

  const [page, setPage] = useState<number>(() => {
    const p = loadProgress()[file]
    return p?.page && p.page > 0 ? p.page : 1
  })
  const [progress, setProgress] = useState<BookProgress>(() => loadProgress())

  const [pagesText, setPagesText] = useState<string[] | null>(null)
  const [showPdf, setShowPdf] = useState(true)
  const [tab, setTab] = useState<StudyTab>('text')
  const [study, setStudy] = useState<StudyPayload | null>(null)
  const [studyHistory, setStudyHistory] = useState<StudyPayload[]>([])
  const [generating, setGenerating] = useState(false)
  const [genError, setGenError] = useState<string | null>(null)
  const [quizPicked, setQuizPicked] = useState<Record<number, number>>({})

  useEffect(() => {
    if (!file) return
    setPagesText(null)
    fetch(`/content/ewha/${file.replace('.pdf', '.json')}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown) => setPagesText(Array.isArray(data) ? (data as string[]) : []))
      .catch(() => setPagesText([]))
  }, [file])

  // Load any previously generated study for this page.
  useEffect(() => {
    if (!file) return
    setStudy(null)
    loadStudy(file, page)
      .then((res) => { if (res.cached) setStudy(res.items) })
      .catch(() => {})
  }, [file, page])

  useEffect(() => {
    if (!file) return
    setProgress((prev) => {
      const next = { ...prev, [file]: { page, completed: prev[file]?.completed ?? false } }
      if (book && page >= book.pages) next[file].completed = true
      saveProgress(next)
      return next
    })
  }, [page, file, book])

  if (!book) {
    return (
      <div>
        <Link to="/books" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent">
          <ArrowLeft className="size-4" /> Back to books
        </Link>
        <p className="mt-4 text-[14.5px] text-muted">This book could not be found.</p>
      </div>
    )
  }

  const total = book.pages
  const completed = progress[file]?.completed ?? false
  const pageText = pagesText ? (pagesText[page - 1] ?? '') : ''
  const hasText = pageText.trim().length > 0

  function go(next: number) {
    setPage(Math.min(Math.max(1, next), total))
    setQuizPicked({})
  }
  function markComplete() {
    setProgress((prev) => {
      const next = { ...prev, [file]: { page: total, completed: true } }
      saveProgress(next)
      setPage(total)
      return next
    })
  }

  async function handleGenerate(types: string[]) {
    if (!hasText) return
    setGenerating(true)
    setGenError(null)
    try {
      const res = await generateStudy(file, page, pageText, types)
      setStudyHistory((prev) => (study ? [...prev, study] : prev))
      setStudy(res.items)
      setTab(types.includes('flashcards') ? 'flashcards' : types.includes('quiz') ? 'quiz' : types.includes('mindmap') ? 'mindmap' : 'cheatsheet')
    } catch (e) {
      setGenError(e instanceof Error ? e.message : 'Generation failed.')
    } finally {
      setGenerating(false)
    }
  }

  function undoStudy() {
    setStudyHistory((prev) => {
      const last = prev[prev.length - 1]
      setStudy(last ?? null)
      return prev.slice(0, -1)
    })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/books" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent">
          <ArrowLeft className="size-4" /> Back to books
        </Link>
        <div className="flex items-center gap-3">
          {completed && (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent">
              <CheckCircle2 className="size-4" /> Completed
            </span>
          )}
          <span className="text-[13px] text-muted">
            Page {page} of {total}
          </span>
        </div>
      </div>

      <h1 className="mt-3 text-[22px] font-bold tracking-[-0.02em]">{book.label}</h1>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium disabled:opacity-40">
          <ChevronLeft className="size-4" /> Prev
        </button>
        <input type="number" min={1} max={total} value={page} onChange={(e) => { const n = Number(e.target.value); if (!Number.isNaN(n)) go(n) }} className="h-9 w-20 rounded-control border border-line bg-surface px-2 text-center text-[13.5px]" />
        <button type="button" onClick={() => go(page + 1)} disabled={page >= total} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium disabled:opacity-40">
          Next <ChevronRight className="size-4" />
        </button>
        <button type="button" onClick={() => setShowPdf((v) => !v)} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium">
          {showPdf ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {showPdf ? 'Hide PDF' : 'Show PDF'}
        </button>
        {studyHistory.length > 0 && (
          <button type="button" onClick={undoStudy} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium">
            <Undo2 className="size-4" /> Undo study
          </button>
        )}
        <button type="button" onClick={markComplete} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[13.5px] font-medium text-accent">
          Mark complete
        </button>
      </div>

      <div className={`mt-4 grid gap-4 ${showPdf ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {showPdf && (
          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
            <PdfViewer src={`/books/${book.file}`} page={page} />
          </div>
        )}
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex flex-wrap gap-2 border-b border-line pb-3">
            {(['text', 'flashcards', 'quiz', 'mindmap', 'cheatsheet'] as StudyTab[]).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-control px-3 py-1.5 text-[13px] font-medium ${tab === t ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg'}`}>
                {t === 'text' ? 'Page text' : t === 'flashcards' ? 'Flashcards' : t === 'quiz' ? 'Quiz' : t === 'mindmap' ? 'Mind map' : 'Cheat sheet'}
              </button>
            ))}
          </div>

          {tab === 'text' && (
            <div className="mt-3">
              {!pagesText && <p className="text-[13.5px] text-muted">Loading page text…</p>}
              {pagesText && !hasText && <p className="text-[13.5px] text-muted">No extractable text on this page (it may be scanned/image-based).</p>}
              {hasText && (
                <>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-[12.5px] text-muted">Select/copy text here if the PDF viewer does not allow selection.</p>
                    <button type="button" onClick={() => navigator.clipboard?.writeText(pageText)} className="inline-flex h-8 items-center rounded-control border border-line bg-surface px-2.5 text-[12.5px] font-medium">Copy page text</button>
                  </div>
                  <pre className="max-h-[68vh] overflow-auto whitespace-pre-wrap text-[13px] leading-relaxed text-fg">{pageText}</pre>
                </>
              )}
            </div>
          )}

          {tab !== 'text' && (
            <div className="mt-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => handleGenerate([tab === 'flashcards' ? 'flashcards' : tab === 'quiz' ? 'quiz' : tab === 'mindmap' ? 'mindmap' : 'cheatsheet'])} disabled={generating || !hasText} className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent px-3 text-[13.5px] font-medium text-white disabled:opacity-40">
                  <Sparkles className="size-4" /> {generating ? 'Generating…' : 'Generate this'}
                </button>
                <button type="button" onClick={() => handleGenerate(['flashcards', 'quiz', 'mindmap', 'cheatsheet'])} disabled={generating || !hasText} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium disabled:opacity-40">
                  Generate all
                </button>
              </div>
              {genError && <p className="mt-2 text-[13px] text-danger">{genError}</p>}
              {!study && !generating && <p className="mt-3 text-[13.5px] text-muted">No study content yet. Generate from the page text.</p>}

              {tab === 'flashcards' && study?.flashcards && (
                <ul className="mt-3 space-y-2">
                  {study.flashcards.map((c, i) => (
                    <li key={i} className="rounded-control border border-line bg-bg p-3">
                      <p className="text-[14px] font-semibold">{c.term}</p>
                      <p className="mt-1 text-[13.5px] text-muted">{c.definition}</p>
                    </li>
                  ))}
                </ul>
              )}

              {tab === 'quiz' && study?.quiz && (
                <div className="mt-3 space-y-4">
                  {study.quiz.map((q, qi) => (
                    <div key={qi} className="rounded-control border border-line bg-bg p-3">
                      <p className="text-[14px] font-semibold">{qi + 1}. {q.question}</p>
                      <div className="mt-2 space-y-1.5">
                        {q.options.map((opt, oi) => {
                          const picked = quizPicked[qi] === oi
                          const answered = quizPicked[qi] !== undefined
                          const correct = answered && oi === q.answerIndex
                          const wrong = answered && picked && oi !== q.answerIndex
                          return (
                            <button key={oi} type="button" disabled={answered} onClick={() => setQuizPicked((p) => ({ ...p, [qi]: oi }))} className={`block w-full rounded-control border px-3 py-2 text-left text-[13.5px] ${correct ? 'border-success bg-success-soft text-success' : wrong ? 'border-danger bg-danger-soft text-danger' : 'border-line bg-surface'}`}>
                              {opt}
                            </button>
                          )
                        })}
                      </div>
                      {quizPicked[qi] !== undefined && q.explanation && <p className="mt-2 text-[12.5px] text-muted">{q.explanation}</p>}
                    </div>
                  ))}
                </div>
              )}

              {tab === 'mindmap' && study?.mindmap && (
                <div className="mt-3">
                  <MindNode node={study.mindmap} />
                </div>
              )}

              {tab === 'cheatsheet' && study?.cheatsheet && (
                <div className="mt-3">
                  <h3 className="text-[15px] font-semibold">{study.cheatsheet.title}</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px]">
                    {study.cheatsheet.items.map((it, i) => <li key={i}>{it}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-[12.5px] text-muted">
        Tip: use the PDF viewer’s own zoom/search, or open the{' '}
        <a href={`/books/${book.file}`} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">
          full PDF
        </a>{' '}
        in a new tab.
      </p>
    </div>
  )
}

function PdfViewer({ src, page }: { src: string; page: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    const loadingTask = pdfjsLib.getDocument({ url: src } as any)
    loadingTask.promise
      .then(async (doc: any) => {
        if (cancelled) return
        const pdfPage = await doc.getPage(page)
        if (cancelled) return
        const viewport = pdfPage.getViewport({ scale: 1.15 })
        const canvas = canvasRef.current
        if (!canvas) return
        const context = canvas.getContext('2d')
        canvas.width = viewport.width
        canvas.height = viewport.height
        try { renderTaskRef.current?.cancel() } catch { /* ignore */ }
        const task = pdfPage.render({ canvasContext: context, viewport })
        renderTaskRef.current = task
        await task.promise
        if (!cancelled) setLoading(false)
      })
      .catch((e: any) => {
        if (cancelled) return
        if (e?.name === 'RenderingCancelledException') return
        setError(e?.message || 'Failed to load PDF.')
        setLoading(false)
      })
    return () => {
      cancelled = true
      try { renderTaskRef.current?.cancel() } catch { /* ignore */ }
      try { loadingTask.destroy() } catch { /* ignore */ }
    }
  }, [src, page])

  return (
    <div className="relative h-[78vh] overflow-auto bg-surface p-2">
      {loading && <p className="p-4 text-[13.5px] text-muted">Loading PDF page…</p>}
      {error && <p className="p-4 text-[13.5px] text-danger">{error}</p>}
      <canvas ref={canvasRef} className="mx-auto block max-w-full" />
    </div>
  )
}

function MindNode({ node }: { node: any }) {
  if (!node) return null
  return (
    <div className="ml-1 border-l border-line pl-3">
      <p className="text-[13.5px] font-medium">{node.title ?? node.label ?? node.name}</p>
      {Array.isArray(node.children) && node.children.length > 0 && (
        <div className="mt-1 space-y-1">
          {node.children.map((child: any, i: number) => (
            <MindNode key={i} node={child} />
          ))}
        </div>
      )}
    </div>
  )
}
