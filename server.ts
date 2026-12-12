import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface StoredPage {
  id: string;
  order: number;
  originalName: string;
  storageName: string;
  mimeType: string;
  bytes: number;
}

interface StoredComic {
  id: string;
  ownerId: string;
  title: string;
  seriesName: string;
  chapterNumber: string;
  description: string;
  lastReadPage: number;
  pages: StoredPage[];
  createdAt: string;
  updatedAt: string;
}

interface VaultDatabase {
  users: StoredUser[];
  sessions: StoredSession[];
  comics: StoredComic[];
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authTokenHash?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_ROOT = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_ROOT, 'vault-db.json');
const UPLOADS_ROOT = path.resolve(DATA_ROOT, 'uploads');

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,32}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB per page
const MAX_FILES_PER_UPLOAD = 50;

function ensureStorageDirs(): void {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
}

function loadDatabase(): VaultDatabase {
  ensureStorageDirs();
  if (!fs.existsSync(DB_PATH)) {
    const initial: VaultDatabase = { users: [], sessions: [], comics: [] };
    writeDatabaseSync(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VaultDatabase>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      comics: Array.isArray(parsed.comics) ? parsed.comics : [],
    };
  } catch {
    return { users: [], sessions: [], comics: [] };
  }
}

function writeDatabaseSync(data: VaultDatabase): void {
  ensureStorageDirs();
  const tempPath = path.resolve(DATA_ROOT, `vault-db.${crypto.randomUUID()}.tmp`);
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

const db: VaultDatabase = loadDatabase();
let persistChain: Promise<void> = Promise.resolve();

function persistDatabase(): Promise<void> {
  persistChain = persistChain.then(() => {
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    writeDatabaseSync(db);
  });
  return persistChain;
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(password: string, saltHex: string, expectedHashHex: string): boolean {
  const actualBuf = Buffer.from(hashPassword(password, saltHex), 'hex');
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createSessionForUser(userId: string): { token: string; session: StoredSession } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);
  const session: StoredSession = {
    tokenHash,
    userId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
  db.sessions.push(session);
  return { token, session };
}

function detectImageFormat(buffer: Buffer): { mimeType: string; ext: string } | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mimeType: 'image/gif', ext: 'gif' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

function resolveConfinedPath(...segments: string[]): string {
  const resolved = path.resolve(UPLOADS_ROOT, ...segments);
  if (resolved !== UPLOADS_ROOT && !resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    throw new Error('Path traversal attempt blocked');
  }
  return resolved;
}

function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    username: user.username,
    createdAt: user.createdAt,
  };
}

function toPublicComic(comic: StoredComic) {
  const sortedPages = [...comic.pages].sort((a, b) => a.order - b.order);
  const totalBytes = sortedPages.reduce((sum, p) => sum + p.bytes, 0);
  return {
    id: comic.id,
    ownerId: comic.ownerId,
    title: comic.title,
    seriesName: comic.seriesName,
    chapterNumber: comic.chapterNumber,
    description: comic.description,
    pageCount: sortedPages.length,
    totalBytes,
    lastReadPage: Math.max(0, Math.min(comic.lastReadPage, Math.max(0, sortedPages.length - 1))),
    coverPageId: sortedPages[0]?.id ?? null,
    pages: sortedPages.map((p) => ({
      id: p.id,
      order: p.order,
      originalName: p.originalName,
      mimeType: p.mimeType,
      bytes: p.bytes,
    })),
    createdAt: comic.createdAt,
    updatedAt: comic.updatedAt,
  };
}

