import { problemGuide, detailedSolution } from './lib/problem-guides.mjs';
import { buildProblem, topics } from './lib/problem-bank.mjs';
import { plan } from './lib/problem-schedule.mjs';
import { getLiveStreams } from './lib/live-streams.mjs';
import { sourceNewsMedia } from './lib/news-media.mjs';
import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { createReadStream, readFileSync, statSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { promisify } from 'node:util';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// node:sqlite is built in from Node 22.13 (unflagged). Fail with a clear message on older Node
// instead of an "unknown builtin module" crash.
const sqlite = await import('node:sqlite').catch(() => {
  console.error('AstroMN: Node.js ' + process.versions.node + ' хэт хуучин байна. Node.js 22.13 буюу түүнээс шинэ (24 зөвлөмжтэй) суулгана уу.\n' +
    'AstroMN needs Node.js 22.13 or newer (24 recommended).');
  process.exit(1);
});
const { DatabaseSync } = sqlite;

const root = fileURLToPath(new URL('.', import.meta.url));
const publicDir = resolve(root, 'public'); // everything the browser may download
const data = resolve(process.env.ASTROMN_DATA_DIR || resolve(root, '.data'));
mkdirSync(data, { recursive: true });
const database = new DatabaseSync(resolve(data, 'astromn.sqlite'));
database.exec(`
  PRAGMA busy_timeout = 3000;
  PRAGMA journal_mode = WAL;
  BEGIN IMMEDIATE;
  CREATE TABLE IF NOT EXISTS assistant_users (
    account TEXT PRIMARY KEY, salt BLOB NOT NULL, hash BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
    type TEXT NOT NULL, mime TEXT NOT NULL, contents BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS shared_videos (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, mime TEXT NOT NULL, contents BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, created TEXT NOT NULL, name TEXT NOT NULL,
    phone TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
    price INTEGER NOT NULL, image_mime TEXT, image BLOB
  );
  CREATE TABLE IF NOT EXISTS product_photos (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id),
    mime TEXT NOT NULL,
    contents BLOB NOT NULL
  );
  CREATE INDEX IF NOT EXISTS product_photos_by_product ON product_photos(product_id);
  CREATE TABLE IF NOT EXISTS product_comments (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    created TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS product_comments_by_product ON product_comments(product_id);
  CREATE TABLE IF NOT EXISTS gallery_comments (
    id TEXT PRIMARY KEY, photo_id TEXT NOT NULL,
    author TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS gallery_comments_by_photo ON gallery_comments(photo_id);
  CREATE TRIGGER IF NOT EXISTS remove_gallery_comments AFTER DELETE ON media
  BEGIN
    DELETE FROM gallery_comments WHERE photo_id = OLD.id;
  END;
  CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL,
    body TEXT NOT NULL, source TEXT NOT NULL, created TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS problem_publications (
    week TEXT NOT NULL,slot INTEGER NOT NULL CHECK(slot IN (1,2)),exercise INTEGER NOT NULL UNIQUE,
    problem_id TEXT NOT NULL UNIQUE,source TEXT NOT NULL DEFAULT '',created TEXT NOT NULL,
    PRIMARY KEY(week,slot)
  );
  CREATE TABLE IF NOT EXISTS problems (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, level TEXT NOT NULL DEFAULT '',
    statement TEXT NOT NULL, answer TEXT NOT NULL DEFAULT '',
    explanation TEXT NOT NULL DEFAULT '', created TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS advertisement (
    id INTEGER PRIMARY KEY CHECK (id IN (1, 2)), title TEXT NOT NULL, body TEXT NOT NULL, link TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS hero_video (
    id INTEGER PRIMARY KEY CHECK (id = 1), mime TEXT NOT NULL, contents BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS hero_videos (
    id INTEGER PRIMARY KEY, mime TEXT NOT NULL, contents BLOB NOT NULL, name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS hero_video_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1), active_src TEXT NOT NULL
  );
  INSERT OR IGNORE INTO hero_videos (id,mime,contents,name)
    SELECT id,mime,contents,'Өмнөх нүүр видео' FROM hero_video;
  DELETE FROM hero_video;
  CREATE TABLE IF NOT EXISTS advice_media (
    id TEXT PRIMARY KEY, image_url TEXT NOT NULL DEFAULT '', image_mime TEXT,
    image BLOB, video_url TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS daily_visitors (
    day TEXT NOT NULL, browser_id TEXT NOT NULL,
    PRIMARY KEY (day, browser_id)
  );
  CREATE TABLE IF NOT EXISTS site_settings (key TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS attachments (
    section TEXT NOT NULL, owner TEXT NOT NULL, kind TEXT NOT NULL,
    mime TEXT, contents BLOB, url TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (section, owner, kind)
  );
  CREATE TRIGGER IF NOT EXISTS remove_media_attachments AFTER DELETE ON media BEGIN
    DELETE FROM attachments WHERE section = 'gallery' AND owner = OLD.id;
  END;
  CREATE TRIGGER IF NOT EXISTS remove_news_attachments AFTER DELETE ON news BEGIN
    DELETE FROM attachments WHERE section = 'news' AND owner = OLD.id;
  END;
  CREATE TRIGGER IF NOT EXISTS remove_problem_attachments AFTER DELETE ON problems BEGIN
    DELETE FROM attachments WHERE section = 'problem' AND owner = OLD.id;
  END;
  CREATE TRIGGER IF NOT EXISTS remove_ad_attachments AFTER DELETE ON advertisement BEGIN
    DELETE FROM attachments WHERE section = 'ad' AND owner = CAST(OLD.id AS TEXT);
  END;
`);
for (const [table, column, definition] of [
  ['problems', 'archived', 'INTEGER NOT NULL DEFAULT 0'],
  ['problems', 'guide_text', "TEXT NOT NULL DEFAULT ''"],
  ['problems', 'automated', 'INTEGER NOT NULL DEFAULT 0'],
  ['problems', 'answer_approved', 'INTEGER NOT NULL DEFAULT 0'],
  ['problems', 'proposed_explanation', "TEXT NOT NULL DEFAULT ''"],
  ['problems', 'embed', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['media', 'free_photo', 'INTEGER NOT NULL DEFAULT 0'],
  ['media', 'description', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'preview', 'BLOB'],
  ['media', 'youtube_id', 'TEXT'],
  ['media', 'donation_bank', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'donation_holder', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'donation_account', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'telescope', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'camera', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'mount', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'filters', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'exposure', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'location', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'captured_date', "TEXT NOT NULL DEFAULT ''"],
  ['media', 'bortle', "TEXT NOT NULL DEFAULT ''"],
  ['orders', 'status', "TEXT NOT NULL DEFAULT 'new'"],
  ['products', 'stock', 'INTEGER'],
  ['products', 'cover_id', 'TEXT'],
  ['products', 'hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['products', 'youtube_id', 'TEXT'],
  ['news', 'hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['advertisement', 'hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['shared_videos', 'uploader', 'TEXT'],
  ['product_photos', 'preview', 'BLOB'],
  ['shared_videos', 'created', "TEXT NOT NULL DEFAULT ''"],
]) {
  if (!database.prepare('PRAGMA table_info(' + table + ')').all().some((field) => field.name === column)) {
    database.exec('ALTER TABLE ' + table + ' ADD COLUMN ' + column + ' ' + definition);
  }
}
database.exec(`
  CREATE TABLE IF NOT EXISTS problem_discussion (
    id TEXT PRIMARY KEY,problem_id TEXT NOT NULL,parent_id TEXT,
    kind TEXT NOT NULL CHECK(kind IN ('comment','answer')),
    author TEXT NOT NULL,body TEXT NOT NULL,created TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','hidden')),
    CHECK(parent_id IS NULL OR kind='comment')
  );
  CREATE INDEX IF NOT EXISTS problem_discussion_lookup ON problem_discussion(problem_id,status,created);
  CREATE INDEX IF NOT EXISTS problem_discussion_parent ON problem_discussion(parent_id);
  CREATE TRIGGER IF NOT EXISTS cleanup_problem_discussion AFTER DELETE ON problems BEGIN
    DELETE FROM problem_discussion WHERE problem_id=OLD.id;
  END;
  CREATE TRIGGER IF NOT EXISTS cleanup_problem_replies AFTER DELETE ON problem_discussion WHEN OLD.parent_id IS NULL BEGIN
    DELETE FROM problem_discussion WHERE parent_id=OLD.id;
  END;
  CREATE TRIGGER IF NOT EXISTS archive_prior_problems AFTER INSERT ON problems WHEN NEW.hidden=0 BEGIN
    UPDATE problems SET archived=1 WHERE id<>NEW.id AND hidden=0 AND archived=0;
  END;
`);
if (database.prepare("SELECT sql FROM sqlite_schema WHERE name = 'advertisement'").get().sql.includes('CHECK (id = 1)')) {
  database.exec(`
    DROP TRIGGER remove_ad_attachments;
    ALTER TABLE advertisement RENAME TO advertisement_legacy;
    CREATE TABLE advertisement (
      id INTEGER PRIMARY KEY CHECK (id IN (1, 2)), title TEXT NOT NULL,
      body TEXT NOT NULL, link TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO advertisement (id,title,body,link,hidden)
      SELECT id,title,body,link,hidden FROM advertisement_legacy;
    DROP TABLE advertisement_legacy;
    CREATE TRIGGER remove_ad_attachments AFTER DELETE ON advertisement BEGIN
      DELETE FROM attachments WHERE section = 'ad' AND owner = CAST(OLD.id AS TEXT);
    END;
  `);
}
if (!database.prepare("SELECT 1 FROM site_settings WHERE key = 'catalog_initialized'").get()) {
  if (!database.prepare('SELECT 1 FROM products LIMIT 1').get()) {
    const starterCatalog = JSON.parse(readFileSync(resolve(root, 'catalog.json'), 'utf8').replace(/^\uFEFF/, ''));
    const insert = database.prepare('INSERT INTO products (id,name,description,price) VALUES (?, ?, ?, ?)');
    for (const item of starterCatalog) insert.run(item.id, item.name, item.description, item.price);
  }
  database.prepare("INSERT INTO site_settings (key) VALUES ('catalog_initialized')").run();
}
// Adds the starter problems once, straight into the archive, next to any the admins already wrote.
// A problem with the same title is skipped, and the flag stops problems the admins later delete
// from coming back. Each row goes in hidden and is shown by an UPDATE, because inserting a visible
// problem fires archive_prior_problems, which would archive the current scheduled problem.
if (!database.prepare("SELECT 1 FROM site_settings WHERE key = 'problems_initialized'").get()) {
  const starterProblems = JSON.parse(readFileSync(resolve(root, 'problems.json'), 'utf8').replace(/^\uFEFF/, ''));
  const exists = database.prepare('SELECT 1 FROM problems WHERE title = ?');
  const insert = database.prepare(
    'INSERT INTO problems (id,title,level,statement,answer,explanation,created,hidden,archived) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)'
  );
  const show = database.prepare('UPDATE problems SET hidden = 0 WHERE id = ?');
  // The archive lists problems newest first, so insert in reverse to keep the file's order on the page.
  // (Startup setup already runs inside one transaction, so this is all-or-nothing.)
  for (const item of starterProblems.toReversed()) {
    if (exists.get(item.title)) continue;
    const id = randomUUID();
    insert.run(id, item.title, item.level, item.statement, item.answer, item.explanation, new Date().toISOString());
    show.run(id);
  }
  database.prepare("INSERT INTO site_settings (key) VALUES ('problems_initialized')").run();
}
for (const {id} of database.prepare('SELECT id FROM products WHERE image IS NOT NULL').all()) {
  const photoId = randomUUID();
  database.prepare(`
    INSERT INTO product_photos (id, product_id, mime, contents)
    SELECT ?, id, image_mime, image FROM products WHERE id = ?
  `).run(photoId, id);
  database.prepare('UPDATE products SET cover_id = COALESCE(cover_id, ?), image_mime = NULL, image = NULL WHERE id = ?')
    .run(photoId, id);
}
database.exec('COMMIT');

const orderStatuses = new Set(['new', 'confirmed', 'completed', 'cancelled']);
const advice = new Map([
  ['moon', {
    title:'Сарыг ажиглах',
    summary:'Сарны гэрэл, сүүдрийн зааг дээр тогоо, уулсын өндөр нам илүү тод харагддаг.',
    body:'Сар хавирган эсвэл тал хэлбэртэй үед гэрэл, сүүдрийн заагийг бага өсгөлтөөр хайгаарай. Дараа нь дурангаа тогтвортой байрлуулж, нэг тогоонд анхаарлаа төвлөрүүлэн ажиглалтаа тэмдэглээрэй.',
  }],
  ['star-photos', {
    title:'Одыг зургаар буулгах',
    summary:'Шөнийн тэнгэрийн зураг авахад тогтвортой суурь ба зөв фокус чухал.',
    body:'Камераа тогтвортой сууринд бэхлээд гар тохиргоонд шилжүүлээрэй. Тод од дээр дэлгэцээ томруулж фокус тааруулна. Туршилтын кадраа томруулж шалгаад од зураас болсон бол хөшигний хугацааг богиносгоорой.',
  }],
  ['telescopes', {
    title:'Дурангаа сонгох',
    summary:'Ажиглах биет, дурангийн диаметр, суурийн тогтвортой байдлыг харгалзаарай.',
    body:'Сар, гараг ажиглахад байрлуулахад хялбар дуран тохиромжтой. Бүдэг биетүүдийг харахад том диаметр, харанхуй тэнгэр хэрэгтэй. Дурангаар Нарыг ажиглах бол урд амсарт зориулагдсан нарны шүүлтүүр хэрэглэнэ.',
  }],
  ['meteor-showers', {
    title:'Солирын бороо ажиглах',
    summary:'Хотын гэрлээс хол, тэнгэр өргөн харагдах газраас солирын бороог нүдээрээ ажиглаарай.',
    body:'Ажиглах солирын борооны оргил хугацаа, үүлшил, Сар хэзээ жаргахыг урьдчилан шалгаарай. Сарны гэрэл багатай, тэнгэр цэлмэг шөнө бүдэг солир ч илүү сайн харагдана.\n\nХотын гэрлээс хол, тэнгэрийн хаяа халхлагдаагүй газар сонгоорой. Нүдээ харанхуйд дасгахын тулд 20–30 минут хүлээж, утасны тод дэлгэцээс зайлсхий.\n\nДулаан хувцаслаж, дээш харахад тухтай суух эсвэл хэвтэх зүйл авч яваарай. Солир тэнгэрийн өөр өөр хэсэгт үзэгдэж болох тул харах хүрээгээ өргөн байлгаж, энгийн нүдээрээ ажиглаарай.',
    source:'https://science.nasa.gov/solar-system/meteors-meteorites/lyrids/',
  }],
]);
const youtubeHosts = new Set(['youtu.be','youtube.com','www.youtube.com','m.youtube.com']);
const adminTextBytes = 8 * 1024 * 1024;
const maxMediaBytes = 50 * 1024 * 1024;
const maxImageBytes = 50 * 1024 * 1024;
const maxAudioBytes = 20 * 1024 * 1024;
// Shared-video quota per visitor. Visitors are told apart only by a cookie for now,
// so clearing cookies resets the quota; replace with real accounts later.
const maxVisitorUploadBytes = 500 * 1024 * 1024;
const uploaderCookie = /(?:^|;\s*)astromn_uploader=([A-Za-z0-9_-]{22})(?=;|$)/;
// Login lockout is per account, not per IP: the site sits behind a tunnel or proxy,
// so every visitor arrives from 127.0.0.1.
const loginFreeAttempts = 5;
const loginMaxLockMinutes = 30;
const loginFailures = new Map();
const adBanner = {width:1200,height:300,maxBytes:2 * 1024 * 1024};
const attachmentBytes = maxImageBytes + maxMediaBytes;
const galleryFormBytes = attachmentBytes + maxAudioBytes + adminTextBytes;
const adminPassword = process.argv[2] === 'orders' ? null : loadAdminPassword();
const assistantPasswords = process.argv[2] === 'orders' ? new Map() : new Map(
  ['assistant1', 'assistant2'].map((account) => [account, loadAdminPassword(account + '-password.json')])
);
const scryptAsync = promisify(scrypt);
const sessions = new Map();
const sessionLifetime = 8 * 60 * 60 * 1000;
let activeLogins = 0;
const visitorDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Ulaanbaatar', year:'numeric', month:'2-digit', day:'2-digit',
});
let activeVisitorDay;

if (process.argv[2] === 'orders') {
  const orders = database.prepare('SELECT * FROM orders ORDER BY rowid DESC').all();
  console.log(JSON.stringify(orders.map((order) => ({...order, items: JSON.parse(order.items)})), null, 2));
  database.close();
} else {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.ASTROMN_HOST || '127.0.0.1';
  createServer(handleRequest).listen(port, host, () => {
    console.log('AstroMN http://' + host + ':' + port + ' · мэдээллийн сан ' + formatBytes(databaseBytes()));
    scheduleBackups();
  });
}

function databaseBytes() {
  const {size} = database.prepare('SELECT page_count * page_size AS size FROM pragma_page_count, pragma_page_size').get();
  return size;
}

function formatBytes(bytes) {
  return bytes >= 1024 ** 3 ? (bytes / 1024 ** 3).toFixed(2) + ' ГБ' : (bytes / 1024 ** 2).toFixed(1) + ' МБ';
}

// Daily database backup. Everything (full-quality originals included) lives in one SQLite file,
// so this file is the whole site. Point ASTROMN_BACKUP_DIR at an external drive or synced cloud
// folder: a copy on the same disk does not survive a disk failure.
const backupDir = resolve(process.env.ASTROMN_BACKUP_DIR || resolve(data, 'backups'));
const backupKeep = Math.max(1, Number(process.env.ASTROMN_BACKUP_KEEP) || 2);
let lastBackupDay = '';

function scheduleBackups() {
  const within = relative(data, backupDir);
  if (!within.startsWith('..') && !isAbsolute(within)) {
    console.warn('AstroMN: нөөц хуулбар сайттай нэг дискэнд хадгалагдаж байна (' + backupDir + '). ' +
      'ASTROMN_BACKUP_DIR-ийг гадаад диск эсвэл үүлэн хавтас руу заана уу.');
  }
  const tick = () => runBackup().catch((error) => console.error('AstroMN: нөөцлөлт амжилтгүй:', error.message));
  setTimeout(tick, 60_000);
  setInterval(tick, 60 * 60_000).unref();
}

async function runBackup() {
  const day = visitorDate.format(new Date());
  if (day === lastBackupDay) return;
  mkdirSync(backupDir, {recursive:true});
  const existing = readdirSync(backupDir).filter((name) => /^astromn-\d{4}-\d{2}-\d{2}\.sqlite$/.test(name)).sort();
  if (existing.includes('astromn-' + day + '.sqlite')) { lastBackupDay = day; return; }
  const target = resolve(backupDir, 'astromn-' + day + '.sqlite');
  const partial = target + '.partial';
  rmSync(partial, {force:true});
  const started = Date.now();
  // sqlite.backup copies page by page without blocking the server; VACUUM INTO is the fallback.
  if (typeof sqlite.backup === 'function') await sqlite.backup(database, partial, {rate:256});
  else database.prepare('VACUUM INTO ?').run(partial);
  renameSync(partial, target);
  lastBackupDay = day;
  for (const old of [...existing, 'astromn-' + day + '.sqlite'].slice(0, -backupKeep)) {
    rmSync(resolve(backupDir, old), {force:true});
  }
  console.log('AstroMN: нөөц хуулбар ' + target + ' (' + formatBytes(statSync(target).size) + ', ' +
    Math.round((Date.now() - started) / 1000) + ' сек)');
}

function loadAdminPassword(filename = 'admin-password.json') {
  let config;
  try {
    config = JSON.parse(readFileSync(resolve(data, filename), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  if (!/^[a-f0-9]{32}$/.test(config?.salt) || !/^[a-f0-9]{64}$/.test(config?.hash)) {
    throw new Error('Invalid AstroMN admin password configuration.');
  }
  return {salt:Buffer.from(config.salt,'hex'), hash:Buffer.from(config.hash,'hex')};
}

function json(response, status, body) {
  response.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
  response.end(JSON.stringify(body));
}

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

async function readBody(request, maximum) {
  if (Number(request.headers['content-length']) > maximum) {
    request.resume();
    fail(413, 'Файл эсвэл хүсэлтийн хэмжээ хэтэрсэн байна.');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({destroyOnReturn:false})) {
    length += chunk.length;
    if (length > maximum) {
      request.resume();
      fail(413, 'Файл эсвэл хүсэлтийн хэмжээ хэтэрсэн байна.');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

function requireText(input, maximum, label) {
  if (typeof input !== 'string' || !input.trim() || input.trim().length > maximum) {
    fail(400, label + ' талбарыг шалгана уу.');
  }
  return input.trim();
}

function optionalText(input, maximum, label) {
  if (input == null || (typeof input === 'string' && !input.trim())) return '';
  return requireText(input, maximum, label);
}

function optionalLink(input) {
  const value = optionalText(input, 500, 'Холбоос');
  if (!value) return '';
  let url;
  try { url = new URL(value); } catch { fail(400, 'Холбоосын хаягийг шалгана уу.'); }
  if (url.protocol !== 'https:' || url.username || url.password) fail(400, 'https:// холбоос оруулна уу.');
  return url.href;
}

function youtubeId(input) {
  const link = optionalLink(input);
  if (!link) return null;
  const id = youtubeVideoId(new URL(link));
  if (!id) fail(400, 'YouTube видеоны холбоосыг шалгана уу.');
  return id;
}

function youtubeVideoId(url) {
  let id;
  if (url.hostname === 'youtu.be') id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  else if (youtubeHosts.has(url.hostname)) {
    id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:shorts|live|embed)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  return !url.port && /^[a-zA-Z0-9_-]{11}$/.test(id || '') ? id : null;
}

const bortleClasses = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9']);

function mediaDetails(value) {
  const description = optionalText(value.description, Infinity, 'Тайлбар');
  const bank = optionalText(value.bank, 60, 'Банк');
  const holder = optionalText(value.holder, 80, 'Данс эзэмшигч');
  const account = optionalText(value.account, 40, 'Дансны дугаар');
  if ((bank || holder || account) && (!bank || !holder || !/^[a-zA-Z0-9][a-zA-Z0-9 -]{3,39}$/.test(account))) {
    fail(400, 'Банк, данс эзэмшигч, дансны дугаарыг бүрэн оруулна уу.');
  }
  const telescope = optionalText(value.telescope, 120, 'Телескоп / Дуран');
  const camera = optionalText(value.camera, 120, 'Камер');
  const mount = optionalText(value.mount, 120, 'Суурь (Mount)');
  const filters = optionalText(value.filters, 160, 'Шүүлтүүр / Нэмэлт');
  const exposure = optionalText(value.exposure, 160, 'Авалтын тохиргоо');
  const location = optionalText(value.location, 120, 'Байршил');
  const capturedDate = optionalText(value.capturedDate ?? value.captured_date, 10, 'Авсан огноо');
  if (capturedDate && !/^\d{4}-\d{2}-\d{2}$/.test(capturedDate)) {
    fail(400, 'Авсан огнооны формат буруу байна.');
  }
  const bortle = optionalText(value.bortle, 2, 'Гэрлийн бохирдол (Bortle)');
  if (bortle && !bortleClasses.has(bortle)) {
    fail(400, 'Гэрлийн бохирдлын ангилал (Bortle 1–9) буруу байна.');
  }
  return {
    description, bank, holder, account,
    telescope, camera, mount, filters, exposure, location, capturedDate, bortle,
  };
}

function detectMime(bytes) {
  if (bytes.subarray(0, 3).equals(Buffer.from([255,216,255]))) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (bytes.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4';
  if (bytes.subarray(0, 4).equals(Buffer.from([26,69,223,163]))) return 'video/webm';
  return '';
}

// etag: pass one only for content that never changes under the same id. The browser then
// revalidates (Cache-Control: no-cache) and gets a body-less 304 instead of re-downloading,
// which matters on the shop's upload bandwidth. Visibility is still checked on every request,
// so hidden or deleted items stop showing immediately.
function playable(request, response, mime, length, send, etag) {
  const headers = {'Content-Type':mime, 'Accept-Ranges':'bytes', 'X-Content-Type-Options':'nosniff'};
  if (etag) {
    headers.ETag = etag;
    response.setHeader('Cache-Control', 'no-cache');
    const match = request.headers['if-none-match'];
    if (match && match.split(',').some((tag) => tag.trim() === etag)) {
      response.writeHead(304, {ETag:etag, 'Cache-Control':'no-cache'});
      response.end();
      return;
    }
  }
  const range = request.headers.range;
  let start = 0;
  let end = length - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      if (match[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(Number(match[2]), end);
      } else if (match[2]) {
        start = Math.max(length - Number(match[2]), 0);
      }
    }
    if (!match || (!match[1] && !match[2]) || start > end || start >= length) {
      response.writeHead(416, {...headers, 'Content-Range':'bytes */' + length});
      response.end();
      return;
    }
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + length;
  }
  response.writeHead(range ? 206 : 200, {...headers, 'Content-Length':end - start + 1});
  if (request.method === 'HEAD') response.end();
  else send(start, end);
}

const publicFiles = {
  '/':['index.html','text/html; charset=utf-8'],
  '/index.html':['index.html','text/html; charset=utf-8'],
  '/style.css':['style.css','text/css; charset=utf-8'],
  '/app.js':['app.js','text/javascript; charset=utf-8'],
  '/motion.css':['motion.css','text/css; charset=utf-8'],
  '/motion.js':['motion.js','text/javascript; charset=utf-8'],
  '/challenges.json':['challenges.json','application/json; charset=utf-8'],
  '/assets/quiet-space.jpg':['assets/quiet-space.jpg','image/jpeg'],
  '/assets/logo-mark.svg':['assets/logo-mark.svg','image/svg+xml'],
  '/assets/logo-bear.svg':['assets/logo-bear.svg','image/svg+xml'],
  '/assets/logo-bear-hat.svg':['assets/logo-bear-hat.svg','image/svg+xml'],
  '/assets/astro-mart.png':['assets/astro-mart.png','image/png'],
  '/admin-login':['admin.html','text/html; charset=utf-8'],
  '/admin.js':['admin.js','text/javascript; charset=utf-8'],
  '/video.mp4':['video.mp4','video/mp4'],
  '/hero-video':['video.mp4','video/mp4'],
  '/hero-video/bundled':['video.mp4','video/mp4'],
};
// Self-hosted brand fonts (OFL): Montserrat (display) and Golos Text (body), Latin + Cyrillic subsets.
for (const family of ['montserrat', 'golostext', 'ibmplexmono']) {
  for (const subset of ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']) {
    const name = 'assets/fonts/' + family + '-' + subset + '.woff2';
    if (family !== 'montserrat' && subset === 'latin-ext') continue; // Golos Text: no ₮, latin-ext not needed
    publicFiles['/' + name] = [name, 'font/woff2'];
  }
}

function heroClips() {
  const clips = database.prepare('SELECT id,name FROM hero_videos ORDER BY id').all()
    .map(({id,name}) => ({id,name,src:'/hero-video/' + id}));
  clips.push({id:null,name:'Шөнийн тэнгэр · анхны видео',src:'/hero-video/bundled'});
  const saved = database.prepare('SELECT active_src FROM hero_video_settings WHERE id = 1').get();
  const selected = clips.findIndex(({src}) => src === saved?.active_src);
  if (selected > 0) clips.unshift(...clips.splice(selected, 1));
  return clips;
}

function mediaEntry({id, title, author, type, youtube_id}) {
  return {id, title, author, type, youtubeId:youtube_id, src:youtube_id ? null : '/media/' + id};
}

function galleryEntry(row, type = row.type) {
  const entry = {...mediaEntry(row), location:row.location || '', bortle:row.bortle || ''};
  if (type === 'image') {
    const chars = Array.from(row.excerpt || '');
    entry.excerpt = chars.length > 160 ? chars.slice(0, 160).join('').trimEnd() + '…' : row.excerpt || '';
  }
  if (row.type === type) return entry;
  const {imageSrc,video} = attachmentInfo('gallery', row.id);
  if (type === 'image') return {...entry,type,src:imageSrc,youtubeId:null};
  return {...entry,type,src:video.url,youtubeId:video.id || null};
}

function newsEntry(item) {
  return {...item, ...attachmentInfo('news', item.id)};
}

function approval(value) {
  if (value === '1' || value === true || value === 1) return 1;
  if (value == null || value === false || value === 0 || value === '0') return 0;
  fail(400,'Хариу нийтлэх сонголт буруу.');
}

function solutionVisible(item) {
  return Boolean(item.answer_approved || item.explanation.trim());
}

function problemEntry(item, owner=false) {
  const {id,title,level,statement,hidden,created}=item;
  const automated=Boolean(item.automated);
  const exercise=automated ? database.prepare('SELECT exercise FROM problem_publications WHERE problem_id=?').get(id)?.exercise ?? null : null;
  const guide=problemGuide(exercise);
  const answerVisible=solutionVisible(item);
  const show=owner || answerVisible;
  const files=attachmentInfo('problem',id);
  if (!show) Object.assign(files,{video:null,videoUrl:'',audioSrc:''});
  const result={
    id,title,level,statement,hidden,created,automated,answerVisible,...files,
    archived:Boolean(item.archived),guide,guideText:item.guide_text||'',
    embed:automated || show ? item.embed : '',
    answer:show ? item.answer : '',
    explanation:owner ? item.explanation : (answerVisible ? (item.explanation || item.proposed_explanation) : '')
  };
  const method=(show && item.proposed_explanation) ? detailedSolution(exercise) : '';
  if(!owner && answerVisible && method && !item.explanation)
    result.explanation=[method,result.explanation].filter(Boolean).join('\n\n');
  if(owner) Object.assign(result,{detailedSolution:method,answerApproved:Boolean(item.answer_approved),proposedExplanation:item.proposed_explanation || ''});
  return result;
}

function verifyPublisher(request) {
  // Only the local scheduled workflow is allowed here, never the public tunnel.
  const h=request.headers;
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket.remoteAddress) ||
     h.host!=='127.0.0.1:'+request.socket.localPort || h.origin || h.forwarded || h['cf-connecting-ip'] ||
     h['x-forwarded-for'] || h['x-forwarded-host'] || h['cf-ray']) fail(403,'Хандалт хаалттай.');
  const match=/^Bearer (astromn_problems_[a-f0-9]{64})$/.exec(h.authorization || '');
  if(!match) fail(401,'Бодлого нийтлэх эрх шаардлагатай.');
  let stored='';
  try {stored=readFileSync(resolve(data,'problem-publisher.sha256'),'utf8').trim()}
  catch(e){if(e.code!=='ENOENT')throw e;}
  if(!/^[a-f0-9]{64}$/.test(stored) || !timingSafeEqual(createHash('sha256').update(match[1]).digest(),Buffer.from(stored,'hex')))
    fail(403,'Бодлого нийтлэх эрхгүй.');
}

async function scheduledProblem(request,response) {
  verifyPublisher(request);
  const body=await readJson(request,16384);
  if (!body || typeof body!=='object' || Array.isArray(body) ||
      Object.keys(body).some(k=>k!=='sources') || !Array.isArray(body.sources ?? []))
    fail(400,'Сэдвийн жагсаалт буруу.');
  const result=withTransaction(()=>{
    const now=new Date();
    const {week,due,posted,slot,index,topic,source}=plan(database,now,body.sources||[],topics);
    if(!slot)return {published:false,week,due,posted};
    const generated=readProblemFields(buildProblem(index,topic));
    if(!generated.answer || !generated.explanation || !generated.embed) fail(500,'Бодлого дутуу байна.');
    const id=randomUUID(),created=now.toISOString();
    database.prepare(`INSERT INTO problems (id,title,level,statement,answer,explanation,proposed_explanation,embed,created,hidden,automated,answer_approved)
      VALUES (?,?,?,?,?,'',?,?,?,0,1,0)`).run(id,generated.title,generated.level,generated.statement,generated.answer,generated.explanation,generated.embed,created);
    database.prepare('INSERT INTO problem_publications(week,slot,exercise,problem_id,source,created) VALUES(?,?,?,?,?,?)')
      .run(week,slot,index,id,source,created);
    return {published:true,week,slot,id,title:generated.title,answerVisible:false};
  });
  return json(response,result.published?201:200,result);
}


const problemLevels = new Set(['Анхан', 'Дунд', 'Ахисан']);

function readProblemFields(input) {
  const level = optionalText(input?.level, 20, 'Түвшин');
  if (level && !problemLevels.has(level)) fail(400, 'Түвшингийн сонголтыг шалгана уу.');
  return {
    title:requireText(input?.title, 120, 'Бодлогын нэр'),
    level,
    statement:requireText(input?.statement, Infinity, 'Бодлогын өгөгдөл'),
    answer:optionalText(input?.answer, 200, 'Хариу'),
    embed:optionalText(input?.embed, 120000, 'HTML дүрслэл'),
    explanation:optionalText(input?.explanation, Infinity, 'Бодолтын тайлбар'),
  };
}

function isMultipart(request) {
  return (request.headers['content-type'] || '').startsWith('multipart/form-data;');
}

async function readNewsInput(request) {
  if (!isMultipart(request)) return {input:await readJson(request, adminTextBytes)};
  const form = await readForm(request, galleryFormBytes);
  return {input:Object.fromEntries(form),image:await readAttachment(form, 'image'),
    video:await readVideoAttachment(form),audio:await readAudio(form)};
}

// Display copies only: the uploaded original is always stored untouched next to its preview.
async function makeGalleryPreview(bytes, size = 1280) {
  try {
    return await sharp(bytes).autoOrient()
      .resize({width:size, height:size, fit:'inside', withoutEnlargement:true})
      .webp({quality:82}).toBuffer();
  } catch {
    fail(415, 'Зургийг дэлгэцийн хувилбарт хөрвүүлж чадсангүй.');
  }
}

// Display copy of a gallery photo (1280px WebP), made once and kept. The original is never changed.
async function serveGalleryPreview(request, response, id) {
  const findPreview = database.prepare("SELECT preview AS bytes FROM media WHERE id = ? AND type = 'image' AND hidden = 0 AND youtube_id IS NULL");
  const row = findPreview.get(id);
  if (!row) fail(404, 'Зураг олдсонгүй.');
  let preview = row.bytes;
  if (!preview) {
    const {contents} = database.prepare('SELECT contents FROM media WHERE id = ?').get(id);
    const generated = await makeGalleryPreview(Buffer.from(contents));
    database.prepare('UPDATE media SET preview = ? WHERE id = ? AND hidden = 0 AND preview IS NULL').run(generated, id);
    preview = findPreview.get(id)?.bytes;
    if (!preview) fail(404, 'Зураг олдсонгүй.');
  }
  return playable(request, response, 'image/webp', preview.length, (start, end) => {
    response.end(preview.subarray(start, end + 1));
  }, '"p-' + id + '-' + preview.length + '"');
}

function adsEnabled() {
  return !database.prepare("SELECT 1 FROM site_settings WHERE key = 'ads_disabled'").get();
}

function getAd(includeHidden = false, slot = 1) {
  if (!includeHidden && !adsEnabled()) return null;
  const ad = database.prepare('SELECT title,body,link,hidden FROM advertisement WHERE id = ? AND (hidden = 0 OR ?)')
    .get(slot, Number(includeHidden));
  if (!ad) return null;
  const attachments = attachmentInfo('ad', String(slot));
  const linkVideo = ad.link ? linkedVideo(ad.link, false) : null;
  return {...ad, ...attachments, video:attachments.video || (linkVideo?.type !== 'link' ? linkVideo : null)};
}

function visitorDay() {
  const day = visitorDate.format(new Date());
  if (activeVisitorDay !== day) {
    database.prepare('DELETE FROM daily_visitors WHERE day < ?').run(day);
    activeVisitorDay = day;
  }
  return day;
}

function recordVisit(request, response) {
  const day = visitorDay();
  const saved = /(?:^|;\s*)astromn_visit=(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_-]{22})(?=;|$)/
    .exec(request.headers.cookie || '');
  const sameDay = saved?.[1] === day;
  const browserId = sameDay ? saved[2] : randomBytes(16).toString('base64url');
  database.prepare('INSERT OR IGNORE INTO daily_visitors (day,browser_id) VALUES (?, ?)').run(day, browserId);
  if (!sameDay) {
    response.setHeader('Set-Cookie', 'astromn_visit=' + day + '.' + browserId + '; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax');
  }
}

function uploaderId(request, response) {
  const saved = uploaderCookie.exec(request.headers.cookie || '')?.[1];
  if (saved) return saved;
  const id = randomBytes(16).toString('base64url');
  response.setHeader('Set-Cookie', 'astromn_uploader=' + id + '; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax');
  return id;
}

function uploadedBytes(uploader) {
  return database.prepare('SELECT COALESCE(SUM(length(contents)), 0) AS total FROM shared_videos WHERE uploader = ?')
    .get(uploader).total;
}

function listComments() {
  return database.prepare(`
    SELECT 'product' AS section, comment.id, comment.author, comment.body, comment.created,
      item.name AS target
    FROM product_comments AS comment JOIN products AS item ON item.id = comment.product_id
    UNION ALL
    SELECT 'gallery', comment.id, comment.author, comment.body, comment.created,
      COALESCE(photo.title, CASE comment.photo_id
        WHEN 'sample-moon' THEN 'Сарны гадарга' WHEN 'sample-nebula' THEN 'Мананцар' ELSE comment.photo_id END) -- removed sample photos
    FROM gallery_comments AS comment LEFT JOIN media AS photo ON photo.id = comment.photo_id
    ORDER BY created DESC LIMIT 500
  `).all();
}

function todayVisits() {
  return database.prepare('SELECT COUNT(*) AS count FROM daily_visitors WHERE day = ?').get(visitorDay());
}

function adviceList() {
  return [...advice].map(([id, {title, summary}]) => ({id, title, summary}));
}

function getAdviceMedia(id) {
  const saved = database.prepare(`
    SELECT image_url AS imageUrl, image IS NOT NULL AS hasImage, video_url AS videoUrl
    FROM advice_media WHERE id = ?
  `).get(id);
  return {
    imageUrl:saved?.imageUrl || '',
    imageSrc:saved?.hasImage ? '/advice-images/' + id : saved?.imageUrl || '',
    videoUrl:saved?.videoUrl || '',
    videoFile:attachmentInfo('advice', id).video?.url || '',
  };
}

function linkedVideo(url, strict = true) {
  if (!url) return null;
  const parsed = new URL(url);
  if (youtubeHosts.has(parsed.hostname)) {
    const id = strict ? youtubeId(url) : youtubeVideoId(parsed);
    if (id) return {type:'youtube', id, url};
  }
  return {type:/\.(?:mp4|webm)$/i.test(parsed.pathname) ? 'file' : 'link', url};
}

function attachmentInfo(section, owner) {
  const rows = database.prepare('SELECT kind,url FROM attachments WHERE section = ? AND owner = ?').all(section, owner);
  const result = {imageSrc:'', video:null, videoUrl:''};
  if (section === 'gallery' || section === 'news' || section === 'problem') result.audioSrc = '';
  for (const {kind,url} of rows) {
    const src = '/attachments/' + section + '/' + owner + '/' + kind;
    if (kind === 'image') result.imageSrc = url || src;
    else if (kind === 'audio') result.audioSrc = src;
    else {
      result.videoUrl = url;
      result.video = url ? linkedVideo(url) : {type:'file',url:src};
    }
  }
  return result;
}

async function readAudio(form) {
  const file = form?.get('audio');
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > maxAudioBytes) fail(413, 'Аудио файл 20 МБ-аас хэтэрсэн байна.');
  const bytes = Buffer.from(await file.arrayBuffer());
  const wav = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
  const mp3 = bytes.toString('ascii', 0, 3) === 'ID3' ||
    (bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2 && (bytes[2] & 0xf0) > 0 && (bytes[2] & 0xf0) < 0xf0);
  if (wav) return {bytes, mime:'audio/wav'};
  if (mp3) return {bytes, mime:'audio/mpeg'};
  const type = file.type.split(';')[0];
  if (type === 'audio/webm' && detectMime(bytes) === 'video/webm') return {bytes, mime:type};
  if (type === 'audio/mp4' && detectMime(bytes) === 'video/mp4') return {bytes, mime:type};
  if (type === 'audio/ogg' && bytes.toString('ascii', 0, 4) === 'OggS') return {bytes, mime:type};
  fail(415, 'MP3 эсвэл WAV аудио файл сонгоно уу.');
}

async function readAttachment(form, kind, name = kind, limit = kind === 'image' ? maxImageBytes : maxMediaBytes) {
  const file = form?.get(name);
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > limit) fail(413, 'Файлын хэмжээ ' + limit / 1048576 + ' МБ-аас хэтэрсэн байна.');
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = detectMime(bytes);
  if (!mime.startsWith(kind + '/') || (file.type && file.type !== mime && file.type !== 'application/octet-stream')) {
    fail(415, kind === 'image' ? 'JPEG, PNG эсвэл WebP зураг сонгоно уу.' : 'MP4 эсвэл WebM видео сонгоно уу.');
  }
  return {bytes,mime};
}

async function readVideoAttachment(form, urlName = 'videoUrl') {
  const file = await readAttachment(form, 'video');
  const url = optionalLink(form?.get(urlName));
  if (file && url) fail(400, 'Видео файл эсвэл видеоны холбоосын аль нэгийг оруулна уу.');
  if (url) linkedVideo(url);
  return file || (url ? {url} : null);
}

function saveAttachment(section, owner, kind, asset, remove = false) {
  if (asset) {
    database.prepare(`
      INSERT INTO attachments (section,owner,kind,mime,contents,url) VALUES (?,?,?,?,?,?)
      ON CONFLICT(section,owner,kind) DO UPDATE SET mime=excluded.mime, contents=excluded.contents, url=excluded.url
    `).run(section, owner, kind, asset.mime || null, asset.bytes || null, asset.url || '');
  } else if (remove) {
    database.prepare('DELETE FROM attachments WHERE section = ? AND owner = ? AND kind = ?').run(section, owner, kind);
  }
}

function withTransaction(save) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = save();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

function serveAttachment(request, response, section, owner, kind) {
  const visible = {
    gallery:() => database.prepare('SELECT 1 FROM media WHERE id = ? AND hidden = 0').get(owner),
    news:() => database.prepare('SELECT 1 FROM news WHERE id = ? AND hidden = 0').get(owner),
    problem:() => {
      const item=database.prepare('SELECT answer_approved,explanation FROM problems WHERE id = ? AND hidden = 0').get(owner);
      return item && (kind==='image' || solutionVisible(item));
    },
    advice:() => advice.has(owner),
    ad:() => (owner === '1' || owner === '2') && getAd(false, Number(owner)),
  };
  if (!visible[section]()) fail(404, 'Файл олдсонгүй.');
  const row = database.prepare('SELECT mime,length(contents) AS size FROM attachments WHERE section=? AND owner=? AND kind=?')
    .get(section, owner, kind);
  if (!row?.size) fail(404, 'Файл олдсонгүй.');
  response.setHeader('Cache-Control', 'no-store');
  return playable(request, response, row.mime, row.size, (start, end) => {
    const chunk = database.prepare('SELECT substr(contents, ?, ?) AS bytes FROM attachments WHERE section=? AND owner=? AND kind=?')
      .get(start + 1, end - start + 1, section, owner, kind);
    response.end(chunk.bytes);
  });
}

function productEntry({id, name, description, price, stock, cover_id, hidden}) {
  return {id, name, description, price, stock, hidden:Boolean(hidden), coverId:cover_id, image:cover_id ? '/product-images/' + id : null};
}

function listProducts(includeHidden = false) {
  return database.prepare('SELECT id,name,description,price,stock,cover_id,hidden FROM products WHERE hidden = 0 OR ? ORDER BY rowid')
    .all(Number(includeHidden)).map(productEntry);
}

function getProduct(id, includeHidden = false) {
  const item = database.prepare('SELECT id,name,description,price,stock,cover_id,hidden,youtube_id FROM products WHERE id = ? AND (hidden = 0 OR ?)')
    .get(id, Number(includeHidden));
  if (!item) fail(404, 'Дуран олдсонгүй.');
  const images = database.prepare(`
    SELECT id FROM product_photos WHERE product_id = ? ORDER BY (id = ?) DESC, rowid
  `).all(id, item.cover_id).map((photo) => ({id:photo.id, src:'/product-images/' + id + '/' + photo.id}));
  return {...productEntry(item), images, youtubeId:item.youtube_id};
}

// Visitors get a 1600px WebP display copy (made once, then kept); the admin route
// (includeHidden) keeps serving the untouched original.
async function serveProductPhoto(request, response, productId, photoId, includeHidden = false) {
  const row = database.prepare(`
    SELECT photo.id, photo.mime, length(photo.contents) AS size, length(photo.preview) AS previewSize
    FROM products AS item JOIN product_photos AS photo ON photo.product_id = item.id
    WHERE item.id = ? AND photo.id = COALESCE(?, item.cover_id) AND (item.hidden = 0 OR ?)
  `).get(productId, photoId || null, Number(includeHidden));
  if (!row) fail(404, 'Зураг олдсонгүй.');
  if (!includeHidden) {
    let preview = row.previewSize ? database.prepare('SELECT preview FROM product_photos WHERE id = ?').get(row.id).preview : null;
    if (!preview) {
      const {contents} = database.prepare('SELECT contents FROM product_photos WHERE id = ?').get(row.id);
      try {
        preview = await makeGalleryPreview(Buffer.from(contents), 1600);
        database.prepare('UPDATE product_photos SET preview = ? WHERE id = ?').run(preview, row.id);
      } catch {}
    }
    if (preview) {
      return playable(request, response, 'image/webp', preview.length, (start, end) => {
        response.end(preview.subarray(start, end + 1));
      }, '"pp-' + row.id + '-' + preview.length + '"');
    }
  }
  response.setHeader('Cache-Control', 'no-store');
  return playable(request, response, row.mime, row.size, (start, end) => {
    const portion = database.prepare('SELECT substr(contents, ?, ?) AS bytes FROM product_photos WHERE id = ?')
      .get(start + 1, end - start + 1, row.id);
    response.end(portion.bytes);
  });
}

async function handleRequest(request, response) {
  try {
    const url = new URL(request.url, 'http://localhost');
    const {pathname:path} = url;
    const method = request.method;
    if (method === 'POST' || method === 'PATCH' || method === 'DELETE') {
      const origin = request.headers.origin;
      if (origin && new URL(origin).host !== request.headers.host) fail(403, 'Хүсэлтийг энэ сайтаас илгээнэ үү.');
    }
    const discussion=/^\/api\/problems\/([0-9a-f-]{36})\/discussion$/.exec(path);
    if(discussion)return await discussProblem(request,response,discussion[1]);
    if (method==='POST' && path==='/api/automation/problems') return await scheduledProblem(request,response);
    if (path.startsWith('/api/admin/')) return await handleAdmin(request, response, path);
    if (method === 'POST') {
      if (path === '/api/shared-videos') {
        request.resume();
        response.setHeader('Allow', 'GET');
        return json(response, 405, {error:'Видео файлыг зөвхөн админ нийтэлнэ.'});
      }
      if (path === '/api/media') {
        response.setHeader('Allow', 'GET');
        return json(response, 405, {error:'Галерейд зөвхөн админ нийтэлнэ.'});
      }
      if (path === '/api/orders') return await placeOrder(request, response);
      const galleryComment = /^\/api\/media\/([0-9a-f-]{36})\/comments$/.exec(path);
      if (galleryComment) return await addGalleryComment(request, response, galleryComment[1]);
      const comments = /^\/api\/products\/([a-z0-9-]{1,50})\/comments$/.exec(path);
      if (comments) return await addProductComment(request, response, comments[1]);
    }
    const sharedInfo = /^\/api\/shared-videos\/([a-f0-9-]{36})$/.exec(path);
    if (method === 'GET' && sharedInfo) {
      const row = database.prepare('SELECT id,title FROM shared_videos WHERE id = ?').get(sharedInfo[1]);
      if (!row) fail(404, 'Видео олдсонгүй.');
      return json(response, 200, {...row,src:'/shared-video/' + row.id});
    }
    if (method === 'GET' && path === '/api/live-streams') return json(response, 200, await getLiveStreams());
    if (method === 'GET' && path === '/api/health') return json(response, 200, {app:'astromn'});
    if (method === 'GET' && path === '/catalog.json') return json(response, 200, listProducts());
    const product = /^\/api\/products\/([a-z0-9-]{1,50})$/.exec(path);
    if (method === 'GET' && product) {
      const item = getProduct(product[1]);
      const comments = database.prepare(`
        SELECT id,author,body,created FROM product_comments WHERE product_id = ? ORDER BY rowid DESC
      `).all(item.id);
      return json(response, 200, {...item, comments});
    }
    if (method === 'GET' && path === '/api/news') {
      const day = url.searchParams.get('date');
      if (day !== null) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(400, 'Огноо буруу байна.');
        const date = new Date(day + 'T00:00:00Z');
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
          fail(400, 'Огноо буруу байна.');
        }
        const start = new Date(day + 'T00:00:00+08:00');
        const end = new Date(start.getTime() + 86400000);
        const news = database.prepare(
          'SELECT * FROM news WHERE hidden = 0 AND created >= ? AND created < ? ORDER BY created DESC, rowid DESC'
        ).all(start.toISOString(), end.toISOString());
        return json(response, 200, news.map(newsEntry));
      }
      const news = database.prepare('SELECT * FROM news WHERE hidden = 0 ORDER BY rowid DESC LIMIT 50').all();
      return json(response, 200, news.map(newsEntry));
    }
    if (method === 'GET' && path === '/api/ads') return json(response, 200, [getAd(), getAd(false, 2)]);
    if (method === 'GET' && path === '/api/ad') return json(response, 200, getAd());
    if (method === 'GET' && path === '/api/ad/2') return json(response, 200, getAd(false, 2));
    if (method === 'GET' && path === '/api/advice') return json(response, 200, adviceList());
    if (method === 'GET' && path === '/api/problems') {
      const rows = database.prepare('SELECT * FROM problems WHERE hidden = 0 ORDER BY rowid DESC').all();
      return json(response, 200, rows.map(item=>problemEntry(item)));
    }
    const adviceArticle = /^\/api\/advice\/([a-z-]+)$/.exec(path);
    if (method === 'GET' && adviceArticle) {
      const id = adviceArticle[1];
      const article = advice.get(id);
      if (!article) fail(404, 'Зөвлөгөө олдсонгүй.');
      const {imageSrc, videoUrl, videoFile} = getAdviceMedia(id);
      return json(response, 200, {...article, imageSrc, video:videoFile ? {type:'file',url:videoFile} : linkedVideo(videoUrl)});
    }
    if (method === 'GET' && path === '/api/hero-videos') return json(response, 200, heroClips());
    if (method === 'GET' && path === '/api/free-photos') {
      const photos = database.prepare(`
        SELECT id,title,author,type FROM media
        WHERE free_photo = 1 AND hidden = 0 ORDER BY rowid DESC
      `).all().map(mediaEntry);
      return json(response, 200, photos);
    }
    if (method === 'GET' && path === '/api/media') {
      const byType = database.prepare(`
        SELECT id,title,author,type,youtube_id,location,bortle,substr(description,1,161) AS excerpt FROM media
        WHERE hidden = 0 AND free_photo = 0 AND (type = ? OR EXISTS (
          SELECT 1 FROM attachments WHERE section = 'gallery' AND owner = media.id AND kind = ?
        )) ORDER BY rowid DESC LIMIT 60
      `);
      return json(response, 200, ['image','video'].flatMap((type) =>
        byType.all(type,type).map((row) => galleryEntry(row, type))));
    }
    const details = /^\/api\/media\/([0-9a-f-]{36})$/.exec(path);
    if (method === 'GET' && details) {
      const id = details[1];
      const entry = database.prepare(`
        SELECT id,title,author,type,youtube_id,description, donation_bank AS bank, donation_holder AS holder, donation_account AS account,
          telescope,camera,mount,filters,exposure,location,captured_date AS capturedDate,bortle
        FROM media WHERE id = ? AND hidden = 0
      `).get(id);
      if (!entry) fail(404, 'Нийтлэл олдсонгүй.');
      if (entry.id) Object.assign(entry, {primary:mediaEntry(entry)}, attachmentInfo('gallery', id));
      if (entry.type === 'image' || entry.imageSrc) {
        const comments = database.prepare(`
          SELECT id,author,body,created FROM gallery_comments WHERE photo_id = ? ORDER BY rowid DESC
        `).all(id);
        return json(response, 200, {...entry, comments});
      }
      return json(response, 200, entry);
    }
    if (method === 'GET' || method === 'HEAD') {
      const shared = /^\/shared-video\/([a-f0-9-]{36})$/.exec(path);
      if (shared) {
        const row = database.prepare('SELECT id,mime,length(contents) AS size FROM shared_videos WHERE id = ?').get(shared[1]);
        if (!row) fail(404, 'Видео олдсонгүй.');
        response.setHeader('Cache-Control', 'private, no-store');
        return playable(request, response, row.mime, row.size, (start, end) => {
          const chunk = database.prepare('SELECT substr(contents, ?, ?) AS bytes FROM shared_videos WHERE id = ?')
            .get(start + 1, end - start + 1, row.id);
          response.end(chunk.bytes);
        });
      }
      const attachment = /^\/attachments\/(gallery|news|advice|ad|problem)\/([a-z0-9-]+)\/(image|video|audio)$/.exec(path);
      if (attachment) return serveAttachment(request, response, ...attachment.slice(1));
      const adviceImage = /^\/advice-images\/([a-z-]+)$/.exec(path);
      if (adviceImage) {
        const row = database.prepare('SELECT image_mime, image FROM advice_media WHERE id = ? AND image IS NOT NULL')
          .get(adviceImage[1]);
        if (!row) fail(404, 'Зураг олдсонгүй.');
        response.setHeader('Cache-Control', 'no-store');
        return playable(request, response, row.image_mime, row.image.length, (start, end) => {
          response.end(row.image.subarray(start, end + 1));
        });
      }
      const heroClip = /^\/hero-video\/(\d+)$/.exec(path);
      if (path === '/hero-video' || heroClip) {
        response.setHeader('Cache-Control', 'no-store');
        const id = heroClip?.[1] ?? heroClips()[0].id;
        const active = id == null ? null : database.prepare(`
          SELECT id,mime,length(contents) AS size FROM hero_videos WHERE id = ?
        `).get(id);
        if (active) return playable(request, response, active.mime, active.size, (start, end) => {
          const chunk = database.prepare('SELECT substr(contents, ?, ?) AS bytes FROM hero_videos WHERE id = ?')
            .get(start + 1, end - start + 1, active.id);
          response.end(chunk.bytes);
        }, '"h-' + active.id + '-' + active.size + '"');
        if (heroClip) fail(404, 'Видео олдсонгүй.');
      }
      if (Object.hasOwn(publicFiles, path)) {
        const [name, mime] = publicFiles[path];
        const file = resolve(publicDir, name);
        if (path === '/' || path === '/index.html') {
          response.setHeader('Cache-Control', 'no-store');
          if (method === 'GET') recordVisit(request, response);
        } else if (path === '/admin-login' || path === '/app.js' || path === '/admin.js' || path === '/style.css' || path === '/challenges.json') {
          response.setHeader('Cache-Control', 'no-cache');
        }
        const stat = statSync(file);
        const isPage = path === '/' || path === '/index.html';
        return playable(request, response, mime, stat.size, (start, end) => {
          const stream = createReadStream(file, {start,end});
          stream.on('error', () => response.destroy());
          response.on('close', () => stream.destroy());
          stream.pipe(response);
        }, isPage ? undefined : '"f-' + Math.round(stat.mtimeMs).toString(36) + '-' + stat.size.toString(36) + '"');
      }
      const productImage = /^\/product-images\/([a-z0-9-]{1,50})(?:\/([a-f0-9-]{36}))?$/.exec(path);
      if (productImage) {
        return await serveProductPhoto(request, response, productImage[1], productImage[2]);
      }
      const media = /^\/media\/([0-9a-f-]{36})$/.exec(path);
      if (media) {
        const id = media[1];
        const row = database.prepare('SELECT type, mime, length(contents) AS size FROM media WHERE id = ? AND hidden = 0 AND youtube_id IS NULL').get(id);
        if (!row) fail(404, 'Файл олдсонгүй.');
        if (row.type === 'image') return await serveGalleryPreview(request, response, id);
        response.setHeader('Cache-Control', 'no-store');
        return playable(request, response, row.mime, row.size, (start, end) => {
          const chunk = database.prepare('SELECT substr(contents, ?, ?) AS bytes FROM media WHERE id = ?').get(start + 1, end - start + 1, id);
          response.end(chunk.bytes);
        }, '"m-' + id + '-' + row.size + '"');
      }
    }
    fail(404, 'Хуудас олдсонгүй.');
  } catch (error) {
    if (!error.status) console.error(error);
    if (!response.headersSent) json(response, error.status || 500, {error:error.status ? error.message : 'Серверийн алдаа гарлаа.'});
    else response.destroy();
  }
}

async function handleAdmin(request, response, path) {
  if (request.method === 'POST' && path === '/api/admin/login') {
    return await signIn(request, response);
  }
  const authorization = request.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (request.method === 'POST' && path === '/api/admin/news' && /^astromn_news_[a-f0-9]{64}$/.test(token)) {
    let expected = '';
    try { expected = readFileSync(resolve(data, 'news-publisher.sha256'), 'utf8').trim(); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const actual = createHash('sha256').update(token).digest();
    if (!/^[a-f0-9]{64}$/.test(expected) || !timingSafeEqual(actual, Buffer.from(expected, 'hex'))) {
      fail(401, 'Мэдээ нийтлэх эрх хүчингүй байна.');
    }
    return await publishNews(request, response, true);
  }
  const session = sessions.get(token);
  if (!session || session.expires <= Date.now()) {
    sessions.delete(token);
    fail(401, 'Админ хэсэгт дахин нэвтэрнэ үү.');
  }
  if(path.startsWith('/api/admin/problem-discussion'))return await moderateProblem(request,response,path,session);
  if (request.method === 'POST' && path === '/api/admin/logout') {
    sessions.delete(token);
    return json(response, 200, {signedOut:true});
  }
  if (path === '/api/admin/users') {
    if (request.method !== 'GET' && session.account !== 'admin') fail(403, 'Зөвхөн үндсэн админ хэрэглэгч нэмэх эрхтэй.');
    if (request.method === 'GET') {
      return json(response, 200, database.prepare('SELECT account FROM assistant_users ORDER BY account').all());
    }
    if (request.method === 'POST') {
      const {account, password} = await readJson(request, 8192) || {};
      if (typeof account !== 'string' || !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(account)) {
        fail(400, 'Нэвтрэх нэрийг жижиг латин үсэг эсвэл тоогоор эхлүүлж, 3–32 тэмдэгт оруулна уу.');
      }
      if (account === 'admin' || assistantPasswords.has(account)) fail(409, 'Энэ нэр бүртгэлтэй байна.');
      if (typeof password !== 'string' || password.trim().length < 10 || password.length > 256) {
        fail(400, 'Нууц үг 10–256 тэмдэгттэй байна.');
      }
      const salt = randomBytes(16);
      const hash = await scryptAsync(password, salt, 32);
      const result = database.prepare('INSERT INTO assistant_users VALUES (?,?,?) ON CONFLICT(account) DO NOTHING').run(account,salt,hash);
      if (!result.changes) fail(409, 'Энэ нэр бүртгэлтэй байна.');
      return json(response, 201, {account});
    }
  }
  if (request.method === 'GET' && path === '/api/admin/visits') return json(response, 200, todayVisits());
  if (request.method === 'GET' && path === '/api/admin/comments') {
    const comments = database.prepare(`
      SELECT c.id AS id, c.author, c.body, c.created AS created, 'photo' AS kind, m.hidden,
        COALESCE(m.title, CASE c.photo_id WHEN 'sample-moon' THEN 'Сарны гадарга'
          WHEN 'sample-nebula' THEN 'Мананцар' ELSE 'Зураг' END) AS title
      FROM gallery_comments c LEFT JOIN media m ON m.id = c.photo_id
      UNION ALL
      SELECT c.id, c.author, c.body, c.created, 'product', p.hidden, p.name
      FROM product_comments c JOIN products p ON p.id = c.product_id
      ORDER BY created DESC, id DESC
    `).all();
    return json(response, 200, comments);
  }

  if (request.method === 'GET' && path === '/api/admin/dashboard') {
    const news = database.prepare('SELECT * FROM news ORDER BY rowid DESC').all().map(newsEntry);
    const problems = database.prepare('SELECT * FROM problems ORDER BY rowid DESC').all().map(item=>problemEntry(item,session.account==='admin'));
    const tips = adviceList().map(({id, title}) => ({id,title,...getAdviceMedia(id)}));
    const freePhotos = database.prepare(`
      SELECT id,title,author,type,hidden FROM media WHERE free_photo = 1 ORDER BY rowid DESC
    `).all().map((row) => ({...row, ...mediaEntry(row)}));
    const orders = database.prepare('SELECT * FROM orders ORDER BY rowid DESC').all()
      .map((order) => ({...order, items:JSON.parse(order.items)}));
    const media = database.prepare(`
      SELECT id,title,author,type,hidden,description,youtube_id,free_photo,
        donation_bank AS bank, donation_holder AS holder, donation_account AS account,
        telescope,camera,mount,filters,exposure,location,captured_date AS capturedDate,bortle
      FROM media WHERE free_photo = 0 ORDER BY rowid DESC
    `).all().map((row) => ({...row, ...mediaEntry(row), ...attachmentInfo('gallery', row.id)}));
    return json(response, 200, {orders, media, freePhotos, news, problems, problemDiscussion:session.account==='admin'?discussionQueue():[], products:listProducts(true), ad:getAd(true), secondAd:getAd(true, 2), adsEnabled:adsEnabled(), advice:tips, visits:todayVisits(), comments:listComments(), storageBytes:databaseBytes()});
  }
  const comment = /^\/api\/admin\/comments\/(product|gallery)\/([0-9a-f-]{36})$/.exec(path);
  if (request.method === 'DELETE' && comment) {
    const table = comment[1] === 'product' ? 'product_comments' : 'gallery_comments';
    if (!database.prepare('DELETE FROM ' + table + ' WHERE id = ?').run(comment[2]).changes) fail(404, 'Сэтгэгдэл олдсонгүй.');
    return json(response, 200, {deleted:true});
  }
  if (request.method === 'POST' && path === '/api/admin/free-photos') {
    return await uploadFreePhoto(request, response);
  }
  if (request.method === 'POST' && path === '/api/admin/media') return await uploadMedia(request, response);
  const tip = /^\/api\/admin\/advice\/([a-z-]+)$/.exec(path);
  if (request.method === 'PATCH' && tip) return await saveAdviceMedia(request, response, tip[1]);
  if (request.method === 'PATCH' && path === '/api/admin/hero-video') {
    const {src} = await readJson(request, 1024) || {};
    if (!heroClips().some((clip) => clip.src === src)) fail(404, 'Видео олдсонгүй.');
    database.prepare(`
      INSERT INTO hero_video_settings (id,active_src) VALUES (1,?)
      ON CONFLICT(id) DO UPDATE SET active_src = excluded.active_src
    `).run(src);
    return json(response, 200, heroClips());
  }
  if (request.method === 'POST' && path === '/api/admin/hero-video') {
    const form = await readForm(request, maxMediaBytes);
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) fail(400, 'Видео файл сонгоно уу.');
    if (file.size > maxMediaBytes) fail(413, 'Видео 50 МБ-аас хэтэрсэн байна.');
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = detectMime(bytes);
    if (!mime.startsWith('video/') || (file.type && file.type !== mime)) fail(415, 'MP4 эсвэл WebM видео сонгоно уу.');
    const {lastInsertRowid} = withTransaction(() => {
      database.prepare('INSERT OR IGNORE INTO hero_video_settings (id,active_src) VALUES (1,?)')
        .run(heroClips()[0].src);
      return database.prepare('INSERT INTO hero_videos (mime,contents,name) VALUES (?, ?, ?)')
        .run(mime, bytes, file.name);
    });
    return json(response, 200, {src:'/hero-video/' + lastInsertRowid});
  }
  if (request.method === 'POST' && path === '/api/admin/news') return await publishNews(request, response);
  const news = /^\/api\/admin\/news\/([0-9a-f-]{36})$/.exec(path);
  if (news && request.method === 'PATCH') {
    const {input,image,video,audio} = await readNewsInput(request);
    if (typeof input?.hidden === 'boolean') {
      database.prepare('UPDATE news SET hidden = ? WHERE id = ?').run(Number(input.hidden), news[1]);
    } else {
      withTransaction(() => {
        const hasAudio = audio || (input.removeAudio !== 'on' && attachmentInfo('news', news[1]).audioSrc);
        const changed = database.prepare('UPDATE news SET title = ?, summary = ?, body = ?, source = ? WHERE id = ?')
          .run(requireText(input?.title,120,'Гарчиг'), optionalText(input?.summary,Infinity,'Товч мэдээ'),
            (hasAudio ? optionalText : requireText)(input?.body,Infinity,'Мэдээний текст'),
            optionalLink(input?.source), news[1]);
        if (!changed.changes) fail(404, 'Мэдээ олдсонгүй.');
        saveAttachment('news', news[1], 'image', image, input.removeImage === 'on');
        saveAttachment('news', news[1], 'video', video, input.removeVideo === 'on');
        saveAttachment('news', news[1], 'audio', audio, input.removeAudio === 'on');
      });
    }
    const item = database.prepare('SELECT * FROM news WHERE id = ?').get(news[1]);
    if (!item) fail(404, 'Мэдээ олдсонгүй.');
    return json(response, 200, newsEntry(item));
  }
  if (news && request.method === 'DELETE') {
    if (!database.prepare('DELETE FROM news WHERE id = ?').run(news[1]).changes) fail(404, 'Мэдээ олдсонгүй.');
    return json(response, 200, {deleted:true});
  }
  if (request.method === 'POST' && path === '/api/admin/problems') return await publishProblem(request, response, session.account==='admin');
  const problem = /^\/api\/admin\/problems\/([0-9a-f-]{36})$/.exec(path);
  if (problem && request.method === 'PATCH') {
    const {input,image,video,audio} = await readNewsInput(request);
    if (typeof input?.archived === 'boolean') {
      if(session.account!=='admin')fail(403,'Зөвхөн үндсэн админ архив өөрчилнө.');
      database.prepare('UPDATE problems SET archived=? WHERE id=?').run(Number(input.archived),problem[1]);
    } else if (typeof input?.hidden === 'boolean') {
      database.prepare('UPDATE problems SET hidden = ? WHERE id = ?').run(Number(input.hidden), problem[1]);
    } else {
      const fields = readProblemFields(input);
      withTransaction(() => {
        const old=database.prepare('SELECT * FROM problems WHERE id=?').get(problem[1]);
        if(!old) fail(404,'Бодлого олдсонгүй.');
        const approved=approval(input.answerApproved);
        if(session.account!=='admin'){
          if(approved || fields.explanation || old.automated || solutionVisible(old))
            fail(403,'Зөвхөн үндсэн админ тайлбар бичиж, хариу нийтэлнэ.');
          if(old.answer && !fields.answer) fields.answer=old.answer;
          if(old.embed && !fields.embed) fields.embed=old.embed;
        }
        const guideText=session.account==='admin' && Object.hasOwn(input,'guideText')
          ? optionalText(input.guideText,5000,'Нэмэлт заавар') : old.guide_text;
        const proposal=old.answer===fields.answer ? old.proposed_explanation : '';
        const changed = database.prepare(
          'UPDATE problems SET title = ?, level = ?, statement = ?, answer = ?, explanation = ?, embed = ?, answer_approved=?,proposed_explanation=?,guide_text=? WHERE id = ?'
        ).run(fields.title, fields.level, fields.statement, fields.answer, fields.explanation, old.automated?old.embed:fields.embed,approved,proposal,guideText,problem[1]);
        if (!changed.changes) fail(404, 'Бодлого олдсонгүй.');
        saveAttachment('problem', problem[1], 'image', image, input.removeImage === 'on');
        saveAttachment('problem', problem[1], 'video', video, input.removeVideo === 'on');
        saveAttachment('problem', problem[1], 'audio', audio, input.removeAudio === 'on');
      });
    }
    const item = database.prepare('SELECT * FROM problems WHERE id = ?').get(problem[1]);
    if (!item) fail(404, 'Бодлого олдсонгүй.');
    return json(response, 200, problemEntry(item,session.account==='admin'));
  }
  if (problem && request.method === 'DELETE') {
    if(session.account!=='admin')fail(403,'Зөвхөн үндсэн админ бодлого устгана.');
    if (!database.prepare('DELETE FROM problems WHERE id = ?').run(problem[1]).changes) fail(404, 'Бодлого олдсонгүй.');
    return json(response, 200, {deleted:true});
  }
  if (request.method === 'PATCH' && path === '/api/admin/ad-visibility') {
    const input = await readJson(request, 1024);
    if (typeof input?.enabled !== 'boolean') fail(400, 'Харагдах төлөвөө сонгоно уу.');
    if (input.enabled) database.prepare("DELETE FROM site_settings WHERE key = 'ads_disabled'").run();
    else database.prepare("INSERT OR IGNORE INTO site_settings (key) VALUES ('ads_disabled')").run();
    return json(response, 200, {enabled:adsEnabled()});
  }
  const adRoute = /^\/api\/admin\/ad(?:\/([12]))?$/.exec(path);
  const adSlot = Number(adRoute?.[1] || 1);
  if (request.method === 'DELETE' && adRoute) {
    database.prepare('DELETE FROM advertisement WHERE id = ?').run(adSlot);
    return json(response, 200, {deleted:true});
  }
  if (request.method === 'PATCH' && adRoute) {
    const form = isMultipart(request) ? await readForm(request, adBanner.maxBytes + maxMediaBytes + adminTextBytes) : null;
    const input = form ? Object.fromEntries(form) : await readJson(request, adminTextBytes);
    if (typeof input?.hidden === 'boolean') {
      const result = database.prepare('UPDATE advertisement SET hidden = ? WHERE id = ?').run(Number(input.hidden), adSlot);
      if (!result.changes) fail(404, 'Реклам олдсонгүй.');
      return json(response, 200, getAd(true, adSlot));
    }
    const title = optionalText(input?.title, 100, 'Рекламны гарчиг');
    const body = optionalText(input?.body, Infinity, 'Рекламны текст');
    const link = optionalLink(input?.link);
    const image = await readAttachment(form, 'image', 'image', adBanner.maxBytes);
    const video = await readVideoAttachment(form);
    if (video?.url && linkedVideo(video.url).type === 'link') {
      fail(400, 'YouTube, MP4 эсвэл WebM видеоны холбоос оруулна уу.');
    }
    if (image) {
      let dimensions;
      try { dimensions = await sharp(image.bytes).metadata(); }
      catch { fail(415, 'Рекламны зургийг уншиж чадсангүй.'); }
      if (dimensions.width !== adBanner.width || dimensions.height !== adBanner.height ||
          (dimensions.orientation && dimensions.orientation !== 1)) {
        fail(400, 'Рекламны зураг 1200 × 300 пиксел хэмжээтэй байна.');
      }
    }
    if (!title && (body || link || image || video)) fail(400, 'Рекламны гарчиг оруулна уу.');
    if (!title) database.prepare('DELETE FROM advertisement WHERE id = ?').run(adSlot);
    else withTransaction(() => {
      database.prepare(`
        INSERT INTO advertisement (id,title,body,link) VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body, link=excluded.link
      `).run(adSlot, title, body, link);
      saveAttachment('ad', String(adSlot), 'image', image, input.removeImage === 'on');
      saveAttachment('ad', String(adSlot), 'video', video, input.removeVideo === 'on');
    });
    return json(response, 200, getAd(true, adSlot));
  }
  if (request.method === 'POST' && path === '/api/admin/products') return await saveProduct(request, response);
  const product = /^\/api\/admin\/products\/([a-z0-9-]{1,50})$/.exec(path);
  if (product) {
    const id = product[1];
    if (request.method === 'GET') return json(response, 200, getProduct(id, true));
    if (request.method === 'DELETE') return json(response, 200, deleteProduct(id));
    if (request.method === 'PATCH') {
      if (request.headers['content-type']?.startsWith('multipart/form-data;')) {
        return await saveProduct(request, response, id);
      }
      const input = await readJson(request);
      if (typeof input?.hidden !== 'boolean') fail(400, 'Каталогийн төлөвийг шалгана уу.');
      database.prepare('UPDATE products SET hidden = ? WHERE id = ?').run(Number(input.hidden), id);
      return json(response, 200, getProduct(id, true));
    }
  }
  const photo = /^\/api\/admin\/products\/([a-z0-9-]{1,50})\/photos\/([0-9a-f-]{36})$/.exec(path);
  if (request.method === 'DELETE' && photo) {
    return json(response, 200, deleteProductPhoto(photo[1], photo[2]));
  }
  if (request.method === 'GET' && photo) return await serveProductPhoto(request, response, photo[1], photo[2], true);

  const order = /^\/api\/admin\/orders\/([0-9a-f-]{36})$/.exec(path);
  const media = /^\/api\/admin\/media\/([0-9a-f-]{36})$/.exec(path);
  if (request.method === 'DELETE' && media) {
    const result = database.prepare('DELETE FROM media WHERE id = ?').run(media[1]);
    if (!result.changes) fail(404, 'Нийтлэл олдсонгүй.');
    return json(response, 200, {deleted:true});
  }
  if (request.method !== 'PATCH' || (!order && !media)) fail(404, 'Хуудас олдсонгүй.');

  const form = media && isMultipart(request) ? await readForm(request, galleryFormBytes) : null;
  const update = form ? Object.fromEntries(form) : await readJson(request, media ? adminTextBytes : undefined);

  if (order) {
    if (!orderStatuses.has(update?.status)) fail(400, 'Захиалгын төлөв буруу байна.');
    const result = database.prepare('UPDATE orders SET status = ? WHERE id = ?').run(update.status, order[1]);
    if (!result.changes) fail(404, 'Захиалга олдсонгүй.');
    return json(response, 200, {status:update.status});
  }

  const row = database.prepare(`
    SELECT type,title,author,description,donation_bank AS bank,donation_holder AS holder,donation_account AS account,
      telescope,camera,mount,filters,exposure,location,captured_date AS capturedDate,bortle
    FROM media WHERE id = ?
  `).get(media[1]);
  if (!row) fail(404, 'Нийтлэл олдсонгүй.');
  if (typeof update?.hidden === 'boolean') {
    database.prepare('UPDATE media SET hidden = ? WHERE id = ?').run(Number(update.hidden), media[1]);
    return json(response, 200, {hidden:update.hidden});
  }
  if (typeof update?.description !== 'string') fail(400, 'Тайлбарын мэдээллийг шалгана уу.');
  const title = update.title === undefined ? row.title : requireText(update.title,80,'Бүтээлийн нэр');
  const author = update.author === undefined ? row.author : requireText(update.author,60,'Зохиогчийн нэр');
  const detail = mediaDetails({...row, ...update});
  const kind = row.type === 'image' ? 'video' : 'image';
  const asset = kind === 'video' ? await readVideoAttachment(form, 'youtube') : await readAttachment(form, kind);
  if (asset?.url) youtubeId(asset.url);
  const audio = await readAudio(form);
  withTransaction(() => {
    const changed = database.prepare(`
      UPDATE media SET title = ?, author = ?, description = ?, donation_bank = ?, donation_holder = ?, donation_account = ?,
        telescope = ?, camera = ?, mount = ?, filters = ?, exposure = ?, location = ?, captured_date = ?, bortle = ?
      WHERE id = ?
    `).run(title, author, detail.description, detail.bank, detail.holder, detail.account,
      detail.telescope, detail.camera, detail.mount, detail.filters, detail.exposure, detail.location, detail.capturedDate, detail.bortle, media[1]);
    if (!changed.changes) fail(404, 'Нийтлэл олдсонгүй.');
    saveAttachment('gallery', media[1], kind, asset, update.removeAttachment === 'on');
    saveAttachment('gallery', media[1], 'audio', audio, update.removeAudio === 'on');
  });
  json(response, 200, {title, author, ...detail, ...attachmentInfo('gallery', media[1])});
}

async function publishNews(request, response, automatic = false) {
  const {input,image,video,audio} = await readNewsInput(request);
  const item = {
    id:randomUUID(),
    title:requireText(input?.title, 120, 'Гарчиг'),
    summary:optionalText(input?.summary, Infinity, 'Товч мэдээ'),
    body:(audio ? optionalText : requireText)(input?.body, Infinity, 'Мэдээний текст'),
    source:optionalLink(input?.source),
    created:new Date().toISOString(), hidden:0,
  };
  const findExisting = () => automatic && item.source && database.prepare(
    'SELECT 1 FROM news WHERE source = ? LIMIT 1'
  ).get(item.source);
  const duplicateResult = () => json(response, 200, {status:'skipped', reason:'already_published', source:item.source});
  if (findExisting()) return duplicateResult();
  const remote = automatic ? await sourceNewsMedia(item.source, detectMime) : null;
  if (automatic && !(image || video || remote?.image || remote?.video)) {
    return json(response, 200, {status:'skipped', reason:'no_verified_media', source:item.source});
  }
  if (remote?.credits.length) item.body += '\n\n' + remote.credits.join('\n');
  let duplicate = false;
  withTransaction(() => {
    if (findExisting()) { duplicate = true; return; }
    database.prepare('INSERT INTO news (id,title,summary,body,source,created) VALUES (?, ?, ?, ?, ?, ?)')
      .run(item.id, item.title, item.summary, item.body, item.source, item.created);
    saveAttachment('news', item.id, 'image', image || remote?.image);
    saveAttachment('news', item.id, 'video', video || remote?.video);
    saveAttachment('news', item.id, 'audio', audio);
  });
  return duplicate ? duplicateResult() : json(response, 201, newsEntry(item));
}

async function publishProblem(request, response, owner) {
  const {input,image,video,audio} = await readNewsInput(request);
  const item = {
    id:randomUUID(),
    ...readProblemFields(input),
    answer_approved:approval(input.answerApproved),
    guide_text:owner ? optionalText(input.guideText,5000,'Нэмэлт заавар') : '',
    created:new Date().toISOString(),
    hidden:0,
  };
  if (!owner && solutionVisible(item)) fail(403,'Зөвхөн үндсэн админ тайлбар бичиж, хариу нийтэлнэ.');
  withTransaction(() => {
    database.prepare(
      'INSERT INTO problems (id,title,level,statement,answer,explanation,embed,created,answer_approved,guide_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(item.id, item.title, item.level, item.statement, item.answer, item.explanation, item.embed, item.created,item.answer_approved,item.guide_text);
    saveAttachment('problem', item.id, 'image', image);
    saveAttachment('problem', item.id, 'video', video);
    saveAttachment('problem', item.id, 'audio', audio);
  });
  return json(response, 201, problemEntry(item,owner));
}

async function signIn(request, response) {
  const {account = 'admin', password} = await readJson(request, 8192) || {};
  if (typeof account !== 'string' || account.length > 32) fail(401, 'Админы нууц үг буруу байна.');
  const credentials = account === 'admin' ? adminPassword : assistantPasswords.has(account)
    ? assistantPasswords.get(account) : database.prepare('SELECT salt,hash FROM assistant_users WHERE account=?').get(account);
  if (credentials === undefined) fail(401, 'Админы нууц үг буруу байна.');
  if (!credentials) fail(503, 'Админы нууц үг тохируулаагүй байна.');
  const failures = loginFailures.get(account);
  if (failures?.lockedUntil > Date.now()) {
    const minutes = Math.ceil((failures.lockedUntil - Date.now()) / 60000);
    fail(429, 'Нууц үгийг олон удаа буруу оруулсан тул ' + minutes + ' минутын дараа дахин оролдоно уу.');
  }
  if (typeof password !== 'string' || !password || password.length > 256) fail(401, 'Админы нууц үг буруу байна.');
  if (activeLogins >= 4) fail(429, 'Түр хүлээгээд дахин нэвтэрнэ үү.');
  activeLogins++;
  try {
    const actual = await scryptAsync(password, credentials.salt, credentials.hash.length);
    if (!timingSafeEqual(actual, credentials.hash)) {
      // After 5 misses in a row: lock 1 min, then 2, 4, 8… up to 30 min per further miss.
      const count = (loginFailures.get(account)?.count || 0) + 1;
      const extra = count - loginFreeAttempts;
      const lockMinutes = extra >= 0 ? Math.min(2 ** extra, loginMaxLockMinutes) : 0;
      loginFailures.set(account, {count, lockedUntil:Date.now() + lockMinutes * 60000});
      if (lockMinutes) console.warn(new Date().toISOString() + ' AstroMN: ' + count + ' failed logins for "' + account + '", locked ' + lockMinutes + ' min.');
      fail(401, 'Админы нууц үг буруу байна.');
    }
    loginFailures.delete(account);
    const now = Date.now();
    for (const [token, session] of sessions) if (session.expires <= now) sessions.delete(token);
    const token = randomBytes(32).toString('base64url');
    sessions.set(token, {expires:now + sessionLifetime, account});
    return json(response, 200, {token, account});
  } finally {
    activeLogins--;
  }
}

function deleteProduct(id) {
  database.exec('BEGIN IMMEDIATE');
  try {
    database.prepare('DELETE FROM product_photos WHERE product_id = ?').run(id);
    if (!database.prepare('DELETE FROM products WHERE id = ?').run(id).changes) fail(404, 'Дуран олдсонгүй.');
    database.exec('COMMIT');
    return {deleted:true};
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

function deleteProductPhoto(productId, photoId) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const deleted = database.prepare('DELETE FROM product_photos WHERE product_id = ? AND id = ?')
      .run(productId, photoId);
    if (!deleted.changes) fail(404, 'Энэ дурангийн зураг олдсонгүй.');
    database.prepare(`
      UPDATE products
      SET cover_id = (SELECT id FROM product_photos WHERE product_id = ? ORDER BY rowid LIMIT 1)
      WHERE id = ? AND cover_id = ?
    `).run(productId, productId, photoId);
    const item = getProduct(productId, true);
    database.exec('COMMIT');
    return item;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

async function readJson(request, limit = 65536) {
  const body = await readBody(request, limit);
  try { return JSON.parse(body); }
  catch { fail(400, 'Өөрчлөлтийн мэдээллийг шалгана уу.'); }
}

// Keep only short-lived abuse counters in memory. No address is saved with a post.
const submissionBuckets=new Map();
function checkSubmissionRate(request) {
  const key=String(request.headers['cf-connecting-ip'] || request.socket.remoteAddress || '').slice(0,80);
  const now=Date.now();
  if(submissionBuckets.size>1024){
    for(const [name,entry] of submissionBuckets)if(entry.until<=now)submissionBuckets.delete(name);
  }
  if(!submissionBuckets.has(key) && submissionBuckets.size>4096)fail(429,'Түр хүлээгээд дахин илгээнэ үү.');
  let entry=submissionBuckets.get(key);
  if(!entry || entry.until<=now) {
    entry={until:now+60000,count:0};submissionBuckets.set(key,entry);
  }
  if(++entry.count>60)fail(429,'Олон хүсэлт ирлээ. Нэг минутын дараа дахин оролдоно уу.');
}

function problemForDiscussion(id) {
  const problem=database.prepare('SELECT explanation,answer_approved FROM problems WHERE hidden=0 AND id=?').get(id);
  if(!problem) fail(404,'Бодлого олдсонгүй.');
  return problem;
}

async function discussProblem(request,response,id) {
  if(request.method==='GET'){
    const answerVisible=solutionVisible(problemForDiscussion(id));
    const entries=database.prepare(`
      SELECT d.id,d.kind,d.author,d.body,d.created,d.parent_id AS parentId
        FROM problem_discussion d
        LEFT JOIN problem_discussion parent ON parent.id=d.parent_id AND parent.problem_id=d.problem_id
        WHERE d.problem_id=? AND d.status='approved'
          AND (d.kind='comment' OR ?=1)
          AND (d.parent_id IS NULL OR (parent.status='approved' AND parent.kind='comment'))
        ORDER BY d.created DESC,d.rowid DESC
    `).all(id,Number(answerVisible));
    return json(response,200,{answerVisible,entries});
  }
  if(request.method!=='POST')fail(405,'Хүсэлтийн төрөл буруу.');
  checkSubmissionRate(request);
  if(!(request.headers['content-type']||'').toLowerCase().startsWith('application/json'))fail(415,'JSON өгөгдөл илгээнэ үү.');
  const input=await readJson(request,24000);
  const {kind,parentId}=input||{};
  if(!['comment','answer'].includes(kind))fail(400,'Сэтгэгдэл эсвэл бодолтоо сонгоно уу.');
  const author=optionalText(input.author,40,'Нэр') || 'Зочин';
  const body=requireText(input.body,3000,'Бичвэр');
  if(/[\r\n\u0000-\u001f]/.test(author)||body.includes('\x00'))fail(400,'Бичвэрээ шалгана уу.');
  if(parentId!=null && (kind!=='comment' || typeof parentId!=='string' || !/^[a-f0-9-]{36}$/.test(parentId)))
    fail(400,'Сэтгэгдлээ сонгоно уу.');
  withTransaction(()=>{
    problemForDiscussion(id);
    if(parentId && !database.prepare(`SELECT 1 FROM problem_discussion
      WHERE id=? AND problem_id=? AND parent_id IS NULL AND kind='comment' AND status='approved'`).get(parentId,id))
      fail(404,'Хариулах сэтгэгдэл олдсонгүй.');
    const now=new Date();
    const cutoff=new Date(now.getTime()-120000).toISOString();
    const repeat=database.prepare(`SELECT 1 FROM problem_discussion WHERE problem_id=? AND kind=?
        AND author=? AND body=? AND parent_id IS ? AND created>=? LIMIT 1`).get(id,kind,author,body,parentId??null,cutoff);
    if(!repeat)database.prepare(`INSERT INTO problem_discussion(id,problem_id,parent_id,kind,author,body,created)
      VALUES(?,?,?,?,?,?,?)`).run(randomUUID(),id,parentId??null,kind,author,body,now.toISOString());
  });
  return json(response,201,{pending:true});
}

function discussionQueue(id=null) {
  return database.prepare(`
    SELECT d.id,d.problem_id AS problemId,p.title,d.author,d.body,d.kind,d.status,d.created,
           d.parent_id AS parentId,parent.author AS parentAuthor,parent.body AS parentBody,parent.status AS parentStatus,
           p.hidden AS problemHidden,(p.answer_approved=1 OR length(trim(p.explanation))>0) AS answerVisible
    FROM problem_discussion d JOIN problems p ON p.id=d.problem_id
    LEFT JOIN problem_discussion parent ON parent.id=d.parent_id
    WHERE (? IS NULL OR d.id=?)
    ORDER BY (d.status='pending') DESC,d.created DESC,d.rowid DESC
  `).all(id,id).map(r=>({...r,answerVisible:Boolean(r.answerVisible),problemHidden:Boolean(r.problemHidden)}));
}

async function moderateProblem(request,response,path,session){
  if(session.account!=='admin')fail(403,'Зөвхөн үндсэн админ хянана.');
  if(request.method==='GET' && path==='/api/admin/problem-discussion')return json(response,200,discussionQueue());
  const match=/^\/api\/admin\/problem-discussion\/([0-9a-f-]{36})$/.exec(path);
  if(!match)fail(404,'Хаяг олдсонгүй.');
  const id=match[1];
  if(request.method==='DELETE'){
    if(!database.prepare('DELETE FROM problem_discussion WHERE id=?').run(id).changes)fail(404,'Бичвэр олдсонгүй.');
    return json(response,200,{deleted:true});
  }
  if(request.method!=='PATCH')fail(405,'Хүсэлтийн төрөл буруу.');
  const data=await readJson(request,1024);
  if(!['approved','hidden'].includes(data?.status))fail(400,'Төлөв буруу.');
  if(!database.prepare('UPDATE problem_discussion SET status=? WHERE id=?').run(data.status,id).changes)
    fail(404,'Бичвэр олдсонгүй.');
  return json(response,200,discussionQueue(id)[0]);
}


async function readComment(request) {
  const input = await readJson(request, 16384);
  return {
    id:randomUUID(),
    author:requireText(input?.author, 60, 'Харагдах нэр'),
    body:requireText(input?.body, 1500, 'Сэтгэгдэл'),
    created:new Date().toISOString(),
  };
}

async function addProductComment(request, response, productId) {
  const comment = await readComment(request);
  const result = database.prepare(`
    INSERT INTO product_comments (id,product_id,author,body,created)
    SELECT ?, id, ?, ?, ? FROM products WHERE id = ? AND hidden = 0
  `).run(comment.id, comment.author, comment.body, comment.created, productId);
  if (!result.changes) fail(404, 'Дуран олдсонгүй.');
  json(response, 201, comment);
}

async function addGalleryComment(request, response, photoId) {
  const comment = await readComment(request);
  const result = database.prepare(`
    INSERT INTO gallery_comments (id,photo_id,author,body,created)
    SELECT ?, ?, ?, ?, ? WHERE EXISTS (
      SELECT 1 FROM media WHERE id = ? AND hidden = 0 AND (type = 'image' OR EXISTS (
        SELECT 1 FROM attachments WHERE section = 'gallery' AND owner = media.id AND kind = 'image'
      ))
    )
  `).run(comment.id, photoId, comment.author, comment.body, comment.created, photoId);
  if (!result.changes) fail(404, 'Зураг олдсонгүй.');
  json(response, 201, comment);
}

async function readForm(request, limit) {
  const contentType = request.headers['content-type'] || '';
  if (!contentType.startsWith('multipart/form-data;')) fail(415, 'Файл хавсаргана уу.');
  const body = await readBody(request, limit + 65536);
  try { return await new Response(body, {headers:{'Content-Type':contentType}}).formData(); }
  catch { fail(400, 'Хавсаргасан файлыг уншиж чадсангүй.'); }
}

async function saveAdviceMedia(request, response, id) {
  const tip = advice.get(id);
  if (!tip) fail(404, 'Зөвлөгөө олдсонгүй.');
  const limit = maxImageBytes;
  const form = await readForm(request, attachmentBytes);
  const file = form.get('image');
  const hasFile = file instanceof File && file.size > 0;
  const imageUrl = optionalLink(form.get('imageUrl'));
  const videoUrl = optionalLink(form.get('videoUrl'));
  const remove = form.get('removeImage') === 'on';
  if (Number(hasFile) + Number(Boolean(imageUrl)) + Number(remove) > 1) {
    fail(400, 'Нэг зураг сонгох, холбоос оруулах эсвэл зургийг хасах үйлдлээс нэгийг хийнэ үү.');
  }
  linkedVideo(videoUrl);
  const video = await readAttachment(form, 'video');
  if (video && videoUrl) fail(400, 'Видео файл эсвэл видеоны холбоосын аль нэгийг оруулна уу.');
  let image = null;
  let mime = null;
  if (hasFile) {
    if (file.size > limit) fail(413, 'Зураг 50 МБ-аас хэтэрсэн байна.');
    image = Buffer.from(await file.arrayBuffer());
    mime = detectMime(image);
    if (!mime.startsWith('image/') || (file.type && file.type !== mime)) {
      fail(415, 'JPEG, PNG эсвэл WebP зураг сонгоно уу.');
    }
  }
  const replaceImage = Number(hasFile || Boolean(imageUrl) || remove);
  withTransaction(() => {
    database.prepare(`
    INSERT INTO advice_media (id,image_url,image_mime,image,video_url) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      image_url = CASE WHEN ? THEN excluded.image_url ELSE advice_media.image_url END,
      image_mime = CASE WHEN ? THEN excluded.image_mime ELSE advice_media.image_mime END,
      image = CASE WHEN ? THEN excluded.image ELSE advice_media.image END,
      video_url = excluded.video_url
    `).run(id, imageUrl, mime, image, form.get('removeVideo') === 'on' ? '' : videoUrl, replaceImage, replaceImage, replaceImage);
    saveAttachment('advice', id, 'video', video, Boolean(videoUrl) || form.get('removeVideo') === 'on');
  });
  json(response, 200, {id,title:tip.title,...getAdviceMedia(id)});
}

async function saveProduct(request, response, existingId) {
  const limit = maxImageBytes;
  const maxFiles = 8;
  const form = await readForm(request, limit * maxFiles + adminTextBytes);
  const name = requireText(form.get('name'), 100, 'Дурангийн нэр');
  const description = requireText(form.get('description'), Infinity, 'Тайлбар');
  const videoId = form.has('youtube') ? youtubeId(form.get('youtube')) : undefined;
  const rawStock = form.get('stock');
  if (rawStock != null && rawStock !== '' && (typeof rawStock !== 'string' || !/^\d{1,9}$/.test(rawStock))) {
    fail(400, 'Нөөцийг 0 эсвэл эерэг бүхэл тоогоор оруулна уу.');
  }
  const rawPrice = form.get('price');
  const price = Number(rawPrice);
  if (typeof rawPrice !== 'string' || !/^\d{1,9}$/.test(rawPrice) || price < 1) {
    fail(400, 'Үнийг бүхэл төгрөгөөр оруулна уу.');
  }

  const legacyImage = form.get('image');
  const files = [...form.getAll('images'), legacyImage].filter((file) => file instanceof File && file.size);
  if (files.length > maxFiles) fail(400, 'Нэг удаад 8 хүртэл зураг оруулна уу.');
  const uploads = [];
  for (const image of files) {
    if (image.size > limit) fail(413, 'Дурангийн зураг 50 МБ-аас хэтэрсэн байна.');
    const bytes = Buffer.from(await image.arrayBuffer());
    const mime = detectMime(bytes);
    if (!mime.startsWith('image/') || image.type !== mime) fail(415, 'JPEG, PNG эсвэл WebP зураг сонгоно уу.');
    uploads.push({id:randomUUID(), mime, bytes});
  }

  const id = existingId || randomUUID();
  if (!existingId && !uploads.length) fail(400, 'Дурангийн зураг сонгоно уу.');
  const selection = optionalText(form.get('cover'), 50, 'Нүүр зураг');
  database.exec('BEGIN IMMEDIATE');
  try {
    let cover = uploads[0]?.id || null;
    let selectedVideo = videoId ?? null;
    if (existingId) {
      const current = database.prepare('SELECT cover_id, youtube_id FROM products WHERE id = ?').get(id);
      if (!current) fail(404, 'Дуран олдсонгүй.');
      if (!legacyImage?.size) cover = current.cover_id || cover;
      if (videoId === undefined) selectedVideo = current.youtube_id;
    }
    if (selection) {
      const pending = /^new:(\d)$/.exec(selection);
      cover = pending ? uploads[Number(pending[1])]?.id :
        database.prepare('SELECT id FROM product_photos WHERE id = ? AND product_id = ?').get(selection, id)?.id;
      if (!cover) fail(400, 'Энэ дурангийн зургуудаас нүүр зураг сонгоно уу.');
    }

    if (existingId) {
      database.prepare('UPDATE products SET name = ?, description = ?, price = ?, cover_id = ?, youtube_id = ? WHERE id = ?')
        .run(name, description, price, cover, selectedVideo, id);
    } else {
      database.prepare('INSERT INTO products (id,name,description,price,cover_id,youtube_id) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, name, description, price, cover, selectedVideo);
    }
    if (rawStock != null) {
      database.prepare('UPDATE products SET stock = ? WHERE id = ?').run(rawStock === '' ? null : Number(rawStock), id);
    }
    const insert = database.prepare('INSERT INTO product_photos (id, product_id, mime, contents) VALUES (?, ?, ?, ?)');
    for (const photo of uploads) insert.run(photo.id, id, photo.mime, photo.bytes);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  json(response, existingId ? 200 : 201, getProduct(id, true));
}

async function uploadFreePhoto(request, response) {
  const form = await readForm(request, maxImageBytes + adminTextBytes);
  const title = requireText(form.get('title'), 80, 'Зургийн нэр');
  const author = requireText(form.get('author'), 60, 'Зохиогчийн нэр');
  const image = await readAttachment(form, 'image');
  if (!image) fail(400, 'Зураг сонгоно уу.');
  const preview = await makeGalleryPreview(image.bytes);
  const id = randomUUID();
  database.prepare(`
    INSERT INTO media (id,title,author,type,mime,contents,preview,free_photo)
    VALUES (?, ?, ?, 'image', ?, ?, ?, 1)
  `).run(id, title, author, image.mime, image.bytes, preview);
  json(response, 201, mediaEntry({id,title,author,type:'image'}));
}

async function uploadMedia(request, response) {
  const limit = maxMediaBytes;
  const form = await readForm(request, galleryFormBytes);
  const title = requireText(form.get('title'), 80, 'Бүтээлийн нэр');
  const author = requireText(form.get('author'), 60, 'Зохиогчийн нэр');
  const youtube = optionalLink(form.get('youtube'));
  const youtube_id = youtubeId(youtube);
  const file = form.get('file');
  const hasFile = file instanceof File && file.size > 0;
  let image = await readAttachment(form, 'image');
  let video = await readAttachment(form, 'video');
  if (hasFile) {
    if (image || video) fail(400, 'Зураг, видеог тус тусын талбарт сонгоно уу.');
    if (file.size > limit) fail(413, 'Файл 50 МБ-аас хэтэрсэн байна.');
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = detectMime(bytes);
    if (!mime || (file.type && file.type !== mime && file.type !== 'application/octet-stream')) fail(415, 'Дэмжигдсэн зураг эсвэл видео сонгоно уу.');
    if (mime.startsWith('image/')) image = {bytes,mime};
    else video = {bytes,mime};
  }
  if (video && youtube_id) fail(400, 'Видео файл эсвэл YouTube холбоосын аль нэгийг оруулна уу.');
  if (!image && !video && !youtube_id) fail(400, 'Зураг эсвэл видео оруулна уу.');
  const audio = await readAudio(form);
  const id = randomUUID();
  const type = image ? 'image' : 'video';
  const primary = image || video;
  const primaryYoutube = image ? null : youtube_id;
  const detail = mediaDetails(Object.fromEntries(form));
  const preview = image ? await makeGalleryPreview(image.bytes) : null;
  withTransaction(() => {
    database.prepare(`
    INSERT INTO media (id,title,author,type,mime,contents,youtube_id,description,donation_bank,donation_holder,donation_account,
      telescope,camera,mount,filters,exposure,location,captured_date,bortle,preview)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, author, type, primary?.mime || '', primary?.bytes || Buffer.alloc(0), primaryYoutube,
      detail.description, detail.bank, detail.holder, detail.account,
      detail.telescope, detail.camera, detail.mount, detail.filters, detail.exposure, detail.location, detail.capturedDate, detail.bortle, preview);
    if (image) saveAttachment('gallery', id, 'video', video || (youtube ? {url:youtube} : null));
    saveAttachment('gallery', id, 'audio', audio);
  });
  const entry = {...mediaEntry({id,title,author,type,youtube_id:primaryYoutube}), ...attachmentInfo('gallery', id)};
  json(response, 201, {...entry,...detail});
}

async function placeOrder(request, response) {
  const body = await readBody(request, 16384);
  let order;
  try { order = JSON.parse(body); }
  catch { fail(400, 'Захиалгын мэдээллийг шалгана уу.'); }
  const name = requireText(order?.name, 80, 'Нэр');
  const phone = requireText(order?.phone, 24, 'Утас');
  if (!/^\+?[\d ()-]+$/.test(phone) || phone.replace(/\D/g, '').length < 8) fail(400, 'Утасны дугаараа шалгана уу.');
  if (!order.items || typeof order.items !== 'object' || Array.isArray(order.items)) fail(400, 'Захиалгын мэдээллийг шалгана уу.');
  const lookupProduct = database.prepare('SELECT name, price, stock FROM products WHERE id = ? AND hidden = 0');
  const items = Object.entries(order.items).map(([id, qty]) => {
    const item = lookupProduct.get(id);
    if (!item || !Number.isInteger(qty) || qty < 1 || qty > 10) fail(400, 'Захиалах дуран эсвэл тоо ширхэгийг шалгана уу.');
    if (item.stock != null && qty > item.stock) {
      fail(409, item.stock === 0 ? 'Зарагдаж дууссан.' : 'Бэлэн үлдэгдэл ' + item.stock + ' ширхэг байна.');
    }
    return {id, qty, name:item.name, price:item.price};
  });
  if (!items.length) fail(400, 'Захиалах дурангаа сонгоно уу.');
  const total = items.reduce((sum, item) => sum + item.qty * item.price, 0);
  if (order.quotedTotal !== undefined && order.quotedTotal !== total) {
    fail(409, 'Дурангийн үнэ өөрчлөгдсөн байна. Хуудсаа шинэчлээд захиалгын дүнг дахин шалгана уу.');
  }
  const id = randomUUID();
  database.prepare('INSERT INTO orders (id,created,name,phone,items,total) VALUES (?, ?, ?, ?, ?, ?)').run(id, new Date().toISOString(), name, phone, JSON.stringify(items), total);
  json(response, 201, {id,total});
}

