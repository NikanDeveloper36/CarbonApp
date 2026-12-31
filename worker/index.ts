/**
 * Carbon — Cloudflare Worker API (single file, no external dependencies).
 *
 * - JSON API under /api/* backed by D1 (binding: DB).
 * - Everything else is served from Workers Static Assets (binding: ASSETS)
 *   with an SPA fallback to /index.html.
 * - Auth: opaque bearer tokens; only their SHA-256 hash is stored.
 * - Passwords: PBKDF2-SHA256 (100k iterations, per-user random salt).
 * - Admin password comes from the ADMIN_PASSWORD secret; on first successful
 *   admin login a salted hash is stored in the `settings` table and from
 *   then on that hash is authoritative (changeable via the admin panel).
 *   No password or secret value ever lives in source code.
 */

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  // Optional Cloudflare Realtime TURN key (worker secrets). When unset, the
  // key stored server-side in the D1 `settings` table is used instead.
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
}

const CATEGORIES = ['gaming', 'football', 'tech', 'news', 'general'];
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PARTICIPANT_STALE_MS = 20_000;
const SIGNAL_TTL_MS = 60_000;
const ONLINE_WINDOW_MS = 2 * 60 * 1000;
const PBKDF2_ITERATIONS = 100_000;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function error(status: number, code: string, message: string): Response {
  return json({ error: message, message, code }, status);
}

const errBadRequest = (msg = 'درخواست نامعتبر است') => error(400, 'bad_request', msg);
const errUnauthorized = (msg = 'برای ادامه وارد شوید') => error(401, 'unauthorized', msg);
const errForbidden = (msg = 'دسترسی مجاز نیست') => error(403, 'forbidden', msg);
const errNotFound = (msg = 'یافت نشد') => error(404, 'not_found', msg);

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

async function readBody(request: Request): Promise<Record<string, any>> {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? (data as Record<string, any>) : {};
  } catch {
    return {};
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(Math.floor(hex.length / 2)));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  return out;
}

function base64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function randomToken(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

function randomSaltHex(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return bytesToHex(new Uint8Array(digest));
}

/** Constant-time comparison for equal-length strings (length leak is fine). */
function timingSafeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) {
    // Still burn a comparison loop to avoid an obvious early-exit signal.
    let diff = 1;
    for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ ea[i];
    return false;
  }
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

async function verifyPassword(password: string, saltHex: string, expectedHashHex: string): Promise<boolean> {
  if (!saltHex || !expectedHashHex) return false;
  const actual = await hashPassword(password, saltHex);
  return timingSafeEqual(actual, expectedHashHex);
}

// ---------------------------------------------------------------------------
// Row -> API object mappers
// ---------------------------------------------------------------------------

type Row = Record<string, any>;

function toUser(r: Row) {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    banned: !!r.banned,
  };
}

function toArticle(r: Row) {
  return {
    id: r.id,
    title: r.title,
    summary: r.summary,
    body: r.body,
    category: r.category,
    coverUrl: r.cover_url,
    authorName: r.author_name,
    authorId: r.author_id,
    createdAt: r.created_at,
    readMinutes: r.read_minutes,
    views: r.views,
    featured: !!r.featured,
    commentCount: r.comment_count ?? 0,
    likeCount: r.like_count ?? 0,
    likedByMe: !!r.liked_by_me,
  };
}

function toComment(r: Row) {
  return {
    id: r.id,
    articleId: r.article_id,
    authorName: r.author_name,
    authorId: r.author_id,
    text: r.text,
    createdAt: r.created_at,
  };
}

function toParticipant(r: Row) {
  return {
    userId: r.user_id,
    name: r.name,
    role: r.role,
    muted: !!r.muted,
    adminMuted: !!r.admin_muted,
    deafened: !!r.deafened,
    speaking: !!r.speaking,
    joinedAt: r.joined_at,
    lastSeenAt: r.last_seen_at,
  };
}

function toGroup(r: Row, participants: ReturnType<typeof toParticipant>[]) {
  return {
    id: r.id,
    name: r.name,
    topic: r.topic,
    category: r.category,
    createdBy: r.created_by,
    creatorId: r.creator_id,
    createdAt: r.created_at,
    maxMembers: r.max_members,
    isLocked: !!r.is_locked,
    preset: r.preset,
    participants,
  };
}

// ---------------------------------------------------------------------------
// Auth / sessions / logs
// ---------------------------------------------------------------------------

interface AuthedUser {
  row: Row;
  tokenHash: string;
}

function bearerToken(request: Request): string {
  const header = request.headers.get('authorization') || '';
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
}

/** Resolve the session user, or null. Touches last_seen_at (throttled). */
async function getUser(request: Request, env: Env): Promise<AuthedUser | null> {
  const token = bearerToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, now)
    .first<Row>();
  if (!row) return null;
  if (now - (row.last_seen_at || 0) > 30_000) {
    await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(now, row.id).run();
    row.last_seen_at = now;
  }
  return { row, tokenHash };
}

/** Returns the authed user, or a ready-to-return error Response. */
async function requireAuth(request: Request, env: Env): Promise<AuthedUser | Response> {
  const auth = await getUser(request, env);
  if (!auth) return errUnauthorized();
  if (auth.row.banned) return errForbidden('حساب شما مسدود شده است');
  return auth;
}

