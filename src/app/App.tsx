import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { Shell } from './components/Shell'
import { Spinner, ToastProvider } from './components/ui'
import { ApiError, useMe } from './lib/api'
import { Deck } from './pages/Deck'
import { Flashcards } from './pages/Flashcards'
import { Grammar } from './pages/Grammar'
import { Placement } from './pages/Placement'
import { Learn } from './pages/Learn'
import { Library } from './pages/Library'
import { Listening } from './pages/Listening'
import { Speaking } from './pages/Speaking'
import { Match } from './pages/Match'
import { Numbers } from './pages/Numbers'
import { Review } from './pages/Review'
import { Settings } from './pages/Settings'
import { SetupNeeded, SignIn } from './pages/SignIn'
import { StatsPage } from './pages/Stats'
import { Topik } from './pages/Topik'
import { Books } from './pages/Books'
import { BookReader } from './pages/BookReader'
import { Vocabulary } from './pages/Vocabulary'
import { Writing } from './pages/Writing'

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15_000 } } })

function Gate() {
  const me = useMe()
  if (me.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (me.error instanceof ApiError && me.error.status === 401) return <SignIn />
  if (me.error) return <SetupNeeded message={me.error.message} />
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Library />} />
        <Route path="decks/:id" element={<Deck />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="grammar" element={<Grammar />} />
        <Route path="numbers" element={<Numbers />} />
        <Route path="vocabulary" element={<Vocabulary />} />
        <Route path="topik" element={<Topik />} />
        <Route path="books" element={<Books />} />
      <Route path="books/read/:file" element={<BookReader />} />
        <Route path="writing" element={<Writing />} />
        <Route path="speaking" element={<Speaking />} />
        <Route path="listening" element={<Listening />} />
        <Route path="placement" element={<Placement />} />
        <Route path="review" element={<Review />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="decks/:id/flashcards" element={<Flashcards />} />
      <Route path="decks/:id/learn" element={<Learn />} />
      <Route path="decks/:id/match" element={<Match />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <Gate />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