function computeUserStats(userId: string) {
  const userComics = db.comics.filter((c) => c.ownerId === userId);
  let totalPages = 0;
  let totalBytes = 0;
  for (const comic of userComics) {
    totalPages += comic.pages.length;
    for (const page of comic.pages) {
      totalBytes += page.bytes;
    }
  }
  return {
    comicCount: userComics.length,
    totalPages,
    totalBytes,
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const rawToken = authHeader.slice('Bearer '.length).trim();
  if (!rawToken || rawToken.length > 256) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const session = db.sessions.find(
    (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > now
  );
  if (!session) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }

  req.authUser = user;
  req.authTokenHash = tokenHash;
  next();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_UPLOAD,
  },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers for API responses
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// --- Auth Routes ---

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';

    if (!USERNAME_REGEX.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, underscores, hyphens, or dots.',
      });
      return;
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const usernameLower = rawUsername.toLowerCase();
    const existing = db.users.find((u) => u.usernameLower === usernameLower);
    if (existing) {
      res.status(409).json({ error: 'That username is already taken. Please choose another.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(rawPassword, salt);
    const user: StoredUser = {
      id: crypto.randomUUID(),
      username: rawUsername,
      usernameLower,
      passwordHash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    const { token } = createSessionForUser(user.id);
    await persistDatabase();

    res.status(201).json({
      token,
      user: toPublicUser(user),
      stats: computeUserStats(user.id),
    });
  } catch {
    res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';

    if (!rawUsername || !rawPassword) {
      res.status(400).json({ error: 'Please enter both username and password.' });
      return;
    }

    const user = db.users.find((u) => u.usernameLower === rawUsername.toLowerCase());
    if (!user || !verifyPassword(rawPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const { token } = createSessionForUser(user.id);
    await persistDatabase();

    res.json({
      token,
      user: toPublicUser(user),
      stats: computeUserStats(user.id),
    });
  } catch {
    res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  db.sessions = db.sessions.filter((s) => s.tokenHash !== req.authTokenHash);
  await persistDatabase();
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser!;
  res.json({
    user: toPublicUser(user),
    stats: computeUserStats(user.id),
  });
});

app.patch('/api/auth/password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const body = req.body as Record<string, unknown>;
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const newSalt = crypto.randomBytes(16).toString('hex');
    user.passwordSalt = newSalt;
    user.passwordHash = hashPassword(newPassword, newSalt);

    // Revoke all previous sessions and issue a fresh token for the current device
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    const { token } = createSessionForUser(user.id);
    await persistDatabase();

    res.json({
      token,
      user: toPublicUser(user),
      message: 'Password updated and previous sessions signed out.',
    });
  } catch {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

app.delete('/api/auth/account', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const body = req.body as Record<string, unknown>;
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Password confirmation is incorrect.' });
      return;
    }

    const userDir = resolveConfinedPath(user.id);
    if (fs.existsSync(userDir)) {
      fs.rmSync(userDir, { recursive: true, force: true });
    }

    db.comics = db.comics.filter((c) => c.ownerId !== user.id);
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    db.users = db.users.filter((u) => u.id !== user.id);
    await persistDatabase();

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

// --- Comic Vault Routes (Strictly Owner-Only) ---

app.get('/api/comics', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser!;
  const owned = db.comics
    .filter((c) => c.ownerId === user.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(toPublicComic);

  res.json({
    comics: owned,
    stats: computeUserStats(user.id),
  });
});

app.post('/api/comics', requireAuth, upload.array('pages', MAX_FILES_PER_UPLOAD), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const body = req.body as Record<string, unknown>;
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const seriesName = typeof body?.seriesName === 'string' ? body.seriesName.trim().slice(0, 100) : '';
    const chapterNumber = typeof body?.chapterNumber === 'string' ? body.chapterNumber.trim().slice(0, 24) : '';
    const description = typeof body?.description === 'string' ? body.description.trim().slice(0, 1000) : '';

    if (!title || title.length > 120) {
      res.status(400).json({ error: 'Comic or chapter title must be between 1 and 120 characters.' });
      return;
    }

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Please select at least one comic page image (PNG, JPG, WebP, or GIF).' });
      return;
    }

    const detectedPages: Array<{
      id: string;
      buffer: Buffer;
      mimeType: string;
      ext: string;
      originalName: string;
    }> = [];

    for (const file of files) {
      const detected = detectImageFormat(file.buffer);
      if (!detected) {
        res.status(400).json({
          error: `Unsupported or invalid image file "${file.originalname}". Only PNG, JPG, WebP, and GIF images are allowed.`,
        });
        return;
      }
      detectedPages.push({
        id: crypto.randomUUID(),
        buffer: file.buffer,
        mimeType: detected.mimeType,
        ext: detected.ext,
        originalName: path.basename(file.originalname).slice(0, 120) || 'page',
      });
    }

    const comicId = crypto.randomUUID();
    const comicDir = resolveConfinedPath(user.id, comicId);
    fs.mkdirSync(comicDir, { recursive: true });

    const storedPages: StoredPage[] = [];
    for (let i = 0; i < detectedPages.length; i++) {
      const page = detectedPages[i];
      const storageName = `${page.id}.${page.ext}`;
      const filePath = resolveConfinedPath(user.id, comicId, storageName);
      fs.writeFileSync(filePath, page.buffer);
      storedPages.push({
        id: page.id,
        order: i,
        originalName: page.originalName,
        storageName,
        mimeType: page.mimeType,
        bytes: page.buffer.length,
      });
    }

    const nowIso = new Date().toISOString();
    const comic: StoredComic = {
      id: comicId,
      ownerId: user.id,
      title,
      seriesName,
      chapterNumber,
      description,
      lastReadPage: 0,
      pages: storedPages,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.comics.push(comic);
    await persistDatabase();

    res.status(201).json({
      comic: toPublicComic(comic),
      stats: computeUserStats(user.id),
    });
  } catch {
    res.status(500).json({ error: 'Failed to upload comic chapter.' });
  }
});

app.post('/api/comics/:comicId/pages', requireAuth, upload.array('pages', MAX_FILES_PER_UPLOAD), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const comicId = String(req.params.comicId ?? '');
    if (!UUID_REGEX.test(comicId)) {
      res.status(400).json({ error: 'Invalid comic ID.' });
      return;
    }

    const comic = db.comics.find((c) => c.id === comicId);
    if (!comic) {
      res.status(404).json({ error: 'Comic not found.' });
      return;
    }
    if (comic.ownerId !== user.id) {
      res.status(403).json({ error: 'Access denied. Only the owner can modify this comic.' });
      return;
    }

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Please select at least one page image to add.' });
      return;
    }

    const detectedPages: Array<{
      id: string;
      buffer: Buffer;
      mimeType: string;
      ext: string;
      originalName: string;
    }> = [];

    for (const file of files) {
      const detected = detectImageFormat(file.buffer);
      if (!detected) {
        res.status(400).json({
          error: `Unsupported image "${file.originalname}". Only PNG, JPG, WebP, and GIF images are allowed.`,
        });
        return;
      }
      detectedPages.push({
        id: crypto.randomUUID(),
        buffer: file.buffer,
        mimeType: detected.mimeType,
        ext: detected.ext,
        originalName: path.basename(file.originalname).slice(0, 120) || 'page',
      });
    }

    const comicDir = resolveConfinedPath(user.id, comic.id);
    fs.mkdirSync(comicDir, { recursive: true });

    const startOrder = comic.pages.length;
    for (let i = 0; i < detectedPages.length; i++) {
      const page = detectedPages[i];
      const storageName = `${page.id}.${page.ext}`;
      const filePath = resolveConfinedPath(user.id, comic.id, storageName);
      fs.writeFileSync(filePath, page.buffer);
      comic.pages.push({
        id: page.id,
        order: startOrder + i,
        originalName: page.originalName,
        storageName,
        mimeType: page.mimeType,
        bytes: page.buffer.length,
      });
    }

    comic.updatedAt = new Date().toISOString();
    await persistDatabase();

    res.json({
      comic: toPublicComic(comic),
      stats: computeUserStats(user.id),
    });
  } catch {
    res.status(500).json({ error: 'Failed to append comic pages.' });
  }
});

