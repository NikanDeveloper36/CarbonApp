-- Carbon — D1 schema + seed data
-- Apply with:  wrangler d1 execute carbon-db --remote --file=./schema.sql
--          or: npm run db:init:remote   (local: npm run db:init:local)
--
-- Seeding happens ONLY here, never in the Worker, so deleted seed rows stay
-- deleted during normal operation. Note: seeds use INSERT OR IGNORE, so
-- re-running this file after deleting a seed article/comment/group would
-- resurrect it. Re-running is otherwise idempotent/safe.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',
  salt TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user',
  banned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  last_seen_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'news',
  cover_url TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT '',
  author_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0,
  read_minutes INTEGER NOT NULL DEFAULT 1,
  views INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  author_id TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS likes (
  article_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (article_id, user_id)
);

CREATE TABLE IF NOT EXISTS voice_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'gaming',
  created_by TEXT NOT NULL DEFAULT '',
  creator_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0,
  max_members INTEGER NOT NULL DEFAULT 12,
  is_locked INTEGER NOT NULL DEFAULT 0,
  preset TEXT NOT NULL DEFAULT 'studio'
);

CREATE TABLE IF NOT EXISTS voice_participants (
  group_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user',
  muted INTEGER NOT NULL DEFAULT 0,
  admin_muted INTEGER NOT NULL DEFAULT 0,
  deafened INTEGER NOT NULL DEFAULT 0,
  speaking INTEGER NOT NULL DEFAULT 0,
  joined_at INTEGER NOT NULL DEFAULT 0,
  last_seen_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS voice_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id TEXT NOT NULL,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS login_logs (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_articles_category_created ON articles(category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_created ON articles(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_views ON articles(views DESC);
CREATE INDEX IF NOT EXISTS idx_articles_author ON articles(author_id);
CREATE INDEX IF NOT EXISTS idx_comments_article_created ON comments(article_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_likes_user ON likes(user_id);
CREATE INDEX IF NOT EXISTS idx_voice_participants_user ON voice_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_voice_participants_seen ON voice_participants(last_seen_at);
CREATE INDEX IF NOT EXISTS idx_voice_signals_lookup ON voice_signals(group_id, to_user_id, id);
CREATE INDEX IF NOT EXISTS idx_voice_signals_created ON voice_signals(created_at);
CREATE INDEX IF NOT EXISTS idx_login_logs_created ON login_logs(created_at DESC);

-- ---------------------------------------------------------------------------
-- Seed data (5 articles, 2 comments, 3 voice groups)
-- ---------------------------------------------------------------------------

INSERT OR IGNORE INTO articles (id, title, summary, body, category, cover_url, author_name, author_id, created_at, read_minutes, views, featured) VALUES ('art-gaming-arena', 'انقلاب فریم‌ریت و رندرینگ عصبی در تورنمنت‌های بزرگ گیمینگ ۲۰۲۶', 'چگونه مانیتورهای ۵۰۰ هرتزی و موتورهای بازی‌سازی نسل جدید تاخیر ورودی را به زیر ۴ میلی‌ثانیه رسانده‌اند و تعادل رقابت‌های حرفه‌ای را تغییر داده‌اند.', 'در صحنه رقابت‌های حرفه‌ای گیمینگ امسال، بحث دیگر تنها بر سر استراتژی تیمی یا واکنش فردی بازیکنان نیست؛ زیرساخت سخت‌افزاری و موتورهای رندرینگ کم‌تاخیر نقش تعیین‌کننده‌ای در نتیجه مسابقات ایفا می‌کنند. بررسی داده‌های آخرین تورنمنت بین‌المللی نشان می‌دهد تیم‌هایی که از نرخ نوسازی بالاتر و پایپ‌لاین رندر مستقیم استفاده می‌کنند، در دوئل‌های میلی‌ثانیه‌ای برتری محسوسی دارند.

مهندسان موتورهای گرافیکی با حذف صف‌های بافر اضافه و بهینه‌سازی شیدرهای سایه، توانسته‌اند پایداری فریم‌تایم را حتی در شلوغ‌ترین صحنه‌های نبرد حفظ کنند. این جهش فنی باعث شده بازی‌های رقابتی نه تنها روان‌تر دیده شوند، بلکه حس کنترل مستقیم و آنی به بازیکن منتقل شود.

در سوی دیگر، استودیوهای مستقل نیز با بهره‌گیری از ابزارهای بهینه‌سازی جدید موفق شده‌اند بازی‌هایی بسازند که روی سیستم‌های میان‌رده نیز با کیفیت بالا و بدون افت فریم اجرا شوند.', 'gaming', '/images/hero-gaming-arena.jpg', 'سپهر مرادی', 'seed-author-1', 1796713300000, 4, 4280, 1);

INSERT OR IGNORE INTO articles (id, title, summary, body, category, cover_url, author_name, author_id, created_at, read_minutes, views, featured) VALUES ('art-football-night', 'تحلیل تاکتیکی فوتبال مدرن: چرا پرس از میانه زمین جای تیکی‌تاکا را گرفت؟', 'نگاهی دقیق به تغییر ساختار تیم‌های بزرگ اروپایی در شب‌های بارانی لیگ قهرمانان و نقش هافبک‌های باکس‌توباکس در انتقال سریع توپ.', 'فوتبال باشگاهی اروپا در فصل جاری شاهد یکی از سریع‌ترین دگرگونی‌های تاکتیکی دهه اخیر بوده است. مربیان دیگر به مالکیت افقی و بی‌خطر در زمین خودی بسنده نمی‌کنند؛ بلکه با ایجاد تله‌های پرس در یک‌سوم میانی، حریف را مجبور به پاس‌های اشتباه می‌کنند.

آمار مسافت دویده شده در نیمه دوم مسابقات نشان می‌دهد تیم‌هایی که چرخش هوشمندانه در خط هافبک دارند، در ۲۰ دقیقه پایانی بازی بیش از دو برابر موقعیت گل ایجاد می‌کنند. نقش مدافعان کناری معکوس نیز از حالت صرفاً تهاجمی به بازی‌سازی در مرکز تغییر یافته است.

در زمین‌های بارانی و سرعت بالای چمن مدرن، دقت پاس اول پس از توپ‌گیری ارزش طلایی دارد و تفاوت میان یک تیم مدعی و یک تیم حذف‌شده را رقم می‌زند.', 'football', '/images/football-stadium-night.jpg', 'کیانوش پرتوی', 'seed-author-2', 1796705200000, 5, 6150, 0);

INSERT OR IGNORE INTO articles (id, title, summary, body, category, cover_url, author_name, author_id, created_at, read_minutes, views, featured) VALUES ('art-tech-carbon', 'بررسی تخصصی تجهیزات کربنی و سوئیچ‌های مگنتیک برای گیمرها و نویسندگان', 'آیا کیبوردهای بدنه کربن و موس‌های زیر ۴۵ گرم ارزش ارتقا دارند؟ آزمون عملی دقت، دوام و ارگونومی در استفاده طولانی‌مدت.', 'استفاده از فیبر کربن و آلیاژ منیزیم در تجهیزات جانبی کامپیوتر دیگر محدود به مدل‌های نمایشگاهی نیست. در آزمایش دو هفته‌ای کربن روی کیبوردهای مجهز به سوئیچ‌های مگنتیک هال‌افکت، قابلیت تنظیم نقطه فعال‌سازی کلید از ۰.۱ تا ۴ میلی‌متر تجربه کاملاً تازه‌ای در بازی‌های شوتر و تایپ سریع ایجاد کرد.

کاهش وزن بدنه موس به زیر ۴۵ گرم بدون ایجاد حفره‌های توری شکل، علاوه بر جلوگیری از خستگی مچ در جلسات طولانی، ظاهر یکدست و مقاوم در برابر گردوغبار را حفظ می‌کند. کیفیت کابل‌های پاراکورد منعطف و نرخ نمونه‌برداری ۸۰۰۰ هرتزی نیز دقت نشانه‌گیری را به اوج رسانده است.', 'tech', '/images/tech-news-hardware.jpg', 'آوا فرهادی', 'seed-author-3', 1796690800000, 3, 2890, 0);

INSERT OR IGNORE INTO articles (id, title, summary, body, category, cover_url, author_name, author_id, created_at, read_minutes, views, featured) VALUES ('art-voice-engineering', 'معماری صدای بی‌نقص: پشت صحنه کدک Opus و حذف نویز عصبی در ویس چت', 'چگونه پردازش سیگنال ۴۸ کیلوهرتز، فیلترهای فرکانس بم و کمپرسور هوشمند صدای تیمی را حتی روی اینترنت ناپایدار شفاف نگه می‌دارند.', 'برای هر گیمر یا پادکستر، قطع و وصلی صدا و نویز پس‌زمینه آزاردهنده‌ترین مانع ارتباطی است. کدک مدرن Opus با نرخ نمونه‌برداری ۴۸ کیلوهرتز و قابلیت اصلاح خطای درون‌باند (FEC) طراحی شده تا حتی در صورت از دست رفتن بسته‌های شبکه، پیوستگی کلام حفظ شود.

در استودیو ویس کربن، زنجیره پردازش پیش از ارسال شامل فیلتر بالاگذر ۸۰ هرتز برای حذف لرزش میز، سرکوب نویز محیط و کمپرسور داینامیک برای یکنواخت‌سازی بلندی صدا است تا صدای فریاد یا نجوا هر دو با وضوح استاندارد شنیده شوند.', 'news', '/images/esports-voice-studio.jpg', 'رادین شریفی', 'seed-author-4', 1796674000000, 4, 3410, 0);

INSERT OR IGNORE INTO articles (id, title, summary, body, category, cover_url, author_name, author_id, created_at, read_minutes, views, featured) VALUES ('art-pitch-analysis', 'آمار پیشرفته xG در لیگ‌های معتبر: کدام مهاجمان فراتر از انتظار گل می‌زنند؟', 'مقایسه داده‌های امید گل و نرخ تبدیل شوت در ده هفته اخیر؛ نگاهی به پدیده‌های جوان خط حمله در فوتبال جهان.', 'شاخص امید گل یا xG تنها زمانی ارزشمند است که در کنار کیفیت ضربه نهایی و موقعیت مدافعان تحلیل شود. داده‌های فصل جدید نشان می‌دهد مهاجمانی که توانایی ضربه زدن با هر دو پا در زاویه بسته را دارند، تا ۳۵ درصد بیشتر از میانگین جدول به گل دست می‌یابند.

این گزارش نشان می‌دهد چگونه تیم‌های استعدادیابی مدرن با ترکیب ویدیوی تاکتیکی و داده‌های دقیق موقعیت‌یابی، ستاره‌های آینده فوتبال را پیش از اوج‌گیری قیمتشان شناسایی می‌کنند.', 'football', '/images/sports-tactics-pitch.jpg', 'کیانوش پرتوی', 'seed-author-2', 1796644000000, 3, 1940, 0);

INSERT OR IGNORE INTO comments (id, article_id, author_name, author_id, text, created_at) VALUES ('cmt-1', 'art-gaming-arena', 'ماهان کریمی', '', 'تست مانیتورهای ۵۰۰ هرتزی واقعاً تفاوت را در بازی‌های رقابتی نشان می‌دهد، مخصوصاً وقتی سیستم ثبات فریم داشته باشد.', 1796714500000);

INSERT OR IGNORE INTO comments (id, article_id, author_name, author_id, text, created_at) VALUES ('cmt-2', 'art-football-night', 'سهراب نادری', '', 'تحلیل فوق‌العاده‌ای از تغییر نقش مدافعان کناری بود. در لیگ قهرمانان امسال این موضوع کاملاً مشهود است.', 1796710600000);

INSERT OR IGNORE INTO voice_groups (id, name, topic, category, created_by, creator_id, created_at, max_members, is_locked, preset) VALUES ('vg-gaming-squad', 'اسکواد شبانه گیمینگ', 'هماهنگی رنک، تحلیل پچ جدید و گپ گیمرها', 'gaming', 'کربن استودیو', '', 1796708800000, 12, 0, 'esports');

INSERT OR IGNORE INTO voice_groups (id, name, topic, category, created_by, creator_id, created_at, max_members, is_locked, preset) VALUES ('vg-football-live', 'اتاق تحلیل فوتبال و دربی', 'بررسی ترکیب‌ها، تاکتیک و پیش‌بینی مسابقات هفته', 'football', 'کیانوش پرتوی', '', 1796701600000, 16, 0, 'studio');

INSERT OR IGNORE INTO voice_groups (id, name, topic, category, created_by, creator_id, created_at, max_members, is_locked, preset) VALUES ('vg-newsroom', 'میز خبر و تکنولوژی', 'گفت‌وگو درباره اخبار فوری سخت‌افزار و دنیای دیجیتال', 'news', 'آوا فرهادی', '', 1796694400000, 10, 0, 'low-latency');