async function requireAdmin(request: Request, env: Env): Promise<AuthedUser | Response> {
  const auth = await requireAuth(request, env);
  if (auth instanceof Response) return auth;
  if (auth.row.role !== 'admin') return errForbidden('فقط مدیر سایت به این بخش دسترسی دارد');
  return auth;
}

async function createSession(env: Env, userId: string): Promise<string> {
  const token = randomToken();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(
      await sha256Hex(token),
      userId,
      now,
      now + SESSION_TTL_MS,
    ),
  ]);
  return token;
}

async function logLogin(
  env: Env,
  entry: { identifier: string; email: string; role: string; status: string; note: string },
): Promise<void> {
  try {
    await env.DB.prepare(
      'INSERT INTO login_logs (id, identifier, email, role, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(crypto.randomUUID(), entry.identifier, entry.email, entry.role, entry.status, entry.note, Date.now())
      .run();
  } catch {
    // Logging must never break auth.
  }
}

async function getSetting(env: Env, key: string): Promise<string | null> {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<Row>();
  return row ? String(row.value) : null;
}

async function setSetting(env: Env, key: string, value: string): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  )
    .bind(key, value)
    .run();
}

// ---------------------------------------------------------------------------
// Voice ICE servers (STUN + TURN relay)
//
// STUN alone cannot connect peers behind symmetric NAT / CGNAT (common on
// Iranian mobile and home networks), so a TURN relay is required for voice
// to actually carry audio between different networks. Primary relay is
// Cloudflare Realtime TURN: the long-lived TURN key stays server-side
// (worker secret or D1 `settings`, never sent to browsers) and each
// logged-in user receives short-lived ephemeral credentials. A public
// Open Relay (Metered) static-auth relay is added as a second relay path
// with ephemeral coturn-style credentials minted here, so voice still
// connects if one relay is unreachable from a user's network.
// ---------------------------------------------------------------------------

interface IceServerEntry {
  urls: string | string[];
  username?: string;
  credential?: string;
}

async function cloudflareTurnIceServers(env: Env): Promise<IceServerEntry[]> {
  const keyId = env.TURN_KEY_ID || (await getSetting(env, 'turn_key_id'));
  const keySecret = env.TURN_KEY_API_TOKEN || (await getSetting(env, 'turn_key_secret'));
  if (!keyId || !keySecret) return [];
  try {
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${keySecret}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ttl: 12 * 60 * 60 }),
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { iceServers?: IceServerEntry[] };
    return Array.isArray(data.iceServers) ? data.iceServers : [];
  } catch {
    return [];
  }
}

async function openRelayIceServers(): Promise<IceServerEntry[]> {
  // Open Relay Project publishes this static-auth secret for public use
  // (Nextcloud Talk / Matrix); credentials are ephemeral HMACs of an expiry
  // timestamp, per the coturn REST API scheme.
  const expiry = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const username = `${expiry}:carbon`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode('openrelayprojectsecret'),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(username));
  const credential = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return [
    {
      urls: [
        'turn:staticauth.openrelay.metered.ca:80',
        'turn:staticauth.openrelay.metered.ca:443',
        'turn:staticauth.openrelay.metered.ca:80?transport=tcp',
        'turns:staticauth.openrelay.metered.ca:443?transport=tcp',
      ],
      username,
      credential,
    },
  ];
}

async function buildIceServers(env: Env): Promise<IceServerEntry[]> {
  const [cfTurn, openRelay] = await Promise.all([
    cloudflareTurnIceServers(env),
    openRelayIceServers().catch(() => [] as IceServerEntry[]),
  ]);
  return [
    { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
    ...cfTurn,
    ...openRelay,
  ];
}

// ---------------------------------------------------------------------------
// Articles
// ---------------------------------------------------------------------------

const ARTICLE_SELECT = `
  SELECT a.*,
    (SELECT COUNT(*) FROM comments c WHERE c.article_id = a.id) AS comment_count,
    (SELECT COUNT(*) FROM likes l WHERE l.article_id = a.id) AS like_count,
    EXISTS(SELECT 1 FROM likes lm WHERE lm.article_id = a.id AND lm.user_id = ?) AS liked_by_me
  FROM articles a`;

async function fetchArticle(env: Env, id: string, viewerId: string): Promise<Row | null> {
  return env.DB.prepare(`${ARTICLE_SELECT} WHERE a.id = ?`).bind(viewerId, id).first<Row>();
}

function validateArticleInput(body: Record<string, any>): { error: Response } | { fields: Row } {
  const title = str(body.title).trim();
  const summary = str(body.summary).trim();
  const text = str(body.body).trim();
  const category = str(body.category).trim();
  const coverUrl = str(body.coverUrl);
  if (title.length < 6) return { error: errBadRequest('عنوان مقاله باید حداقل ۶ نویسه باشد') };
  if (summary.length < 16) return { error: errBadRequest('خلاصه مقاله باید حداقل ۱۶ نویسه باشد') };
  if (text.length < 40) return { error: errBadRequest('متن مقاله باید حداقل ۴۰ نویسه باشد') };
  if (!CATEGORIES.includes(category)) return { error: errBadRequest('دسته‌بندی مقاله معتبر نیست') };
  if (coverUrl.length > 250_000) return { error: errBadRequest('حجم تصویر جلد بیش از حد مجاز است') };
  const words = text.split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(1, Math.ceil(words / 180));
  return { fields: { title, summary, body: text, category, coverUrl, readMinutes } };
}

// ---------------------------------------------------------------------------
// Voice
// ---------------------------------------------------------------------------

async function cleanupVoice(env: Env): Promise<void> {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM voice_participants WHERE last_seen_at < ?').bind(now - PARTICIPANT_STALE_MS),
    env.DB.prepare('DELETE FROM voice_signals WHERE created_at < ?').bind(now - SIGNAL_TTL_MS),
  ]);
}

