export interface UserProfile {
  id: string;
  username: string;
  createdAt: string;
}

export interface VaultStats {
  comicCount: number;
  totalPages: number;
  totalBytes: number;
}

export interface ComicPageMeta {
  id: string;
  order: number;
  originalName: string;
  mimeType: string;
  bytes: number;
}

export interface ComicChapter {
  id: string;
  ownerId: string;
  title: string;
  seriesName: string;
  chapterNumber: string;
  description: string;
  pageCount: number;
  totalBytes: number;
  lastReadPage: number;
  coverPageId: string | null;
  pages: ComicPageMeta[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
}
