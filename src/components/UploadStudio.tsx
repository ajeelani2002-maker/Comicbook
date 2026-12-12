import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ImagePlus, Lock, Trash2, UploadCloud } from 'lucide-react';
import { ApiError, formatBytes, uploadComicChapter } from '../lib/api';
import type { ComicChapter, VaultStats } from '../types';

interface QueuedPage {
  key: string;
  file: File;
  previewUrl: string;
}

interface UploadStudioProps {
  token: string;
  existingSeries: string[];
  onUploaded: (comic: ComicChapter, stats: VaultStats) => void;
  onCancel: () => void;
}

const ACCEPTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

export function UploadStudio({
  token,
  existingSeries,
  onUploaded,
  onCancel,
}: UploadStudioProps) {
  const [title, setTitle] = useState('');
  const [seriesName, setSeriesName] = useState('');
  const [chapterNumber, setChapterNumber] = useState('');
  const [description, setDescription] = useState('');
  const [queuedPages, setQueuedPages] = useState<QueuedPage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queuedRef = useRef<QueuedPage[]>([]);

  useEffect(() => {
    queuedRef.current = queuedPages;
  }, [queuedPages]);

  useEffect(() => {
    return () => {
      for (const item of queuedRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const addFiles = (fileList: FileList | File[]) => {
    setErrorMsg(null);
    const incoming = Array.from(fileList);
    const valid: QueuedPage[] = [];
    const rejectedNames: string[] = [];

    for (const file of incoming) {
      if (!ACCEPTED_MIME_TYPES.has(file.type)) {
        rejectedNames.push(file.name);
        continue;
      }
      if (file.size > 12 * 1024 * 1024) {
        setErrorMsg(`"${file.name}" is over the 12 MB per-page limit.`);
        continue;
      }
      valid.push({
        key: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (rejectedNames.length > 0) {
      setErrorMsg(
        `Skipped unsupported file(s): ${rejectedNames.slice(0, 3).join(', ')}. Use PNG, JPG, WebP, or GIF.`
      );
    }

    if (valid.length > 0) {
      setQueuedPages((prev) => {
        const combined = [...prev, ...valid];
        if (combined.length > 50) {
          for (const extra of combined.slice(50)) {
            URL.revokeObjectURL(extra.previewUrl);
          }
          setErrorMsg('Maximum 50 pages per chapter upload.');
          return combined.slice(0, 50);
        }
        return combined;
      });
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const movePage = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= queuedPages.length) return;
    setQueuedPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removePage = (index: number) => {
    setQueuedPages((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return next;
    });
  };

  const sortByFilename = () => {
    setQueuedPages((prev) =>
      [...prev].sort((a, b) =>
        a.file.name.localeCompare(b.file.name, undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      )
    );
  };

  const totalUploadBytes = queuedPages.reduce((sum, p) => sum + p.file.size, 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter a comic or chapter title.');
      return;
    }
    if (queuedPages.length === 0) {
      setErrorMsg('Please add at least one comic page image to upload.');
      return;
    }

    setUploading(true);
    try {
      const result = await uploadComicChapter(token, {
        title: trimmedTitle,
        seriesName: seriesName.trim(),
        chapterNumber: chapterNumber.trim(),
        description: description.trim(),
        files: queuedPages.map((p) => p.file),
      });
      onUploaded(result.comic, result.stats);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Upload failed. Please check your connection and try again.');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/8 pb-6">
        <div>
          <p className="text-sm font-medium text-[#D92D20]">Private Upload Studio</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#141413]">
            Upload New Comic Chapter
          </h1>
          <p className="mt-1 text-sm text-[#575651]">
            Pages are saved directly to your private account. Only you can view or read this chapter.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-black/12 bg-white px-4 py-2 text-sm font-medium text-[#141413] hover:bg-[#F2F0EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Back to Library
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Metadata Column */}
        <div className="lg:col-span-5 space-y-5 rounded-2xl border border-black/10 bg-white p-6">
          <div>
            <label htmlFor="comic-title" className="block text-sm font-medium text-[#141413]">
              Chapter or Comic Title *
            </label>
            <input
              id="comic-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Rain Over Sector Four"
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="comic-series" className="block text-sm font-medium text-[#141413]">
                Series Name
              </label>
              <input
                id="comic-series"
                type="text"
                list="existing-series-list"
                maxLength={100}
                value={seriesName}
                onChange={(e) => setSeriesName(e.target.value)}
                placeholder="e.g. Iron Courier"
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
              />
              {existingSeries.length > 0 && (
                <datalist id="existing-series-list">
                  {existingSeries.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              )}
            </div>

            <div>
              <label htmlFor="comic-chapter" className="block text-sm font-medium text-[#141413]">
                Chapter / Issue
              </label>
              <input
                id="comic-chapter"
                type="text"
                maxLength={24}
                value={chapterNumber}
                onChange={(e) => setChapterNumber(e.target.value)}
                placeholder="e.g. Ch. 01"
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="comic-description" className="block text-sm font-medium text-[#141413]">
              Notes or Synopsis
            </label>
            <textarea
              id="comic-description"
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional personal notes, story summary, or credits..."
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="border-t border-black/8 pt-4 text-xs text-[#71716A] flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#D92D20] shrink-0" />
            <span>First page in the queue becomes the chapter cover thumbnail.</span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#D92D20]/30 bg-[#D92D20]/8 px-3.5 py-2.5 text-sm font-medium text-[#B42318]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || queuedPages.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D92D20] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#B92217] disabled:opacity-50 cursor-pointer"
          >
            <UploadCloud className="h-4 w-4" />
            <span>
              {uploading
                ? 'Encrypting & Uploading Pages...'
                : `Save Private Chapter (${queuedPages.length} ${
                    queuedPages.length === 1 ? 'page' : 'pages'
                  })`}
            </span>
          </button>
        </div>

        {/* Right Page Dropzone & Ordering Queue */}
        <div className="lg:col-span-7 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#D92D20] bg-[#D92D20]/5'
                : 'border-black/15 bg-white hover:border-black/30 hover:bg-[#F2F0EB]/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  addFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />
            <ImagePlus className="h-8 w-8 text-[#D92D20]" />
            <p className="mt-3 font-display text-lg font-semibold text-[#141413]">
              Drop comic pages here or click to browse
            </p>
            <p className="mt-1 text-sm text-[#575651]">
              Select up to 50 pages at once (PNG, JPG, WebP, GIF · max 12 MB per page)
            </p>
          </div>

          {queuedPages.length > 0 && (
            <div className="rounded-2xl border border-black/10 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
                <div className="text-sm text-[#575651] tabular-nums">
                  <span className="font-semibold text-[#141413]">
                    {queuedPages.length} {queuedPages.length === 1 ? 'page' : 'pages'} queued
                  </span>
                  <span className="mx-2 text-[#A1A19A]">·</span>
                  <span>{formatBytes(totalUploadBytes)} total</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={sortByFilename}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-black/12 bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#F2F0EB] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    <span>Sort by Filename</span>
                  </button>
                </div>
              </div>

              <ul className="mt-4 divide-y divide-black/6 max-h-[460px] overflow-y-auto pr-1">
                {queuedPages.map((page, idx) => (
                  <li key={page.key} className="flex items-center justify-between gap-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-xs font-semibold text-[#71716A] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <img
                        src={page.previewUrl}
                        alt={page.file.name}
                        className="h-14 w-11 rounded border border-black/10 object-cover bg-[#F2F0EB] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#141413]">
                          {page.file.name}
                        </p>
                        <p className="text-xs text-[#71716A] tabular-nums">
                          {idx === 0 ? 'Cover Page · ' : ''}
                          {formatBytes(page.file.size)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => movePage(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move page ${idx + 1} up`}
                        className="rounded-md p-2 text-[#575651] hover:bg-[#F2F0EB] hover:text-[#141413] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePage(idx, 1)}
                        disabled={idx === queuedPages.length - 1}
                        aria-label={`Move page ${idx + 1} down`}
                        className="rounded-md p-2 text-[#575651] hover:bg-[#F2F0EB] hover:text-[#141413] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePage(idx)}
                        aria-label={`Remove page ${idx + 1}`}
                        className="rounded-md p-2 text-[#575651] hover:bg-[#D92D20]/10 hover:text-[#D92D20] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