async function activeParticipants(env: Env, groupId: string) {
  const { results } = await env.DB.prepare(
    'SELECT * FROM voice_participants WHERE group_id = ? AND last_seen_at >= ? ORDER BY joined_at ASC',
  )
    .bind(groupId, Date.now() - PARTICIPANT_STALE_MS)
    .all<Row>();
  return (results || []).map(toParticipant);
}

async function fetchGroups(env: Env) {
  await cleanupVoice(env);
  const { results: groups } = await env.DB.prepare('SELECT * FROM voice_groups ORDER BY created_at ASC').all<Row>();
  const { results: parts } = await env.DB.prepare(
    'SELECT * FROM voice_participants WHERE last_seen_at >= ? ORDER BY joined_at ASC',
  )
    .bind(Date.now() - PARTICIPANT_STALE_MS)
    .all<Row>();
  const byGroup = new Map<string, ReturnType<typeof toParticipant>[]>();
  for (const p of parts || []) {
    const list = byGroup.get(p.group_id) || [];
    list.push(toParticipant(p));
    byGroup.set(p.group_id, list);
  }
  return (groups || []).map((g) => toGroup(g, byGroup.get(g.id) || []));
}

async function fetchGroupRow(env: Env, id: string): Promise<Row | null> {
  return env.DB.prepare('SELECT * FROM voice_groups WHERE id = ?').bind(id).first<Row>();
}

/** Admin or the group's creator may moderate it. */
function canModerateGroup(user: Row, group: Row): boolean {
  return user.role === 'admin' || (group.creator_id && group.creator_id === user.id);
}

// ---------------------------------------------------------------------------
// API router
// ---------------------------------------------------------------------------