app.patch('/api/comics/:comicId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const comicId = String(req.params.comicId ?? '');
    if (!UUID_REGEX.test(comicId)) {
      res.status(400).json({ error: 'Invalid comic ID.' });
      return;
    }

    const comic = db.comics.find((c) => c.id === comicId);
    if (!comic) {
      res.status(404).json({ error: 'Comic not found.' });
      return;
    }
    if (comic.ownerId !== user.id) {
      res.status(403).json({ error: 'Access denied. Only the owner can update this comic.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    let metadataChanged = false;

    if (typeof body.title === 'string') {
      const trimmed = body.title.trim();
      if (!trimmed || trimmed.length > 120) {
        res.status(400).json({ error: 'Title must be 1–120 characters.' });
        return;
      }
      comic.title = trimmed;
      metadataChanged = true;
    }

    if (typeof body.seriesName === 'string') {
      comic.seriesName = body.seriesName.trim().slice(0, 100);
      metadataChanged = true;
    }

    if (typeof body.chapterNumber === 'string') {
      comic.chapterNumber = body.chapterNumber.trim().slice(0, 24);
      metadataChanged = true;
    }

    if (typeof body.description === 'string') {
      comic.description = body.description.trim().slice(0, 1000);
      metadataChanged = true;
    }

    if (typeof body.lastReadPage === 'number' && Number.isFinite(body.lastReadPage)) {
      const maxIndex = Math.max(0, comic.pages.length - 1);
      comic.lastReadPage = Math.max(0, Math.min(Math.floor(body.lastReadPage), maxIndex));
    }

    if (Array.isArray(body.pageOrder) && body.pageOrder.every((id) => typeof id === 'string')) {
      const orderIds = body.pageOrder as string[];
      if (orderIds.length === comic.pages.length) {
        const pageMap = new Map(comic.pages.map((p) => [p.id, p]));
        const reordered: StoredPage[] = [];
        for (let i = 0; i < orderIds.length; i++) {
          const match = pageMap.get(orderIds[i]);
          if (match) {
            match.order = i;
            reordered.push(match);
          }
        }
        if (reordered.length === comic.pages.length) {
          comic.pages = reordered;
          metadataChanged = true;
        }
      }
    }

    if (metadataChanged) {
      comic.updatedAt = new Date().toISOString();
    }

    await persistDatabase();
    res.json({ comic: toPublicComic(comic) });
  } catch {
    res.status(500).json({ error: 'Failed to update comic.' });
  }
});

app.delete('/api/comics/:comicId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const comicId = String(req.params.comicId ?? '');
    if (!UUID_REGEX.test(comicId)) {
      res.status(400).json({ error: 'Invalid comic ID.' });
      return;
    }

    const comic = db.comics.find((c) => c.id === comicId);
    if (!comic) {
      res.status(404).json({ error: 'Comic not found.' });
      return;
    }
    if (comic.ownerId !== user.id) {
      res.status(403).json({ error: 'Access denied. Only the owner can delete this comic.' });
      return;
    }

    const comicDir = resolveConfinedPath(user.id, comic.id);
    if (fs.existsSync(comicDir)) {
      fs.rmSync(comicDir, { recursive: true, force: true });
    }

    db.comics = db.comics.filter((c) => c.id !== comic.id);
    await persistDatabase();

    res.json({
      ok: true,
      stats: computeUserStats(user.id),
    });
  } catch {
    res.status(500).json({ error: 'Failed to delete comic.' });
  }
});

app.get('/api/comics/:comicId/pages/:pageId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const comicId = String(req.params.comicId ?? '');
    const pageId = String(req.params.pageId ?? '');

    if (!UUID_REGEX.test(comicId) || !UUID_REGEX.test(pageId)) {
      res.status(400).json({ error: 'Invalid comic or page identifier.' });
      return;
    }

    const comic = db.comics.find((c) => c.id === comicId);
    if (!comic) {
      res.status(404).json({ error: 'Comic not found.' });
      return;
    }

    // Strict owner-only enforcement
    if (comic.ownerId !== user.id) {
      res.status(403).json({ error: 'Access denied. Only the owner can read this comic.' });
      return;
    }

    const page = comic.pages.find((p) => p.id === pageId);
    if (!page) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }

    const filePath = resolveConfinedPath(comic.ownerId, comic.id, page.storageName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Page image missing on storage.' });
      return;
    }

    res.setHeader('Content-Type', page.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(filePath);
  } catch {
    res.status(500).json({ error: 'Failed to load page.' });
  }
});

// Multer & API error handler
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'One of the uploaded pages exceeds the 12 MB per-page limit.' });
      return;
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      res.status(400).json({ error: 'You can upload up to 50 pages at once.' });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  next(err);
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KomaVault server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
