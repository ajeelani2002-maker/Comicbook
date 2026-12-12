import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Maximize2,
  Minimize2,
  Moon,
  ScrollText,
  Sun,
  X,
} from 'lucide-react';
import { updateComicChapter } from '../lib/api';
import type { ComicChapter } from '../types';
import { ProtectedPageImage } from './ProtectedPageImage';

interface ComicReaderModalProps {
  token: string;
  comic: ComicChapter;
  onClose: () => void;
  onProgressSaved: (comic: ComicChapter) => void;
}

export function ComicReaderModal({
  token,
  comic,
  onClose,
  onProgressSaved,
}: ComicReaderModalProps) {
  const [readMode, setReadMode] = useState<'flip' | 'scroll'>('flip');
  const [darkroom, setDarkroom] = useState(true);
  const [fitMode, setFitMode] = useState<'height' | 'width'>('height');
  const [currentPage, setCurrentPage] = useState<number>(() =>
    Math.max(0, Math.min(comic.lastReadPage, Math.max(0, comic.pages.length - 1)))
  );

  const lastSyncedPageRef = useRef<number>(comic.lastReadPage);
  const scrollPageRefs = useRef<Array<HTMLDivElement | null>>([]);

  const totalPages = comic.pages.length;

  const goToPage = (index: number) => {
    const clamped = Math.max(0, Math.min(index, Math.max(0, totalPages - 1)));
    setCurrentPage(clamped);
    if (readMode === 'scroll') {
      scrollPageRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (readMode === 'flip' && (e.key === 'ArrowRight' || e.key === ' ')) {
        e.preventDefault();
        setCurrentPage((p) => Math.min(p + 1, Math.max(0, totalPages - 1)));
      } else if (readMode === 'flip' && e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentPage((p) => Math.max(0, p - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, readMode, totalPages]);

  // Debounced server progress sync
  useEffect(() => {
    if (currentPage === lastSyncedPageRef.current) return;
    const timer = window.setTimeout(() => {
      lastSyncedPageRef.current = currentPage;
      updateComicChapter(token, comic.id, { lastReadPage: currentPage })
        .then((res) => onProgressSaved(res.comic))
        .catch(() => {
          // Non-blocking progress update
        });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [currentPage, comic.id, token, onProgressSaved]);

  const activePage = comic.pages[currentPage];

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${
        darkroom ? 'bg-[#0B0B0C] text-[#F5F5F4]' : 'bg-[#FAF9F6] text-[#141413]'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Reading ${comic.title}`}
    >
      {/* Top Reader Controls */}
      <header
        className={`flex flex-wrap items-center justify-between gap-4 border-b px-5 py-3 ${
          darkroom ? 'border-white/10 bg-[#111113]' : 'border-black/10 bg-white'
        }`}
      >
        <div className="min-w-0 flex items-center gap-3">
          <h2 className="truncate font-display text-base font-semibold sm:text-lg">
            {comic.title}
          </h2>
          {comic.chapterNumber && (
            <span
              className={`hidden sm:inline text-xs ${
                darkroom ? 'text-white/55' : 'text-[#71716A]'
              }`}
            >
              · {comic.chapterNumber}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Read Mode Toggle */}
          <div
            className={`flex items-center rounded-lg p-1 ${
              darkroom ? 'bg-white/8' : 'bg-[#F2F0EB]'
            }`}
          >
            <button
              type="button"
              onClick={() => setReadMode('flip')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                readMode === 'flip'
                  ? darkroom
                    ? 'bg-white/15 text-white'
                    : 'bg-white text-[#141413] shadow-xs'
                  : darkroom
                  ? 'text-white/65 hover:text-white'
                  : 'text-[#575651] hover:text-[#141413]'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span>Page Flip</span>
            </button>
            <button
              type="button"
              onClick={() => setReadMode('scroll')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                readMode === 'scroll'
                  ? darkroom
                    ? 'bg-white/15 text-white'
                    : 'bg-white text-[#141413] shadow-xs'
                  : darkroom
                  ? 'text-white/65 hover:text-white'
                  : 'text-[#575651] hover:text-[#141413]'
              }`}
            >
              <ScrollText className="h-3.5 w-3.5" />
              <span>Vertical Scroll</span>
            </button>
          </div>

          {/* Fit Toggle */}
          <button
            type="button"
            onClick={() => setFitMode((m) => (m === 'height' ? 'width' : 'height'))}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              darkroom
                ? 'border-white/12 bg-white/5 text-white/85 hover:bg-white/10'
                : 'border-black/12 bg-white text-[#141413] hover:bg-[#F2F0EB]'
            }`}
          >
            {fitMode === 'height' ? (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Fit Width</span>
              </>
            ) : (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Fit Page</span>
              </>
            )}
          </button>

          {/* Darkroom / Paper Toggle */}
          <button
            type="button"
            onClick={() => setDarkroom((d) => !d)}
            aria-label={darkroom ? 'Switch to light paper surface' : 'Switch to darkroom surface'}
            className={`rounded-lg border p-2 transition-colors cursor-pointer ${
              darkroom
                ? 'border-white/12 bg-white/5 text-white/85 hover:bg-white/10'
                : 'border-black/12 bg-white text-[#141413] hover:bg-[#F2F0EB]'
            }`}
          >
            {darkroom ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92D20] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B92217] transition-colors whitespace-nowrap cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Main Reading Viewport */}
      {readMode === 'flip' ? (
        <div className="relative flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
          {activePage ? (
            <div className="relative flex max-w-full items-center justify-center">
              <ProtectedPageImage
                token={token}
                comicId={comic.id}
                pageId={activePage.id}
                alt={`${comic.title} — Page ${currentPage + 1}`}
                darkSurface={darkroom}
                className={
                  fitMode === 'height'
                    ? 'max-h-[calc(100vh-145px)] w-auto max-w-full rounded-sm object-contain shadow-2xl'
                    : 'w-full max-w-4xl h-auto rounded-sm object-contain shadow-2xl'
                }
              />
            </div>
          ) : (
            <p className="text-sm opacity-60">This chapter has no pages yet.</p>
          )}

          {/* Left / Right Side Flip Controls */}
          {totalPages > 1 && (
            <>
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 0}
                aria-label="Previous page"
                className={`fixed left-4 top-1/2 -translate-y-1/2 rounded-full border p-3 transition-opacity disabled:opacity-20 cursor-pointer ${
                  darkroom
                    ? 'border-white/15 bg-black/70 text-white hover:bg-black'
                    : 'border-black/15 bg-white/90 text-[#141413] hover:bg-white shadow-md'
                }`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= totalPages - 1}
                aria-label="Next page"
                className={`fixed right-4 top-1/2 -translate-y-1/2 rounded-full border p-3 transition-opacity disabled:opacity-20 cursor-pointer ${
                  darkroom
                    ? 'border-white/15 bg-black/70 text-white hover:bg-black'
                    : 'border-black/15 bg-white/90 text-[#141413] hover:bg-white shadow-md'
                }`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-3">
            {comic.pages.map((page, index) => (
              <div
                key={page.id}
                ref={(el) => {
                  scrollPageRefs.current[index] = el;
                }}
                onMouseEnter={() => setCurrentPage(index)}
                className="w-full flex flex-col items-center"
              >
                <ProtectedPageImage
                  token={token}
                  comicId={comic.id}
                  pageId={page.id}
                  alt={`${comic.title} — Page ${index + 1}`}
                  darkSurface={darkroom}
                  className={
                    fitMode === 'height'
                      ? 'max-h-[92vh] w-auto max-w-full object-contain'
                      : 'w-full h-auto object-contain'
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Page Scrubber */}
      {totalPages > 0 && (
        <footer
          className={`border-t px-5 py-3 ${
            darkroom ? 'border-white/10 bg-[#111113]' : 'border-black/10 bg-white'
          }`}
        >
          <div className="mx-auto flex max-w-3xl items-center gap-4">
            <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
              Page {currentPage + 1} / {totalPages}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0, totalPages - 1)}
              value={currentPage}
              onChange={(e) => goToPage(Number(e.target.value))}
              aria-label="Jump to comic page"
              className="flex-1 accent-[#D92D20] cursor-pointer"
            />
            <span
              className={`hidden sm:inline text-xs whitespace-nowrap ${
                darkroom ? 'text-white/55' : 'text-[#71716A]'
              }`}
            >
              {readMode === 'flip' ? 'Use ← / → keys' : 'Continuous Scroll'}
            </span>
          </div>
        </footer>
      )}
    </div>
  );
}