async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const seg = url.pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s)); // ['api', ...]
  const route = seg.slice(1).join('/');

  // ---- Auth -------------------------------------------------------------
  if (method === 'POST' && route === 'auth/register') {
    const body = await readBody(request);
    const name = str(body.name).trim();
    const email = str(body.email).trim().toLowerCase();
    const password = str(body.password);
    if (name.length < 2) return errBadRequest('نام باید حداقل ۲ نویسه باشد');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errBadRequest('ایمیل معتبر نیست');
    if (password.length < 6) return errBadRequest('رمز عبور باید حداقل ۶ نویسه باشد');
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<Row>();
    if (existing) return error(409, 'email_taken', 'این ایمیل قبلاً ثبت شده است');
    const id = crypto.randomUUID();
    const salt = randomSaltHex();
    const now = Date.now();
    try {
      await env.DB.prepare(
        'INSERT INTO users (id, name, email, password_hash, salt, role, banned, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)',
      )
        .bind(id, name, email, await hashPassword(password, salt), salt, 'user', now, now)
        .run();
    } catch {
      return error(409, 'email_taken', 'این ایمیل قبلاً ثبت شده است');
    }
    const token = await createSession(env, id);
    await logLogin(env, { identifier: name, email, role: 'user', status: 'success', note: 'ثبت‌نام کاربر جدید' });
    const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<Row>();
    return json({ token, user: toUser(row!) }, 201);
  }

  if (method === 'POST' && route === 'auth/login') {
    const body = await readBody(request);
    const email = str(body.email).trim().toLowerCase();
    const password = str(body.password);
    const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<Row>();
    if (!row || !(await verifyPassword(password, row.salt, row.password_hash))) {
      await logLogin(env, { identifier: email, email, role: row?.role || 'user', status: 'failed', note: 'ایمیل یا رمز عبور اشتباه' });
      return errUnauthorized('ایمیل یا رمز عبور اشتباه است');
    }
    if (row.banned) {
      await logLogin(env, { identifier: row.name, email, role: row.role, status: 'failed', note: 'حساب مسدود شده است' });
      return errForbidden('حساب شما مسدود شده است');
    }
    const now = Date.now();
    await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(now, row.id).run();
    row.last_seen_at = now;
    const token = await createSession(env, row.id);
    await logLogin(env, { identifier: row.name, email, role: row.role, status: 'success', note: 'ورود موفق' });
    return json({ token, user: toUser(row) });
  }

  if (method === 'POST' && route === 'auth/admin-login') {
    const body = await readBody(request);
    const username = str(body.username).trim();
    const password = str(body.password);
    const expectedUsername = env.ADMIN_USERNAME || 'carbon-admin';
    const fail = async (note: string) => {
      await logLogin(env, { identifier: username || expectedUsername, email: 'admin@carbon.local', role: 'admin', status: 'failed', note });
      return errUnauthorized('نام کاربری یا رمز عبور مدیر اشتباه است');
    };
    if (username !== expectedUsername) return fail('نام کاربری مدیر اشتباه');

    const storedHash = await getSetting(env, 'admin_password_hash');
    const storedSalt = await getSetting(env, 'admin_password_salt');
    let passwordHash = storedHash || '';
    let salt = storedSalt || '';
    if (storedHash && storedSalt) {
      if (!(await verifyPassword(password, storedSalt, storedHash))) return fail('رمز عبور مدیر اشتباه');
    } else if (env.ADMIN_PASSWORD) {
      if (!timingSafeEqual(password, env.ADMIN_PASSWORD)) return fail('رمز عبور مدیر اشتباه');
      // First successful login: persist a salted hash so the password can be
      // changed from the admin panel afterwards.
      salt = randomSaltHex();
      passwordHash = await hashPassword(password, salt);
      await setSetting(env, 'admin_password_salt', salt);
      await setSetting(env, 'admin_password_hash', passwordHash);
    } else {
      return error(503, 'admin_not_configured', 'رمز ادمین تنظیم نشده است');
    }

    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO users (id, name, email, password_hash, salt, role, banned, created_at, last_seen_at)
       VALUES ('admin', 'Carbon Admin', 'admin@carbon.local', ?, ?, 'admin', 0, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = 'Carbon Admin', email = 'admin@carbon.local',
         password_hash = excluded.password_hash, salt = excluded.salt,
         role = 'admin', banned = 0, last_seen_at = excluded.last_seen_at`,
    )
      .bind(passwordHash, salt, now, now)
      .run();
    const token = await createSession(env, 'admin');
    await logLogin(env, { identifier: username, email: 'admin@carbon.local', role: 'admin', status: 'success', note: 'ورود مدیر سایت' });
    const row = await env.DB.prepare("SELECT * FROM users WHERE id = 'admin'").first<Row>();
    return json({ token, user: toUser(row!) });
  }

  if (method === 'POST' && route === 'auth/logout') {
    const token = bearerToken(request);
    if (token) {
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
    }
    return json({ ok: true });
  }

  if (method === 'GET' && route === 'me') {
    const auth = await getUser(request, env);
    if (!auth || auth.row.banned) return json({ user: null });
    return json({ user: toUser(auth.row) });
  }

  // ---- Articles -----------------------------------------------------------
  if (method === 'GET' && route === 'articles') {
    const auth = await getUser(request, env);
    const viewerId = auth && !auth.row.banned ? auth.row.id : '';
    const category = url.searchParams.get('category') || '';
    const q = (url.searchParams.get('q') || '').trim();
    const sort = url.searchParams.get('sort') === 'views' ? 'a.views DESC, a.created_at DESC' : 'a.created_at DESC';
    const where: string[] = [];
    const binds: unknown[] = [viewerId];
    if (category && category !== 'all') {
      where.push('a.category = ?');
      binds.push(category);
    }
    if (q) {
      const like = `%${q.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
      where.push(
        "(a.title LIKE ? ESCAPE '\\' OR a.summary LIKE ? ESCAPE '\\' OR a.author_name LIKE ? ESCAPE '\\' OR a.body LIKE ? ESCAPE '\\')",
      );
      binds.push(like, like, like, like);
    }
    const sql = `${ARTICLE_SELECT}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY ${sort} LIMIT 100`;
    const { results } = await env.DB.prepare(sql).bind(...binds).all<Row>();
    return json({ articles: (results || []).map(toArticle) });
  }

  if (method === 'POST' && route === 'articles') {
    const auth = await requireAuth(request, env);
    if (auth instanceof Response) return auth;
    const checked = validateArticleInput(await readBody(request));
    if ('error' in checked) return checked.error;
    const f = checked.fields;
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO articles (id, title, summary, body, category, cover_url, author_name, author_id, created_at, read_minutes, views, featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    )
      .bind(id, f.title, f.summary, f.body, f.category, f.coverUrl, auth.row.name, auth.row.id, Date.now(), f.readMinutes)
      .run();
    const row = await fetchArticle(env, id, auth.row.id);
    return json({ article: toArticle(row!) }, 201);
  }

  // /api/articles/:id[/view|/like|/comments]
  if (seg[1] === 'articles' && seg[2]) {
    const articleId = seg[2];
    const sub = seg[3] || '';

    if (method === 'GET' && !sub) {
      const auth = await getUser(request, env);
      const viewerId = auth && !auth.row.banned ? auth.row.id : '';
      const row = await fetchArticle(env, articleId, viewerId);
      if (!row) return errNotFound('مقاله یافت نشد');
      const { results } = await env.DB.prepare(
        'SELECT * FROM comments WHERE article_id = ? ORDER BY created_at ASC LIMIT 500',
      )
        .bind(articleId)
        .all<Row>();
      return json({ article: toArticle(row), comments: (results || []).map(toComment) });
    }

    if (method === 'POST' && sub === 'view') {
      const res = await env.DB.prepare('UPDATE articles SET views = views + 1 WHERE id = ?').bind(articleId).run();
      if (!res.meta.changes) return errNotFound('مقاله یافت نشد');
      const row = await env.DB.prepare('SELECT views FROM articles WHERE id = ?').bind(articleId).first<Row>();
      return json({ views: row!.views });
    }

    if (method === 'PUT' && !sub) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const existing = await env.DB.prepare('SELECT * FROM articles WHERE id = ?').bind(articleId).first<Row>();
      if (!existing) return errNotFound('مقاله یافت نشد');
      if (existing.author_id !== auth.row.id && auth.row.role !== 'admin') {
        return errForbidden('فقط نویسنده یا مدیر می‌تواند این مقاله را ویرایش کند');
      }
      const checked = validateArticleInput(await readBody(request));
      if ('error' in checked) return checked.error;
      const f = checked.fields;
      await env.DB.prepare(
        'UPDATE articles SET title = ?, summary = ?, body = ?, category = ?, cover_url = ?, read_minutes = ? WHERE id = ?',
      )
        .bind(f.title, f.summary, f.body, f.category, f.coverUrl, f.readMinutes, articleId)
        .run();
      const row = await fetchArticle(env, articleId, auth.row.id);
      return json({ article: toArticle(row!) });
    }

    if (method === 'DELETE' && !sub) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const existing = await env.DB.prepare('SELECT * FROM articles WHERE id = ?').bind(articleId).first<Row>();
      if (!existing) return errNotFound('مقاله یافت نشد');
      if (existing.author_id !== auth.row.id && auth.row.role !== 'admin') {
        return errForbidden('فقط نویسنده یا مدیر می‌تواند این مقاله را حذف کند');
      }
      await env.DB.batch([
        env.DB.prepare('DELETE FROM comments WHERE article_id = ?').bind(articleId),
        env.DB.prepare('DELETE FROM likes WHERE article_id = ?').bind(articleId),
        env.DB.prepare('DELETE FROM articles WHERE id = ?').bind(articleId),
      ]);
      return json({ ok: true });
    }

    if (method === 'POST' && sub === 'like') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const existing = await env.DB.prepare('SELECT id FROM articles WHERE id = ?').bind(articleId).first<Row>();
      if (!existing) return errNotFound('مقاله یافت نشد');
      const liked = await env.DB.prepare('SELECT 1 AS x FROM likes WHERE article_id = ? AND user_id = ?')
        .bind(articleId, auth.row.id)
        .first<Row>();
      if (liked) {
        await env.DB.prepare('DELETE FROM likes WHERE article_id = ? AND user_id = ?').bind(articleId, auth.row.id).run();
      } else {
        await env.DB.prepare('INSERT OR IGNORE INTO likes (article_id, user_id) VALUES (?, ?)').bind(articleId, auth.row.id).run();
      }
      const count = await env.DB.prepare('SELECT COUNT(*) AS c FROM likes WHERE article_id = ?').bind(articleId).first<Row>();
      return json({ liked: !liked, likeCount: count!.c });
    }

    if (method === 'POST' && sub === 'comments') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const existing = await env.DB.prepare('SELECT id FROM articles WHERE id = ?').bind(articleId).first<Row>();
      if (!existing) return errNotFound('مقاله یافت نشد');
      const text = str((await readBody(request)).text).trim();
      if (text.length < 1 || text.length > 500) return errBadRequest('متن دیدگاه باید بین ۱ تا ۵۰۰ نویسه باشد');
      const id = crypto.randomUUID();
      const now = Date.now();
      await env.DB.prepare(
        'INSERT INTO comments (id, article_id, author_name, author_id, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(id, articleId, auth.row.name, auth.row.id, text, now)
        .run();
      const row = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(id).first<Row>();
      return json({ comment: toComment(row!) }, 201);
    }
  }

  if (method === 'DELETE' && seg[1] === 'comments' && seg[2] && !seg[3]) {
    const auth = await requireAuth(request, env);
    if (auth instanceof Response) return auth;
    const existing = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(seg[2]).first<Row>();
    if (!existing) return errNotFound('دیدگاه یافت نشد');
    if (existing.author_id !== auth.row.id && auth.row.role !== 'admin') {
      return errForbidden('فقط نویسنده یا مدیر می‌تواند این دیدگاه را حذف کند');
    }
    await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(seg[2]).run();
    return json({ ok: true });
  }

  // ---- Voice --------------------------------------------------------------
  if (method === 'GET' && route === 'voice/groups') {
    return json({ groups: await fetchGroups(env) });
  }

  if (method === 'GET' && route === 'voice/ice-servers') {
    const auth = await requireAuth(request, env);
    if (auth instanceof Response) return auth;
    return json({ iceServers: await buildIceServers(env) });
  }

  if (method === 'POST' && route === 'voice/groups') {
    const auth = await requireAuth(request, env);
    if (auth instanceof Response) return auth;
    const body = await readBody(request);
    const name = str(body.name).trim();
    if (name.length < 2) return errBadRequest('نام گروه صوتی باید حداقل ۲ نویسه باشد');
    const topic = str(body.topic).trim().slice(0, 200);
    const category = CATEGORIES.includes(str(body.category)) ? str(body.category) : 'gaming';
    const preset = str(body.preset).trim().slice(0, 40) || 'studio';
    const rawMax = Number(body.maxMembers);
    const maxMembers = Number.isFinite(rawMax) ? Math.min(32, Math.max(2, Math.floor(rawMax))) : 12;
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO voice_groups (id, name, topic, category, created_by, creator_id, created_at, max_members, is_locked, preset)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    )
      .bind(id, name.slice(0, 80), topic, category, auth.row.name, auth.row.id, Date.now(), maxMembers, preset)
      .run();
    const row = await fetchGroupRow(env, id);
    return json({ group: toGroup(row!, []) }, 201);
  }

  // /api/voice/groups/:id/...
  if (seg[1] === 'voice' && seg[2] === 'groups' && seg[3]) {
    const groupId = seg[3];
    const sub = seg[4] || '';

    if (method === 'POST' && sub === 'join' && !seg[5]) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const group = await fetchGroupRow(env, groupId);
      if (!group) return errNotFound('گروه صوتی یافت نشد');
      if (group.is_locked && auth.row.role !== 'admin' && group.creator_id !== auth.row.id) {
        return errForbidden('این گروه صوتی قفل است');
      }
      await cleanupVoice(env);
      const mine = await env.DB.prepare('SELECT * FROM voice_participants WHERE group_id = ? AND user_id = ?')
        .bind(groupId, auth.row.id)
        .first<Row>();
      const active = await activeParticipants(env, groupId);
      if (!mine && active.length >= group.max_members) return error(409, 'group_full', 'ظرفیت این گروه صوتی تکمیل است');
      const now = Date.now();
      await env.DB.batch([
        env.DB.prepare('DELETE FROM voice_participants WHERE user_id = ? AND group_id != ?').bind(auth.row.id, groupId),
        env.DB.prepare(
          `INSERT INTO voice_participants (group_id, user_id, name, role, muted, admin_muted, deafened, speaking, joined_at, last_seen_at)
           VALUES (?, ?, ?, ?, 0, 0, 0, 0, ?, ?)
           ON CONFLICT(group_id, user_id) DO UPDATE SET name = excluded.name, role = excluded.role, last_seen_at = excluded.last_seen_at`,
        ).bind(groupId, auth.row.id, auth.row.name, auth.row.role, mine?.joined_at || now, now),
      ]);
      const participants = await activeParticipants(env, groupId);
      const self = participants.find((p) => p.userId === auth.row.id);
      // Start polling after any signals from a previous session so stale
      // offers/ICE from an earlier join are never replayed.
      const cursorRow = await env.DB.prepare(
        'SELECT COALESCE(MAX(id), 0) AS max_id FROM voice_signals WHERE group_id = ?',
      )
        .bind(groupId)
        .first<Row>();
      return json({
        participants,
        self: { userId: auth.row.id, adminMuted: !!self?.adminMuted, present: true },
        signalCursor: Number(cursorRow?.max_id || 0),
      });
    }

    if (method === 'POST' && sub === 'leave' && !seg[5]) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      await env.DB.batch([
        env.DB.prepare('DELETE FROM voice_participants WHERE group_id = ? AND user_id = ?').bind(groupId, auth.row.id),
        env.DB.prepare('DELETE FROM voice_signals WHERE group_id = ? AND (from_user_id = ? OR to_user_id = ?)').bind(
          groupId,
          auth.row.id,
          auth.row.id,
        ),
      ]);
      return json({ ok: true });
    }

    if (method === 'POST' && sub === 'heartbeat' && !seg[5]) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const body = await readBody(request);
      const res = await env.DB.prepare(
        'UPDATE voice_participants SET muted = ?, deafened = ?, speaking = ?, last_seen_at = ? WHERE group_id = ? AND user_id = ?',
      )
        .bind(body.muted ? 1 : 0, body.deafened ? 1 : 0, body.speaking ? 1 : 0, Date.now(), groupId, auth.row.id)
        .run();
      const participants = await activeParticipants(env, groupId);
      if (!res.meta.changes) {
        // Row is gone: the client was kicked (or the group was deleted).
        return json({ participants, self: { present: false, adminMuted: false } });
      }
      const self = participants.find((p) => p.userId === auth.row.id);
      return json({ participants, self: { present: true, adminMuted: !!self?.adminMuted } });
    }

    if (sub === 'signals' && !seg[5] && (method === 'POST' || method === 'GET')) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const participant = await env.DB.prepare('SELECT user_id FROM voice_participants WHERE group_id = ? AND user_id = ?')
        .bind(groupId, auth.row.id)
        .first<Row>();
      if (!participant) return errForbidden('ابتدا وارد این گروه صوتی شوید');

      if (method === 'POST') {
        const body = await readBody(request);
        const toUserId = str(body.toUserId).trim();
        const kind = str(body.kind).trim();
        // Clients send the payload as a JSON object (SDP / ICE candidate).
        // It must be stringified for storage — taking only string payloads
        // silently stored '' and no peer connection ever negotiated.
        const payload =
          typeof body.payload === 'string' ? body.payload : JSON.stringify(body.payload ?? null);
        if (!toUserId) return errBadRequest('گیرنده سیگنال مشخص نیست');
        if (!['offer', 'answer', 'ice', 'restart'].includes(kind)) return errBadRequest('نوع سیگنال معتبر نیست');
        if (payload.length > 20_000) return errBadRequest('حجم سیگنال بیش از حد مجاز است');
        const res = await env.DB.prepare(
          'INSERT INTO voice_signals (group_id, from_user_id, to_user_id, kind, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
          .bind(groupId, auth.row.id, toUserId, kind, payload, Date.now())
          .run();
        return json({ id: res.meta.last_row_id }, 201);
      }

      // GET signals addressed to me
      await env.DB.prepare('DELETE FROM voice_signals WHERE created_at < ?').bind(Date.now() - SIGNAL_TTL_MS).run();
      const since = Math.max(0, Math.floor(Number(url.searchParams.get('since')) || 0));
      const { results } = await env.DB.prepare(
        `SELECT * FROM voice_signals WHERE group_id = ? AND to_user_id = ? AND id > ?
         ORDER BY id ASC LIMIT 100`,
      )
        .bind(groupId, auth.row.id, since)
        .all<Row>();
      return json({
        signals: (results || []).map((r) => {
          let payload: unknown = r.payload;
          try {
            payload = JSON.parse(String(r.payload));
          } catch {
            /* legacy/plain payload — pass through as-is */
          }
          return {
            id: r.id,
            fromUserId: r.from_user_id,
            toUserId: r.to_user_id,
            kind: r.kind,
            payload,
            createdAt: r.created_at,
          };
        }),
      });
    }

    // /api/voice/groups/:id/participants/:userId/(mute|kick)
    if (method === 'POST' && sub === 'participants' && seg[5] && (seg[6] === 'mute' || seg[6] === 'kick') && !seg[7]) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const group = await fetchGroupRow(env, groupId);
      if (!group) return errNotFound('گروه صوتی یافت نشد');
      if (!canModerateGroup(auth.row, group)) return errForbidden('فقط مدیر یا سازنده گروه می‌تواند اعضا را مدیریت کند');
      const targetId = seg[5];
      if (seg[6] === 'mute') {
        const body = await readBody(request);
        const res = await env.DB.prepare('UPDATE voice_participants SET admin_muted = ? WHERE group_id = ? AND user_id = ?')
          .bind(body.muted ? 1 : 0, groupId, targetId)
          .run();
        if (!res.meta.changes) return errNotFound('این کاربر در گروه حضور ندارد');
        return json({ ok: true, adminMuted: !!body.muted });
      }
      await env.DB.batch([
        env.DB.prepare('DELETE FROM voice_participants WHERE group_id = ? AND user_id = ?').bind(groupId, targetId),
        env.DB.prepare('DELETE FROM voice_signals WHERE group_id = ? AND (from_user_id = ? OR to_user_id = ?)').bind(
          groupId,
          targetId,
          targetId,
        ),
      ]);
      return json({ ok: true });
    }
  }

  // ---- Admin --------------------------------------------------------------
  if (seg[1] === 'admin') {
    const auth = await requireAdmin(request, env);
    if (auth instanceof Response) return auth;

    if (method === 'GET' && route === 'admin/overview') {
      const now = Date.now();
      const counts = await env.DB.prepare(
        `SELECT (SELECT COUNT(*) FROM users) AS users,
                (SELECT COUNT(*) FROM articles) AS articles,
                (SELECT COUNT(*) FROM comments) AS comments,
                (SELECT COUNT(*) FROM voice_groups) AS voice_groups,
                (SELECT COUNT(*) FROM users WHERE last_seen_at >= ?) AS online`,
      )
        .bind(now - ONLINE_WINDOW_MS)
        .first<Row>();
      const { results: onlineRows } = await env.DB.prepare(
        'SELECT * FROM users WHERE last_seen_at >= ? ORDER BY last_seen_at DESC',
      )
        .bind(now - ONLINE_WINDOW_MS)
        .all<Row>();
      const { results: userRows } = await env.DB.prepare(
        `SELECT u.*, (SELECT COUNT(*) FROM articles a WHERE a.author_id = u.id) AS article_count
         FROM users u ORDER BY u.created_at DESC LIMIT 500`,
      ).all<Row>();
      const { results: logRows } = await env.DB.prepare(
        'SELECT * FROM login_logs ORDER BY created_at DESC LIMIT 100',
      ).all<Row>();
      const { results: articleRows } = await env.DB.prepare(
        `${ARTICLE_SELECT} ORDER BY a.created_at DESC LIMIT 100`,
      )
        .bind(auth.row.id)
        .all<Row>();
      return json({
        stats: {
          users: counts!.users,
          articles: counts!.articles,
          comments: counts!.comments,
          voiceGroups: counts!.voice_groups,
          online: counts!.online,
        },
        online: (onlineRows || []).map(toUser),
        users: (userRows || []).map((u) => ({ ...toUser(u), articleCount: u.article_count ?? 0 })),
        logs: (logRows || []).map((l) => ({
          id: l.id,
          identifier: l.identifier,
          email: l.email,
          role: l.role,
          status: l.status,
          note: l.note,
          createdAt: l.created_at,
        })),
        articles: (articleRows || []).map(toArticle),
        groups: await fetchGroups(env),
      });
    }

    if (method === 'POST' && route === 'admin/change-password') {
      const body = await readBody(request);
      const currentPassword = str(body.currentPassword);
      const newPassword = str(body.newPassword);
      if (newPassword.length < 8) return errBadRequest('رمز جدید مدیر باید حداقل ۸ نویسه باشد');
      const storedHash = await getSetting(env, 'admin_password_hash');
      const storedSalt = await getSetting(env, 'admin_password_salt');
      if (storedHash && storedSalt) {
        if (!(await verifyPassword(currentPassword, storedSalt, storedHash))) {
          return errUnauthorized('رمز فعلی مدیر اشتباه است');
        }
      } else if (env.ADMIN_PASSWORD) {
        if (!timingSafeEqual(currentPassword, env.ADMIN_PASSWORD)) {
          return errUnauthorized('رمز فعلی مدیر اشتباه است');
        }
      } else {
        return error(503, 'admin_not_configured', 'رمز ادمین تنظیم نشده است');
      }
      const salt = randomSaltHex();
      const hash = await hashPassword(newPassword, salt);
      await setSetting(env, 'admin_password_salt', salt);
      await setSetting(env, 'admin_password_hash', hash);
      await env.DB.prepare("UPDATE users SET password_hash = ?, salt = ? WHERE id = 'admin'").bind(hash, salt).run();
      return json({ ok: true });
    }

    // /api/admin/users/:id/(ban|role) and DELETE /api/admin/users/:id
    if (seg[2] === 'users' && seg[3]) {
      const targetId = seg[3];
      const sub = seg[4] || '';
      const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(targetId).first<Row>();
      if (!target) return errNotFound('کاربر یافت نشد');

      if (method === 'POST' && sub === 'ban' && !seg[5]) {
        if (targetId === 'admin' || targetId === auth.row.id) return errBadRequest('امکان مسدود کردن مدیر سایت وجود ندارد');
        const banned = !!(await readBody(request)).banned;
        await env.DB.prepare('UPDATE users SET banned = ? WHERE id = ?').bind(banned ? 1 : 0, targetId).run();
        if (banned) {
          await env.DB.batch([
            env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetId),
            env.DB.prepare('DELETE FROM voice_participants WHERE user_id = ?').bind(targetId),
            env.DB.prepare('DELETE FROM voice_signals WHERE from_user_id = ? OR to_user_id = ?').bind(targetId, targetId),
          ]);
        }
        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(targetId).first<Row>();
        return json({ ok: true, user: toUser(row!) });
      }

      if (method === 'POST' && sub === 'role' && !seg[5]) {
        const role = str((await readBody(request)).role);
        if (!['user', 'admin'].includes(role)) return errBadRequest('نقش کاربر معتبر نیست');
        if (targetId === 'admin' && role !== 'admin') return errBadRequest('نقش مدیر اصلی سایت قابل تغییر نیست');
        await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, targetId).run();
        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(targetId).first<Row>();
        return json({ ok: true, user: toUser(row!) });
      }

      if (method === 'DELETE' && !sub) {
        if (targetId === 'admin' || targetId === auth.row.id) return errBadRequest('امکان حذف مدیر سایت وجود ندارد');
        await env.DB.batch([
          env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetId),
          env.DB.prepare('DELETE FROM voice_participants WHERE user_id = ?').bind(targetId),
          env.DB.prepare('DELETE FROM voice_signals WHERE from_user_id = ? OR to_user_id = ?').bind(targetId, targetId),
          env.DB.prepare('DELETE FROM likes WHERE user_id = ?').bind(targetId),
          env.DB.prepare('DELETE FROM users WHERE id = ?').bind(targetId),
        ]);
        return json({ ok: true });
      }
    }

    if (method === 'POST' && seg[2] === 'articles' && seg[3] && seg[4] === 'feature' && !seg[5]) {
      const featured = !!(await readBody(request)).featured;
      const res = await env.DB.prepare('UPDATE articles SET featured = ? WHERE id = ?')
        .bind(featured ? 1 : 0, seg[3])
        .run();
      if (!res.meta.changes) return errNotFound('مقاله یافت نشد');
      const row = await fetchArticle(env, seg[3], auth.row.id);
      return json({ ok: true, article: toArticle(row!) });
    }

    if (seg[2] === 'voice' && seg[3] === 'groups' && seg[4]) {
      const groupId = seg[4];
      if (method === 'POST' && seg[5] === 'lock' && !seg[6]) {
        const locked = !!(await readBody(request)).locked;
        const res = await env.DB.prepare('UPDATE voice_groups SET is_locked = ? WHERE id = ?')
          .bind(locked ? 1 : 0, groupId)
          .run();
        if (!res.meta.changes) return errNotFound('گروه صوتی یافت نشد');
        const row = await fetchGroupRow(env, groupId);
        return json({ ok: true, group: toGroup(row!, await activeParticipants(env, groupId)) });
      }
      if (method === 'DELETE' && !seg[5]) {
        const existing = await fetchGroupRow(env, groupId);
        if (!existing) return errNotFound('گروه صوتی یافت نشد');
        await env.DB.batch([
          env.DB.prepare('DELETE FROM voice_participants WHERE group_id = ?').bind(groupId),
          env.DB.prepare('DELETE FROM voice_signals WHERE group_id = ?').bind(groupId),
          env.DB.prepare('DELETE FROM voice_groups WHERE id = ?').bind(groupId),
        ]);
        return json({ ok: true });
      }
    }
  }

  return errNotFound('مسیر درخواستی یافت نشد');
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      // The mobile/desktop apps bundle the frontend locally, so API calls are
      // cross-origin (capacitor://localhost, https://localhost, file://).
      // Auth uses Bearer tokens, not cookies, so a wildcard origin is safe.
      const cors = {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '86400',
      };
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: cors });
      }
      try {
        const res = await handleApi(request, env, url);
        const headers = new Headers(res.headers);
        for (const [k, v] of Object.entries(cors)) headers.set(k, v);
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
      } catch (e) {
        console.error('API error', e);
        const res = error(500, 'server_error', 'خطای داخلی سرور رخ داد');
        const headers = new Headers(res.headers);
        for (const [k, v] of Object.entries(cors)) headers.set(k, v);
        return new Response(res.body, { status: res.status, headers });
      }
    }

    // Static assets with SPA fallback for non-file routes.
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) return assetResponse;
    const lastSegment = url.pathname.split('/').filter(Boolean).pop() || '';
    if (lastSegment.includes('.')) return assetResponse; // a real missing file
    const indexUrl = new URL('/index.html', url.origin);
    return env.ASSETS.fetch(new Request(indexUrl, { method: 'GET', headers: request.headers }));
  },
};
