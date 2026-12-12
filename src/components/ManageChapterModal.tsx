import { useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import {
  ApiError,
  appendComicPages,
  deleteComicChapter,
  formatBytes,
  updateComicChapter,
} from '../lib/api';
import type { ComicChapter, VaultStats } from '../types';

interface ManageChapterModalProps {
  token: string;
  comic: ComicChapter;
  onUpdated: (comic: ComicChapter, stats?: VaultStats) => void;
  onDeleted: (comicId: string, stats: VaultStats) => void;
  onClose: () => void;
}

export function ManageChapterModal({
  token,
  comic,
  onUpdated,
  onDeleted,
  onClose,
}: ManageChapterModalProps) {
  const [title, setTitle] = useState(comic.title);
  const [seriesName, setSeriesName] = useState(comic.seriesName);
  const [chapterNumber, setChapterNumber] = useState(comic.chapterNumber);
  const [description, setDescription] = useState(comic.description);
  const [saving, setSaving] = useState(false);
  const [appending, setAppending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const appendInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!title.trim()) {
      setErrorMsg('Chapter title cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateComicChapter(token, comic.id, {
        title: title.trim(),
        seriesName: seriesName.trim(),
        chapterNumber: chapterNumber.trim(),
        description: description.trim(),
      });
      onUpdated(res.comic);
      setStatusMsg('Chapter details updated.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to update details.');
    } finally {
      setSaving(false);
    }
  };

  const handleAppendPages = async (files: FileList) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const list = Array.from(files);
    if (list.length === 0) return;

    setAppending(true);
    try {
      const res = await appendComicPages(token, comic.id, list);
      onUpdated(res.comic, res.stats);
      setStatusMsg(`Added ${list.length} new ${list.length === 1 ? 'page' : 'pages'}.`);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to append pages.');
    } finally {
      setAppending(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await deleteComicChapter(token, comic.id);
      onDeleted(comic.id, res.stats);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to delete chapter.');
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Manage ${comic.title}`}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-black/10 bg-white p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-black/8 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#141413]">
              Manage Private Chapter
            </h2>
            <p className="mt-0.5 text-xs text-[#71716A] tabular-nums">
              {comic.pageCount} pages · {formatBytes(comic.totalBytes)} · Owner-only access
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#575651] hover:bg-[#F2F0EB] hover:text-[#141413] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSaveDetails} className="mt-5 space-y-4">
          <div>
            <label htmlFor="edit-title" className="block text-sm font-medium text-[#141413]">
              Title
            </label>
            <input
              id="edit-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-series" className="block text-sm font-medium text-[#141413]">
                Series Name
              </label>
              <input
                id="edit-series"
                type="text"
                maxLength={100}
                value={seriesName}
                onChange={(e) => setSeriesName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-chapter" className="block text-sm font-medium text-[#141413]">
                Chapter / Issue
              </label>
              <input
                id="edit-chapter"
                type="text"
                maxLength={24}
                value={chapterNumber}
                onChange={(e) => setChapterNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-desc" className="block text-sm font-medium text-[#141413]">
              Notes or Synopsis
            </label>
            <textarea
              id="edit-desc"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#D92D20]/30 bg-[#D92D20]/8 px-3.5 py-2 text-sm font-medium text-[#B42318]">
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="rounded-lg border border-emerald-700/25 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-800">
              {statusMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={appending}
              onClick={() => appendInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2 text-sm font-medium text-[#141413] hover:bg-[#F2F0EB] transition-colors cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-[#D92D20]" />
              <span>{appending ? 'Uploading Pages...' : 'Append More Pages'}</span>
            </button>
            <input
              ref={appendInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void handleAppendPages(e.target.files);
                }
                e.target.value = '';
              }}
            />

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#141413] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2B2B28] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <div className="mt-7 border-t border-black/8 pt-5">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#B42318] hover:underline cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete this chapter permanently</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D92D20]/30 bg-[#D92D20]/6 p-3.5">
              <p className="text-sm font-medium text-[#B42318]">
                Permanently remove all {comic.pageCount} pages?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md border border-black/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="rounded-md bg-[#D92D20] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B92217] cursor-pointer"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
