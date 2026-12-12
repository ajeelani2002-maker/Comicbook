import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Lock, Plus, Search, Settings2 } from 'lucide-react';
import { ApiError, fetchComics, formatBytes, formatDate, logoutAccount } from '../lib/api';
import type { ComicChapter, UserProfile, VaultStats } from '../types';
import { AccountSettings } from './AccountSettings';
import { ComicReaderModal } from './ComicReaderModal';
import { ManageChapterModal } from './ManageChapterModal';
import { ProtectedPageImage } from './ProtectedPageImage';
import { UploadStudio } from './UploadStudio';

interface VaultDashboardProps {
  token: string;
  user: UserProfile;
  initialStats: VaultStats;
  onTokenRotated: (newToken: string, updatedUser: UserProfile) => void;
  onSignedOut: () => void;
}

type ActiveView = 'library' | 'upload' | 'account';
type SortMode = 'recent' | 'title' | 'pages';

export function VaultDashboard({
  token,
  user,
  initialStats,
  onTokenRotated,
  onSignedOut,
}: VaultDashboardProps) {
  const [activeView, setActiveView] = useState<ActiveView>('library');
  const [comics, setComics] = useState<ComicChapter[]>([]);
  const [stats, setStats] = useState<VaultStats>(initialStats);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [seriesFilter, setSeriesFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('recent');

  const [readingComic, setReadingComic] = useState<ComicChapter | null>(null);
  const [managingComic, setManagingComic] = useState<ComicChapter | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchComics(token);
      setComics(res.comics);
      setStats(res.stats);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSignedOut();
        return;
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to load your comic library.');
    } finally {
      setLoading(false);
    }
  }, [token, onSignedOut]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const handleSignOut = async () => {
    try {
      await logoutAccount(token);
    } catch {
      // Clear local session regardless
    }
    onSignedOut();
  };

  const uniqueSeries = useMemo(() => {
    const set = new Set<string>();
    for (const c of comics) {
      if (c.seriesName.trim()) set.add(c.seriesName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [comics]);

  const filteredComics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = comics.filter((c) => {
      if (seriesFilter !== 'all' && c.seriesName.trim() !== seriesFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.seriesName.toLowerCase().includes(q) ||
        c.chapterNumber.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortMode === 'pages') {
      return [...list].sort((a, b) => b.pageCount - a.pageCount);
    }
    return [...list].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [comics, searchQuery, seriesFilter, sortMode]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-black/8 bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveView('library')}
            className="font-display text-xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
          >
            KomaVault
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#575651]">
            <button
              type="button"
              onClick={() => setActiveView('library')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'library'
                  ? 'text-[#141413] underline underline-offset-4'
                  : 'hover:text-[#141413]'
              }`}
            >
              Library
            </button>
            <button
              type="button"
              onClick={() => setActiveView('upload')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'upload'
                  ? 'text-[#141413] underline underline-offset-4'
                  : 'hover:text-[#141413]'
              }`}
            >
              Upload
            </button>
            <button
              type="button"
              onClick={() => setActiveView('account')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'account'
                  ? 'text-[#141413] underline underline-offset-4'
                  : 'hover:text-[#141413]'
              }`}
            >
              Account
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="whitespace-nowrap shrink-0 hover:text-[#D92D20] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('upload')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92D20] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B92217] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Upload Chapter</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {activeView === 'upload' && (
          <UploadStudio
            token={token}
            existingSeries={uniqueSeries}
            onUploaded={(newComic, nextStats) => {
              setComics((prev) => [newComic, ...prev]);
              setStats(nextStats);
              setActiveView('library');
            }}
            onCancel={() => setActiveView('library')}
          />
        )}

        {activeView === 'account' && (
          <AccountSettings
            token={token}
            user={user}
            stats={stats}
            onTokenRotated={onTokenRotated}
            onAccountDeleted={onSignedOut}
            onBack={() => setActiveView('library')}
          />
        )}

        {activeView === 'library' && (
          <section className="mx-auto max-w-7xl px-6 py-8">
            {/* Vault Header & Tabular Summary */}
            <div className="flex flex-col gap-5 border-b border-black/8 pb-7 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-medium text-[#D92D20]">
                  Private Archive · {user.username}
                </p>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-4xl">
                  Your Comic Library
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#575651] tabular-nums">
                  <span>{stats.comicCount} chapters</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.totalPages} pages</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(stats.totalBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#141413] font-medium">
                    <Lock className="h-3.5 w-3.5 text-[#D92D20]" />
                    Owner-only access
                  </span>
                </div>
              </div>

              {/* Search, Series Filter & Sort Controls */}
              {comics.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71716A]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search title or series..."
                      aria-label="Search comics"
                      className="w-full rounded-lg border border-black/15 bg-white py-2 pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:outline-none"
                    />
                  </div>

                  {uniqueSeries.length > 0 && (
                    <select
                      value={seriesFilter}
                      onChange={(e) => setSeriesFilter(e.target.value)}
                      aria-label="Filter by series"
                      className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All Series</option>
                      {uniqueSeries.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    aria-label="Sort comics"
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:outline-none cursor-pointer"
                  >
                    <option value="recent">Recently Updated</option>
                    <option value="title">Title A–Z</option>
                    <option value="pages">Most Pages</option>
                  </select>
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-6 rounded-xl border border-[#D92D20]/30 bg-[#D92D20]/8 px-4 py-3 text-sm font-medium text-[#B42318]"
              >
                {errorMsg}
              </div>
            )}

            {loading ? (
              <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="animate-pulse space-y-3"
                  >
                    <div className="aspect-[3/4] rounded-xl bg-[#E8E5DD]" />
                    <div className="h-4 w-2/3 rounded bg-[#E8E5DD]" />
                    <div className="h-3 w-1/2 rounded bg-[#E8E5DD]" />
                  </div>
                ))}
              </div>
            ) : comics.length === 0 ? (
              <div className="mt-12 rounded-2xl border border-black/10 bg-white px-8 py-14 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-[#D92D20]" />
                <h2 className="mt-4 font-display text-2xl font-bold text-[#141413]">
                  Your private vault is empty
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#575651]">
                  Upload your first comic chapter in PNG, JPG, WebP, or GIF format. Only your account can read what you upload here, from any device you sign in on.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('upload')}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#D92D20] px-5 py-3 text-sm font-semibold text-white hover:bg-[#B92217] transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Upload First Comic Chapter</span>
                </button>
              </div>
            ) : filteredComics.length === 0 ? (
              <div className="mt-12 rounded-2xl border border-black/10 bg-white px-6 py-12 text-center">
                <p className="font-display text-lg font-semibold text-[#141413]">
                  No chapters match your search
                </p>
                <p className="mt-1 text-sm text-[#575651]">
                  Try clearing your search query or switching series filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSeriesFilter('all');
                  }}
                  className="mt-4 rounded-lg border border-black/15 bg-[#FAF9F6] px-4 py-2 text-sm font-medium text-[#141413] hover:bg-[#F2F0EB] cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredComics.map((comic) => {
                  const progressPct =
                    comic.pageCount > 1
                      ? Math.round(((comic.lastReadPage + 1) / comic.pageCount) * 100)
                      : 100;

                  return (
                    <article key={comic.id} className="group flex flex-col">
                      <button
                        type="button"
                        onClick={() => setReadingComic(comic)}
                        className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-black/10 bg-[#F2F0EB] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D92D20] cursor-pointer"
                      >
                        <ProtectedPageImage
                          token={token}
                          comicId={comic.id}
                          pageId={comic.coverPageId}
                          alt={`${comic.title} cover`}
                          fallbackLabel={comic.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </button>

                      <div className="mt-3.5 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-[#71716A] truncate">
                          <span>{comic.seriesName || 'Standalone'}</span>
                          {comic.chapterNumber && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{comic.chapterNumber}</span>
                            </>
                          )}
                        </div>

                        <h2 className="font-display text-lg font-semibold leading-snug text-[#141413] line-clamp-1">
                          <button
                            type="button"
                            onClick={() => setReadingComic(comic)}
                            className="text-left hover:text-[#D92D20] transition-colors cursor-pointer"
                          >
                            {comic.title}
                          </button>
                        </h2>

                        <p className="text-xs text-[#575651] tabular-nums">
                          {comic.pageCount} {comic.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                          {comic.lastReadPage > 0
                            ? `Page ${comic.lastReadPage + 1}/${comic.pageCount}`
                            : formatDate(comic.updatedAt)}
                        </p>

                        {comic.lastReadPage > 0 && comic.pageCount > 1 && (
                          <div className="h-1 w-full overflow-hidden rounded-full bg-black/8">
                            <div
                              className="h-full bg-[#D92D20] transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-black/8 pt-3">
                        <button
                          type="button"
                          onClick={() => setReadingComic(comic)}
                          className="flex-1 rounded-lg bg-[#141413] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2B2B28] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {comic.lastReadPage > 0 ? 'Continue Reading' : 'Read Chapter'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setManagingComic(comic)}
                          aria-label={`Manage ${comic.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-black/12 bg-white px-3 py-2 text-xs font-semibold text-[#141413] hover:bg-[#F2F0EB] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                          <span>Manage</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {readingComic && (
        <ComicReaderModal
          token={token}
          comic={readingComic}
          onClose={() => setReadingComic(null)}
          onProgressSaved={(updated) => {
            setComics((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            setReadingComic((curr) => (curr && curr.id === updated.id ? updated : curr));
          }}
        />
      )}

      {managingComic && (
        <ManageChapterModal
          token={token}
          comic={managingComic}
          onUpdated={(updated, nextStats) => {
            setComics((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            setManagingComic(updated);
            if (nextStats) setStats(nextStats);
          }}
          onDeleted={(deletedId, nextStats) => {
            setComics((prev) => prev.filter((c) => c.id !== deletedId));
            setStats(nextStats);
            setManagingComic(null);
          }}
          onClose={() => setManagingComic(null)}
        />
      )}
    </div>
  );
}
