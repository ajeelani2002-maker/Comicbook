import type { AuthSession, ComicChapter, UserProfile, VaultStats } from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new ApiError('Unexpected server response.', res.status);
    }
  }
  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function registerAccount(
  username: string,
  password: string
): Promise<AuthSession & { stats: VaultStats }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse(res);
}

export async function loginAccount(
  username: string,
  password: string
): Promise<AuthSession & { stats: VaultStats }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse(res);
}

export async function logoutAccount(token: string): Promise<void> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  });
  await parseJsonResponse(res);
}

export async function updateAccountPassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{ token: string; user: UserProfile; message: string }> {
  const res = await fetch('/api/auth/password', {
    method: 'PATCH',
    headers: {
      ...authHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJsonResponse(res);
}

export async function deleteAccount(token: string, password: string): Promise<void> {
  const res = await fetch('/api/auth/account', {
    method: 'DELETE',
    headers: {
      ...authHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
  });
  await parseJsonResponse(res);
}

export async function fetchComics(
  token: string
): Promise<{ comics: ComicChapter[]; stats: VaultStats }> {
  const res = await fetch('/api/comics', {
    headers: authHeaders(token),
  });
  return parseJsonResponse(res);
}

export async function uploadComicChapter(
  token: string,
  payload: {
    title: string;
    seriesName: string;
    chapterNumber: string;
    description: string;
    files: File[];
  }
): Promise<{ comic: ComicChapter; stats: VaultStats }> {
  const formData = new FormData();
  formData.append('title', payload.title);
  formData.append('seriesName', payload.seriesName);
  formData.append('chapterNumber', payload.chapterNumber);
  formData.append('description', payload.description);
  for (const file of payload.files) {
    formData.append('pages', file);
  }

  const res = await fetch('/api/comics', {
    method: 'POST',
    headers: authHeaders(token),
    body: formData,
  });
  return parseJsonResponse(res);
}

export async function appendComicPages(
  token: string,
  comicId: string,
  files: File[]
): Promise<{ comic: ComicChapter; stats: VaultStats }> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('pages', file);
  }
  const res = await fetch(`/api/comics/${encodeURIComponent(comicId)}/pages`, {
    method: 'POST',
    headers: authHeaders(token),
    body: formData,
  });
  return parseJsonResponse(res);
}

export async function updateComicChapter(
  token: string,
  comicId: string,
  updates: {
    title?: string;
    seriesName?: string;
    chapterNumber?: string;
    description?: string;
    lastReadPage?: number;
    pageOrder?: string[];
  }
): Promise<{ comic: ComicChapter }> {
  const res = await fetch(`/api/comics/${encodeURIComponent(comicId)}`, {
    method: 'PATCH',
    headers: {
      ...authHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updates),
  });
  return parseJsonResponse(res);
}

export async function deleteComicChapter(
  token: string,
  comicId: string
): Promise<{ ok: boolean; stats: VaultStats }> {
  const res = await fetch(`/api/comics/${encodeURIComponent(comicId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJsonResponse(res);
}

export async function fetchProtectedPageBlobUrl(
  token: string,
  comicId: string,
  pageId: string,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch(
    `/api/comics/${encodeURIComponent(comicId)}/pages/${encodeURIComponent(pageId)}`,
    {
      headers: authHeaders(token),
      signal,
    }
  );
  if (!res.ok) {
    throw new ApiError('Unable to load protected page.', res.status);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
