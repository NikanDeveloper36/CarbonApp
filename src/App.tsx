import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  Ban,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Crown,
  Eye,
  Gamepad2,
  Globe,
  Headphones,
  Heart,
  ImagePlus,
  Loader2,
  Lock,
  LockOpen,
  LogIn,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  Moon,
  Newspaper,
  PenLine,
  Plus,
  Radio,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Trophy,
  Upload,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  api,
  getApiBase,
  getToken,
  setApiBase,
  setToken,
  DEFAULT_API_BASE,
  type AdminOverview,
  type Article,
  type ArticleComment,
  type Category,
  type User,
  type VoiceGroup,
  type VoiceParticipant,
  type VoicePreset,
} from './api';

/* ---------------------------------- i18n ---------------------------------- */

type Lang = 'fa' | 'en' | 'ar' | 'tr';
type View = 'feed' | 'voice' | 'publish' | 'admin';

const STRINGS: Record<Lang, Record<string, string>> = {
  fa: {
    articles: 'مقالات', voice: 'استودیوی ویس', publish: 'انتشار مقاله', admin: 'پنل مدیریت',
    login: 'ورود با ایمیل', logout: 'خروج', search: 'جستجو در مقالات…',
    all: 'همه مطالب', gaming: 'گیمینگ', football: 'فوتبال', news: 'اخبار', tech: 'فناوری', general: 'عمومی',
    newest: 'جدیدترین', mostViewed: 'پربازدیدترین', readMain: 'مطالعه خبر اصلی',
    joinVoice: 'ورود به ویس چت', upload: 'آپلود مقاله', featured: 'خبر ویژه',
    minutes: 'دقیقه مطالعه', views: 'بازدید', comments: 'دیدگاه', live: 'زنده',
    eyebrow: 'رسانه مستقل گیمینگ، فوتبال و فناوری',
    heroTitle: 'تحلیل‌های تیز، خبرهای داغ و اتاق‌های ویس زنده و شفاف.',
  },
  en: {
    articles: 'Articles', voice: 'Voice Studio', publish: 'Publish', admin: 'Admin Panel',
    login: 'Sign in with email', logout: 'Log out', search: 'Search articles…',
    all: 'All', gaming: 'Gaming', football: 'Football', news: 'News', tech: 'Tech', general: 'General',
    newest: 'Newest', mostViewed: 'Most viewed', readMain: 'Read top story',
    joinVoice: 'Join voice chat', upload: 'Upload article', featured: 'Featured',
    minutes: 'min read', views: 'views', comments: 'comments', live: 'LIVE',
    eyebrow: 'Independent gaming, football & tech media',
    heroTitle: 'Sharp analysis, hot news and crystal-clear live voice rooms.',
  },
  ar: {
    articles: 'المقالات', voice: 'استوديو الصوت', publish: 'نشر مقال', admin: 'لوحة الإدارة',
    login: 'تسجيل الدخول بالبريد', logout: 'تسجيل الخروج', search: 'ابحث في المقالات…',
    all: 'الكل', gaming: 'الألعاب', football: 'كرة القدم', news: 'الأخبار', tech: 'التقنية', general: 'عام',
    newest: 'الأحدث', mostViewed: 'الأكثر مشاهدة', readMain: 'قراءة الخبر الرئيسي',
    joinVoice: 'دخول المحادثة الصوتية', upload: 'رفع مقال', featured: 'خبر مميز',
    minutes: 'دقائق قراءة', views: 'مشاهدة', comments: 'تعليقات', live: 'مباشر',
    eyebrow: 'إعلام مستقل للألعاب وكرة القدم والتقنية',
    heroTitle: 'تحليلات حادة وأخبار ساخنة وغرف صوتية مباشرة وواضحة.',
  },
  tr: {
    articles: 'Makaleler', voice: 'Ses Stüdyosu', publish: 'Makale Yayınla', admin: 'Yönetim Paneli',
    login: 'E-posta ile giriş', logout: 'Çıkış yap', search: 'Makalelerde ara…',
    all: 'Tümü', gaming: 'Oyun', football: 'Futbol', news: 'Haberler', tech: 'Teknoloji', general: 'Genel',
    newest: 'En yeni', mostViewed: 'En çok okunan', readMain: 'Ana haberi oku',
    joinVoice: 'Sesli sohbete katıl', upload: 'Makale yükle', featured: 'Öne çıkan',
    minutes: 'dk okuma', views: 'görüntülenme', comments: 'yorum', live: 'CANLI',
    eyebrow: 'Bağımsız oyun, futbol ve teknoloji medyası',
    heroTitle: 'Keskin analizler, sıcak haberler ve kristal netliğinde canlı ses odaları.',
  },
};

const CATEGORIES: { id: Category | 'all'; icon: ReactNode }[] = [
  { id: 'all', icon: <Sparkles size={15} /> },
  { id: 'gaming', icon: <Gamepad2 size={15} /> },
  { id: 'football', icon: <Trophy size={15} /> },
  { id: 'news', icon: <Newspaper size={15} /> },
  { id: 'tech', icon: <Radio size={15} /> },
  { id: 'general', icon: <BookOpen size={15} /> },
];

const PRESET_COVERS = [
  { label: 'آرنای گیمینگ', url: `${import.meta.env.BASE_URL}images/hero-gaming-arena.jpg` },
  { label: 'استادیوم شبانه', url: `${import.meta.env.BASE_URL}images/football-stadium-night.jpg` },
  { label: 'سخت‌افزار و فناوری', url: `${import.meta.env.BASE_URL}images/tech-news-hardware.jpg` },
  { label: 'استودیوی ویس', url: `${import.meta.env.BASE_URL}images/esports-voice-studio.jpg` },
  { label: 'تاکتیک و زمین بازی', url: `${import.meta.env.BASE_URL}images/sports-tactics-pitch.jpg` },
];

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'خطای نامشخصی رخ داد.');
const faNum = (n: number) => n.toLocaleString('fa-IR');
const faDate = (ts: number) =>
  new Date(ts).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
const faDateTime = (ts: number) =>
  new Date(ts).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });

/* ---------------------------------- logo ---------------------------------- */

function CarbonLogo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0 drop-shadow-[0_0_14px_rgba(255,77,0,0.45)]">
      <rect width="64" height="64" rx="14" fill="#0a0a0b" />
      <rect width="64" height="64" rx="14" fill="none" stroke="rgba(255,77,0,0.35)" strokeWidth="1.5" />
      <path d="M46 14 L22 14 L12 32 L22 50 L46 50 L38 40 L26 40 L20 32 L26 24 L38 24 Z" fill="#FF4D00" />
      <path d="M46 14 L52 32 L46 50 L38 40 L42 32 L38 24 Z" fill="#FF8A3D" />
    </svg>
  );
}

/* ------------------------------- UI helpers ------------------------------- */

function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-14 text-sm text-zinc-500 dark:text-zinc-400">
      <Loader2 size={20} className="animate-spin text-[#FF4D00]" />
      {label ?? 'در حال بارگذاری…'}
    </div>
  );
}

function EmptyState({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="fade-up flex flex-col items-center gap-3 rounded-3xl border border-dashed border-zinc-300 px-6 py-14 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
      <span className="text-[#FF4D00]">{icon}</span>
      {text}
    </div>
  );
}


/* --------------------------- animation helpers ---------------------------- */

function Reveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const fromRef = useRef(0);
  useEffect(() => {
    const from = fromRef.current;
    if (from === value) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 950);
      const eased = 1 - Math.pow(1 - k, 3);
      const current = Math.round(from + (value - from) * eased);
      setShown(current);
      fromRef.current = current;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="tabular-nums">{faNum(shown)}</span>;
}

/** Rising orange embers for hero panels (deterministic, CSS-animated). */
function Embers({ count = 16 }: { count?: number }) {
  const embers = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const seed = (i * 2654435761) % 1000;
        return {
          left: (seed % 97) + 1,
          size: 3 + (seed % 5),
          duration: 7 + (seed % 8),
          delay: -((seed % 90) / 10),
          drift: ((seed % 70) - 35) * 1.6,
          opacity: 0.45 + (seed % 50) / 100,
        };
      }),
    [count],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {embers.map((e, i) => (
        <span
          key={i}
          className="ember"
          style={
            {
              left: `${e.left}%`,
              width: e.size,
              height: e.size,
              animationDuration: `${e.duration}s`,
              animationDelay: `${e.delay}s`,
              '--ember-drift': `${e.drift}px`,
              '--ember-opacity': e.opacity,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Discord-style equalizer bars; animates while speaking. */
function EqBars({ active }: { active: boolean }) {
  return (
    <span className={`eq ${active ? '' : 'eq-idle'}`} aria-hidden="true">
      <span /><span /><span /><span /><span />
    </span>
  );
}

function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" aria-hidden="true">
      <div className="skeleton aspect-[16/9]" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-3 w-1/3 rounded-full" />
        <div className="skeleton h-4 w-full rounded-full" />
        <div className="skeleton h-4 w-2/3 rounded-full" />
        <div className="skeleton h-3 w-1/2 rounded-full" />
      </div>
    </div>
  );
}

const inputCls =
  'w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50';
const labelCls = 'mb-1.5 block text-xs font-bold text-zinc-600 dark:text-zinc-300';
const primaryBtn =
  'btn-glow inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-4 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#FF4D00]/25 hover:bg-[#e64500] disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'chip-lift inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-bold text-zinc-700 hover:border-[#FF4D00] hover:text-[#FF4D00] disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200';

type Toast = { id: number; kind: 'error' | 'success'; text: string };

/* -------------------------------- auth modal ------------------------------ */

type AuthTab = 'login' | 'register' | 'admin';

function AuthModal({
  onClose,
  onAuthed,
}: {
  onClose: () => void;
  onAuthed: (user: User) => void;
}) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError('');
    if (tab === 'register' && name.trim().length < 2) return setError('نام نمایشی باید دست‌کم ۲ نویسه باشد.');
    if (tab !== 'admin' && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('یک ایمیل معتبر وارد کنید.');
    if (tab === 'admin' && !username.trim()) return setError('نام کاربری ادمین را وارد کنید.');
    if (password.length < 6) return setError('رمز عبور باید دست‌کم ۶ نویسه باشد.');
    setBusy(true);
    try {
      const res =
        tab === 'register'
          ? await api.register(name.trim(), email.trim(), password)
          : tab === 'admin'
            ? await api.adminLogin(username.trim(), password)
            : await api.login(email.trim(), password);
      setToken(res.token);
      onAuthed(res.user);
      onClose();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: AuthTab; label: string }[] = [
    { id: 'login', label: 'ورود کاربر' },
    { id: 'register', label: 'ثبت‌نام' },
    { id: 'admin', label: 'ورود ادمین' },
  ];

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="modal-panel w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="logo-float inline-block"><CarbonLogo size={40} /></span>
            <div>
              <h2 className="text-lg font-black">به کربن خوش آمدید</h2>
              <p className="text-xs text-zinc-500">حساب شما روی همه دستگاه‌ها کار می‌کند.</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="بستن" className="rounded-full p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white">
            <X size={20} />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setError(''); }}
              className={`rounded-xl px-2 py-2 text-xs font-extrabold transition ${
                tab === t.id ? 'chip-pop bg-[#FF4D00] text-white shadow' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4">
          {tab === 'register' && (
            <div>
              <label className={labelCls}>نام نمایشی</label>
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً سپهر مرادی" autoComplete="name" />
            </div>
          )}
          {tab === 'admin' ? (
            <div>
              <label className={labelCls}>نام کاربری ادمین</label>
              <input className={inputCls} dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="carbon-admin" autoComplete="username" />
            </div>
          ) : (
            <div>
              <label className={labelCls}>ایمیل</label>
              <input className={inputCls} dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </div>
          )}
          <div>
            <label className={labelCls}>رمز عبور</label>
            <input
              className={inputCls}
              dir="ltr"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
            />
          </div>
          {error && (
            <p className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-xs font-bold leading-6 text-red-600 dark:text-red-400">{error}</p>
          )}
          <button type="submit" disabled={busy} className={`${primaryBtn} w-full`}>
            {busy ? <Loader2 size={17} className="animate-spin" /> : tab === 'admin' ? <ShieldCheck size={17} /> : <LogIn size={17} />}
            {tab === 'register' ? 'ساخت حساب کاربری' : tab === 'admin' ? 'ورود به پنل مدیریت' : 'ورود به کربن'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------- article card ----------------------------- */

function CategoryBadge({ category, t }: { category: Category; t: Record<string, string> }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FF4D00] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-md shadow-[#FF4D00]/30">
      {t[category] ?? category}
    </span>
  );
}

function ArticleCard({
  article,
  t,
  onOpen,
  index = 0,
}: {
  article: Article;
  t: Record<string, string>;
  onOpen: (a: Article) => void;
  index?: number;
}) {
  return (
    <Reveal delay={(index % 6) * 80} className="h-full">
    <article
      onClick={() => onOpen(article)}
      className="card-lift shine group flex h-full cursor-pointer flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm hover:border-[#FF4D00]/60 hover:shadow-2xl hover:shadow-[#FF4D00]/15 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-zinc-900">
        <img
          src={article.coverUrl || PRESET_COVERS[0].url}
          alt={article.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-110"
          onError={(e) => { (e.target as HTMLImageElement).src = PRESET_COVERS[0].url; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent transition-opacity duration-500 group-hover:opacity-80" />
        <div className="absolute bottom-3 start-3 flex items-center gap-2">
          <CategoryBadge category={article.category} t={t} />
          {article.featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-900">
              <Star size={11} fill="currentColor" /> {t.featured}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col space-y-2.5 p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
          <span>{faDate(article.createdAt)}</span>
          <span className="inline-flex items-center gap-1"><Clock size={12} /> {faNum(article.readMinutes)} {t.minutes}</span>
        </div>
        <h3 className="line-clamp-2 text-base font-black leading-7 transition group-hover:text-[#FF4D00]">{article.title}</h3>
        <p className="line-clamp-2 text-[13px] leading-6 text-zinc-500 dark:text-zinc-400">{article.summary}</p>
        <div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-3 text-[11px] font-bold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF4D00]/15 text-[11px] font-black text-[#FF4D00] transition duration-300 group-hover:rotate-[-8deg] group-hover:scale-125 group-hover:bg-[#FF4D00] group-hover:text-white">
              {article.authorName.slice(0, 1)}
            </span>
            {article.authorName}
          </span>
          <span className="flex items-center gap-3 tabular-nums">
            <span className="inline-flex items-center gap-1"><Eye size={13} /> {faNum(article.views)}</span>
            <span className="inline-flex items-center gap-1"><MessageCircle size={13} /> {faNum(article.commentCount)}</span>
            <span className={`inline-flex items-center gap-1 ${article.likedByMe ? 'text-[#FF4D00]' : ''}`}>
              <Heart size={13} className={article.likedByMe ? 'heart-pop' : 'transition duration-300 group-hover:scale-125'} fill={article.likedByMe ? 'currentColor' : 'none'} /> {faNum(article.likeCount)}
            </span>
          </span>
        </div>
      </div>
    </article>
    </Reveal>
  );
}

/* --------------------------------- feed view ------------------------------ */

function FeedView({
  t,
  user,
  onOpenArticle,
  onGoVoice,
  onGoPublish,
  onNeedLogin,
  toast,
  refreshSignal,
}: {
  t: Record<string, string>;
  user: User | null;
  onOpenArticle: (a: Article) => void;
  onGoVoice: () => void;
  onGoPublish: () => void;
  onNeedLogin: () => void;
  toast: (kind: 'error' | 'success', text: string) => void;
  refreshSignal: number;
}) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'new' | 'views'>('new');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listArticles({
        category: category === 'all' ? undefined : category,
        q: query.trim() || undefined,
        sort,
      });
      setArticles(res.articles);
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [category, query, sort, toast]);

  useEffect(() => {
    const id = setTimeout(load, query ? 350 : 0);
    return () => clearTimeout(id);
  }, [load, query, refreshSignal]);

  const featured = useMemo(
    () => articles.find((a) => a.featured) ?? articles[0],
    [articles],
  );
  const totalViews = useMemo(() => articles.reduce((sum, a) => sum + a.views, 0), [articles]);
  const totalComments = useMemo(() => articles.reduce((sum, a) => sum + a.commentCount, 0), [articles]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6">
      {/* hero */}
      <section className="relative mt-5 overflow-hidden rounded-[2rem] bg-zinc-950 text-white shadow-2xl">
        <img src={`${import.meta.env.BASE_URL}images/hero-gaming-arena.jpg`} alt="" className="hero-bg absolute inset-0 h-full w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-l from-black/85 via-black/55 to-[#FF4D00]/25" />
        <div className="aurora-a pointer-events-none absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-[#FF4D00]/35 blur-3xl" aria-hidden="true" />
        <div className="aurora-b pointer-events-none absolute -bottom-28 end-1/5 h-80 w-80 rounded-full bg-[#FF8A3D]/25 blur-3xl" aria-hidden="true" />
        <Embers count={18} />
        <div className="relative grid gap-8 p-7 sm:p-10 lg:grid-cols-[1.25fr_1fr] lg:p-14">
          <div className="stagger">
            <div className="mb-5 flex items-center gap-3">
              <span className="logo-float inline-block"><CarbonLogo size={52} /></span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-extrabold backdrop-blur">
                <span className="live-dot h-2 w-2 rounded-full bg-[#FF4D00]" />
                {t.eyebrow}
              </span>
            </div>
            <h1 className="gradient-text max-w-xl text-3xl font-black leading-[1.35] sm:text-4xl lg:text-[2.75rem]">{t.heroTitle}</h1>
            <p className="mt-4 max-w-lg text-sm leading-7 text-zinc-300">
              کربن جایی است برای تحلیل عمیق بازی‌ها، تاکتیک فوتبال و خبرهای فناوری؛ همراه با اتاق‌های ویس زنده‌ای که می‌توانید همین حالا در آن‌ها با بقیه حرف بزنید.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                className={primaryBtn}
                onClick={() => (featured ? onOpenArticle(featured) : toast('error', 'هنوز مقاله‌ای منتشر نشده است.'))}
              >
                <Newspaper size={17} /> {t.readMain}
              </button>
              <button
                className="chip-lift inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-extrabold text-white backdrop-blur hover:bg-white/20"
                onClick={onGoVoice}
              >
                <Headphones size={17} /> {t.joinVoice}
              </button>
              <button
                className="chip-lift inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-extrabold text-white hover:border-[#FF4D00] hover:text-[#FF8A3D]"
                onClick={() => (user ? onGoPublish() : onNeedLogin())}
              >
                <Upload size={17} /> {t.upload}
              </button>
            </div>
            {articles.length > 0 && (
              <div className="mt-7 flex flex-wrap gap-2.5">
                {[
                  { icon: <Newspaper size={15} />, value: articles.length, label: 'مقاله منتشرشده' },
                  { icon: <Eye size={15} />, value: totalViews, label: 'بازدید کل' },
                  { icon: <MessageCircle size={15} />, value: totalComments, label: 'دیدگاه' },
                ].map((stat) => (
                  <span
                    key={stat.label}
                    className="chip-lift inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-extrabold backdrop-blur"
                  >
                    <span className="text-[#FF8A3D]">{stat.icon}</span>
                    <AnimatedNumber value={stat.value} />
                    <span className="font-bold text-zinc-300">{stat.label}</span>
                  </span>
                ))}
                <span className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-extrabold backdrop-blur">
                  <EqBars active />
                  <span className="font-bold text-zinc-300">ویس زنده</span>
                </span>
              </div>
            )}
          </div>

          {featured && (
            <button
              onClick={() => onOpenArticle(featured)}
              className="card-lift shine fade-up group relative hidden overflow-hidden rounded-3xl border border-white/20 text-start shadow-2xl hover:border-[#FF4D00]/70 hover:shadow-[#FF4D00]/25 lg:block"
            >
              <img
                src={featured.coverUrl || PRESET_COVERS[0].url}
                alt={featured.title}
                className="h-full min-h-72 w-full object-cover transition duration-700 ease-out group-hover:scale-110"
                onError={(e) => { (e.target as HTMLImageElement).src = PRESET_COVERS[0].url; }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-900">
                  <Star size={11} fill="currentColor" /> {t.featured}
                </span>
                <h2 className="line-clamp-2 text-lg font-black leading-8">{featured.title}</h2>
                <p className="mt-1 flex items-center gap-3 text-[11px] font-bold text-zinc-300">
                  <span>{featured.authorName}</span>
                  <span className="inline-flex items-center gap-1"><Eye size={12} /> {faNum(featured.views)}</span>
                  <span className="inline-flex items-center gap-1"><Clock size={12} /> {faNum(featured.readMinutes)} {t.minutes}</span>
                </p>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* headline ticker */}
      {articles.length > 0 && (
        <div className="marquee-wrap marquee-fade fade-up mt-4 overflow-hidden rounded-full border border-zinc-200 bg-white/80 py-2.5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80" dir="ltr">
          <div className="marquee-track items-center">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
                {articles.map((a) => (
                  <button
                    key={`${copy}-${a.id}`}
                    onClick={() => onOpenArticle(a)}
                    className="mx-5 inline-flex shrink-0 items-center gap-2.5 text-[13px] font-extrabold text-zinc-600 transition hover:text-[#FF4D00] dark:text-zinc-300"
                    dir="rtl"
                  >
                    <span className="live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4D00]" />
                    {a.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* filters */}
      <section className="mt-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`chip-lift group inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-extrabold ${
                category === c.id
                  ? 'chip-pop bg-[#FF4D00] text-white shadow-lg shadow-[#FF4D00]/35'
                  : 'border border-zinc-300 bg-white text-zinc-600 hover:border-[#FF4D00] hover:text-[#FF4D00] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300'
              }`}
            >
              <span className="transition duration-300 group-hover:-rotate-12 group-hover:scale-125">{c.icon}</span>
              {t[c.id]}
            </button>
          ))}
          <div className="ms-auto flex items-center gap-2">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.search}
                className={`${inputCls} w-52 ps-9 sm:w-64`}
              />
            </div>
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'new' | 'views')}
                className={`${inputCls} appearance-none pe-9 font-bold`}
                aria-label="مرتب‌سازی"
              >
                <option value="new">{t.newest}</option>
                <option value="views">{t.mostViewed}</option>
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            </div>
          </div>
        </div>
      </section>

      {/* grid */}
      <section className="mt-6">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="در حال دریافت مقالات…">
            {Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : articles.length === 0 ? (
          <EmptyState
            icon={<Newspaper size={36} />}
            text={query || category !== 'all' ? 'مقاله‌ای با این جستجو پیدا نشد. فیلتر دیگری را امتحان کنید.' : 'هنوز مقاله‌ای منتشر نشده است؛ اولین نفر باشید و مقاله‌تان را منتشر کنید!'}
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a, i) => (
              <ArticleCard key={a.id} article={a} t={t} onOpen={onOpenArticle} index={i} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ----------------------------- article reader ----------------------------- */

function ArticleReader({
  articleId,
  t,
  user,
  onClose,
  onNeedLogin,
  onEdit,
  onChanged,
  toast,
}: {
  articleId: string;
  t: Record<string, string>;
  user: User | null;
  onClose: () => void;
  onNeedLogin: () => void;
  onEdit: (a: Article) => void;
  onChanged: () => void;
  toast: (kind: 'error' | 'success', text: string) => void;
}) {
  const [article, setArticle] = useState<Article | null>(null);
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [liking, setLiking] = useState(false);
  const viewedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await api.getArticle(articleId);
        if (!alive) return;
        setArticle(res.article);
        setComments(res.comments);
        if (!viewedRef.current) {
          viewedRef.current = true;
          api.viewArticle(articleId)
            .then(() => setArticle((a) => (a ? { ...a, views: a.views + 1 } : a)))
            .catch(() => undefined);
        }
      } catch (e) {
        toast('error', errMsg(e));
        onClose();
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const canManage = !!user && !!article && (user.role === 'admin' || user.id === article.authorId);

  const toggleLike = async () => {
    if (!user) return onNeedLogin();
    if (!article || liking) return;
    setLiking(true);
    try {
      const res = await api.likeArticle(article.id);
      setArticle({ ...article, likedByMe: res.liked, likeCount: res.likeCount });
      onChanged();
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setLiking(false);
    }
  };

  const submitComment = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!user) return onNeedLogin();
    if (!article || !commentText.trim()) return;
    setSending(true);
    try {
      const res = await api.addComment(article.id, commentText.trim());
      setComments((cs) => [...cs, res.comment]);
      setArticle({ ...article, commentCount: article.commentCount + 1 });
      setCommentText('');
      onChanged();
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setSending(false);
    }
  };

  const removeComment = async (c: ArticleComment) => {
    if (!window.confirm('این دیدگاه حذف شود؟')) return;
    try {
      await api.deleteComment(c.id);
      setComments((cs) => cs.filter((x) => x.id !== c.id));
      setArticle((a) => (a ? { ...a, commentCount: Math.max(0, a.commentCount - 1) } : a));
      onChanged();
      toast('success', 'دیدگاه حذف شد.');
    } catch (e) {
      toast('error', errMsg(e));
    }
  };

  const removeArticle = async () => {
    if (!article) return;
    if (!window.confirm(`مقاله «${article.title}» برای همیشه حذف شود؟`)) return;
    try {
      await api.deleteArticle(article.id);
      toast('success', 'مقاله حذف شد.');
      onChanged();
      onClose();
    } catch (e) {
      toast('error', errMsg(e));
    }
  };

  return (
    <div className="modal-backdrop fixed inset-0 z-50 overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-6" onClick={onClose}>
      <article
        className="modal-panel mx-auto my-4 w-full max-w-3xl overflow-hidden rounded-[1.75rem] bg-white shadow-2xl dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {loading || !article ? (
          <Spinner label="در حال بارگذاری مقاله…" />
        ) : (
          <>
            <div className="relative aspect-[16/8] bg-zinc-900">
              <img
                src={article.coverUrl || PRESET_COVERS[0].url}
                alt={article.title}
                className="hero-bg h-full w-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = PRESET_COVERS[0].url; }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <button
                onClick={onClose}
                aria-label="بستن مقاله"
                className="absolute end-4 top-4 rounded-full bg-black/55 p-2 text-white backdrop-blur transition duration-300 hover:rotate-90 hover:bg-[#FF4D00]"
              >
                <X size={19} />
              </button>
              <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
                <div className="mb-3 flex items-center gap-2">
                  <CategoryBadge category={article.category} t={t} />
                  {article.featured && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-900">
                      <Star size={11} fill="currentColor" /> {t.featured}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-black leading-[1.5] sm:text-3xl">{article.title}</h2>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-zinc-100 pb-5 text-xs font-bold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <span className="inline-flex items-center gap-2 text-zinc-800 dark:text-zinc-100">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF4D00]/15 text-sm font-black text-[#FF4D00]">
                    {article.authorName.slice(0, 1)}
                  </span>
                  {article.authorName}
                </span>
                <span>{faDate(article.createdAt)}</span>
                <span className="inline-flex items-center gap-1"><Clock size={13} /> {faNum(article.readMinutes)} {t.minutes}</span>
                <span className="inline-flex items-center gap-1"><Eye size={13} /> {faNum(article.views)} {t.views}</span>
                <span className="ms-auto flex items-center gap-2">
                  {canManage && (
                    <>
                      <button onClick={() => onEdit(article)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 font-extrabold transition hover:border-[#FF4D00] hover:text-[#FF4D00] dark:border-zinc-700">
                        <PenLine size={13} /> ویرایش
                      </button>
                      <button onClick={removeArticle} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 font-extrabold text-red-600 transition hover:bg-red-500 hover:text-white dark:border-red-900">
                        <Trash2 size={13} /> حذف
                      </button>
                    </>
                  )}
                  <button
                    onClick={toggleLike}
                    disabled={liking}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-extrabold transition active:scale-95 ${
                      article.likedByMe
                        ? 'bg-[#FF4D00] text-white shadow-lg shadow-[#FF4D00]/30'
                        : 'border border-zinc-300 hover:border-[#FF4D00] hover:text-[#FF4D00] dark:border-zinc-700'
                    }`}
                  >
                    <Heart size={14} key={String(article.likedByMe)} className={article.likedByMe ? 'heart-pop' : ''} fill={article.likedByMe ? 'currentColor' : 'none'} />
                    {faNum(article.likeCount)}
                  </button>
                </span>
              </div>

              {article.summary && (
                <p className="mt-6 rounded-2xl border-s-4 border-[#FF4D00] bg-[#FF4D00]/5 px-5 py-4 text-sm font-semibold leading-8 text-zinc-700 dark:text-zinc-200">
                  {article.summary}
                </p>
              )}
              <div className="mt-6 space-y-5 text-[15px] leading-9 text-zinc-700 dark:text-zinc-200">
                {article.body.split(/\n{2,}/).map((para, i) => (
                  <p key={i} className="whitespace-pre-line">{para}</p>
                ))}
              </div>

              {/* comments */}
              <section className="mt-10 border-t border-zinc-100 pt-7 dark:border-zinc-800">
                <h3 className="mb-5 flex items-center gap-2 text-base font-black">
                  <MessageCircle size={18} className="text-[#FF4D00]" />
                  دیدگاه‌ها ({faNum(comments.length)})
                </h3>
                {comments.length === 0 ? (
                  <p className="mb-5 rounded-2xl bg-zinc-50 px-5 py-6 text-center text-sm text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                    هنوز دیدگاهی ثبت نشده است؛ نظر شما می‌تواند اولین باشد.
                  </p>
                ) : (
                  <ul className="mb-6 space-y-3">
                    {comments.map((c, ci) => (
                      <li key={c.id} className="participant-in flex gap-3 rounded-2xl bg-zinc-50 p-4 transition hover:bg-[#FF4D00]/5 dark:bg-zinc-900" style={{ animationDelay: `${Math.min(ci, 8) * 70}ms` }}>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF4D00]/15 text-sm font-black text-[#FF4D00]">
                          {c.authorName.slice(0, 1)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2 text-xs">
                            <span className="font-black">{c.authorName}</span>
                            <span className="font-semibold text-zinc-400">{faDateTime(c.createdAt)}</span>
                            {user && (user.role === 'admin' || user.id === c.authorId) && (
                              <button
                                onClick={() => removeComment(c)}
                                className="ms-auto inline-flex items-center gap-1 font-extrabold text-red-500 transition hover:text-red-600"
                              >
                                <Trash2 size={12} /> حذف
                              </button>
                            )}
                          </p>
                          <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-zinc-600 dark:text-zinc-300">{c.text}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {user ? (
                  <form onSubmit={submitComment} className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF4D00] text-sm font-black text-white">
                      {user.name.slice(0, 1)}
                    </span>
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      rows={2}
                      maxLength={1000}
                      placeholder="دیدگاه خود را بنویسید…"
                      className={`${inputCls} resize-none`}
                    />
                    <button type="submit" disabled={sending || !commentText.trim()} className={`${primaryBtn} shrink-0`}>
                      {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} className="-scale-x-100" />}
                      ارسال
                    </button>
                  </form>
                ) : (
                  <button onClick={onNeedLogin} className={`${ghostBtn} w-full`}>
                    <LogIn size={16} /> برای ثبت دیدگاه وارد حساب خود شوید
                  </button>
                )}
              </section>
            </div>
          </>
        )}
      </article>
    </div>
  );
}

/* ------------------------------- publish view ----------------------------- */

/** Compress an image file to a JPEG data URL of at most ~180KB. */
async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  const url = URL.createObjectURL(file);
  try {
    const img = bitmap ?? (await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    }));
    const srcW = 'width' in img ? img.width : 0;
    const srcH = 'height' in img ? img.height : 0;
    if (!srcW || !srcH) throw new Error('bad image');
    const MAX_BYTES = 180 * 1024;
    let scale = Math.min(1, 1280 / srcW);
    for (let attempt = 0; attempt < 8; attempt++) {
      const w = Math.max(1, Math.round(srcW * scale));
      const h = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
      for (const quality of [0.82, 0.7, 0.58, 0.45]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        // base64 payload is ~4/3 of the byte size
        if ((dataUrl.length * 3) / 4 <= MAX_BYTES) return dataUrl;
      }
      scale *= 0.75;
    }
    throw new Error('too big');
  } finally {
    URL.revokeObjectURL(url);
    bitmap?.close?.();
  }
}

function PublishView({
  t,
  user,
  editing,
  onNeedLogin,
  onDone,
  onCancelEdit,
  toast,
}: {
  t: Record<string, string>;
  user: User | null;
  editing: Article | null;
  onNeedLogin: () => void;
  onDone: () => void;
  onCancelEdit: () => void;
  toast: (kind: 'error' | 'success', text: string) => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [summary, setSummary] = useState(editing?.summary ?? '');
  const [body, setBody] = useState(editing?.body ?? '');
  const [category, setCategory] = useState<Category>(editing?.category ?? 'gaming');
  const [coverUrl, setCoverUrl] = useState(editing?.coverUrl ?? PRESET_COVERS[0].url);
  const [coverUrlInput, setCoverUrlInput] = useState(
    editing && !PRESET_COVERS.some((p) => p.url === editing.coverUrl) && !editing.coverUrl.startsWith('data:')
      ? editing.coverUrl
      : '',
  );
  const [busy, setBusy] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(editing?.title ?? '');
    setSummary(editing?.summary ?? '');
    setBody(editing?.body ?? '');
    setCategory(editing?.category ?? 'gaming');
    setCoverUrl(editing?.coverUrl ?? PRESET_COVERS[0].url);
    setCoverUrlInput(
      editing && !PRESET_COVERS.some((p) => p.url === editing.coverUrl) && !editing.coverUrl.startsWith('data:')
        ? editing.coverUrl
        : '',
    );
  }, [editing]);

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState icon={<PenLine size={38} />} text="برای انتشار مقاله ابتدا وارد حساب کاربری خود شوید؛ مقاله شما بلافاصله برای همه بازدیدکنندگان سایت نمایش داده می‌شود." />
        <div className="mt-6 text-center">
          <button onClick={onNeedLogin} className={primaryBtn}><LogIn size={17} /> ورود / ثبت‌نام</button>
        </div>
      </div>
    );
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('error', 'فایل انتخاب‌شده تصویر نیست.');
    setCompressing(true);
    try {
      const dataUrl = await compressImage(file);
      setCoverUrl(dataUrl);
      setCoverUrlInput('');
      toast('success', 'تصویر کاور آماده شد.');
    } catch {
      toast('error', 'پردازش تصویر ممکن نشد؛ تصویر دیگری را امتحان کنید.');
    } finally {
      setCompressing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (title.trim().length < 8) return toast('error', 'عنوان مقاله باید دست‌کم ۸ نویسه باشد.');
    if (summary.trim().length < 20) return toast('error', 'خلاصه مقاله باید دست‌کم ۲۰ نویسه باشد.');
    if (body.trim().length < 100) return toast('error', 'متن مقاله باید دست‌کم ۱۰۰ نویسه باشد تا برای خوانندگان ارزشمند باشد.');
    const finalCover = coverUrlInput.trim() || coverUrl;
    if (coverUrlInput.trim() && !/^https?:\/\//i.test(coverUrlInput.trim()))
      return toast('error', 'نشانی تصویر کاور باید با http یا https شروع شود.');
    setBusy(true);
    try {
      const input = { title: title.trim(), summary: summary.trim(), body: body.trim(), category, coverUrl: finalCover };
      if (editing) {
        await api.updateArticle(editing.id, input);
        toast('success', 'تغییرات مقاله ذخیره شد.');
      } else {
        await api.createArticle(input);
        toast('success', 'مقاله شما منتشر شد و اکنون برای همه بازدیدکنندگان قابل مشاهده است.');
      }
      onDone();
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-20 sm:px-6">
      <header className="fade-up mt-8 mb-6 flex flex-wrap items-center gap-4">
        <span className="logo-float flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF4D00]/15 text-[#FF4D00]">
          <PenLine size={22} />
        </span>
        <div className="flex-1">
          <h1 className="text-2xl font-black">{editing ? 'ویرایش مقاله' : 'انتشار مقاله جدید'}</h1>
          <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
            {editing ? 'تغییرات شما بلافاصله روی سایت اعمال می‌شود.' : 'مقاله شما روی سرور ذخیره و برای همه بازدیدکنندگان نمایش داده می‌شود.'}
          </p>
        </div>
        {editing && (
          <button onClick={onCancelEdit} className={ghostBtn}><X size={16} /> لغو ویرایش</button>
        )}
      </header>

      <form onSubmit={submit} className="fade-up space-y-5 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:p-8">
        <div>
          <label className={labelCls}>عنوان مقاله *</label>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={180} placeholder="عنوانی جذاب و دقیق بنویسید…" />
        </div>
        <div className="grid gap-5 sm:grid-cols-[1fr_220px]">
          <div>
            <label className={labelCls}>خلاصه (لید) *</label>
            <textarea className={`${inputCls} resize-none`} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={400} placeholder="در دو سه جمله بگویید این مقاله درباره چیست…" />
          </div>
          <div>
            <label className={labelCls}>دسته‌بندی</label>
            <div className="relative">
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className={`${inputCls} appearance-none pe-9 font-bold`}>
                {(['gaming', 'football', 'news', 'tech', 'general'] as Category[]).map((c) => (
                  <option key={c} value={c}>{t[c]}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            </div>
          </div>
        </div>

        <div>
          <label className={labelCls}>تصویر کاور</label>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {PRESET_COVERS.map((p) => {
              const active = !coverUrlInput && coverUrl === p.url;
              return (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => { setCoverUrl(p.url); setCoverUrlInput(''); }}
                  className={`group relative overflow-hidden rounded-2xl border-2 transition ${active ? 'border-[#FF4D00] shadow-lg shadow-[#FF4D00]/25' : 'border-transparent opacity-75 hover:opacity-100'}`}
                >
                  <img src={p.url} alt={p.label} className="aspect-[16/10] w-full object-cover" loading="lazy" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-5 text-start text-[10px] font-extrabold text-white">
                    {p.label}
                  </span>
                  {active && (
                    <span className="absolute end-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FF4D00] text-white">
                      <Check size={12} strokeWidth={3.5} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              className={`${inputCls} flex-1`}
              dir="ltr"
              value={coverUrlInput}
              onChange={(e) => setCoverUrlInput(e.target.value)}
              placeholder="https://… نشانی تصویر کاور (اختیاری)"
            />
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <button type="button" disabled={compressing} onClick={() => fileRef.current?.click()} className={`${ghostBtn} shrink-0`}>
              {compressing ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
              آپلود تصویر از دستگاه
            </button>
          </div>
          {(coverUrlInput.trim() || coverUrl) && (
            <img
              src={coverUrlInput.trim() || coverUrl}
              alt="پیش‌نمایش کاور"
              className="mt-3 aspect-[16/7] w-full rounded-2xl object-cover"
              onError={(e) => { (e.target as HTMLImageElement).src = PRESET_COVERS[0].url; }}
            />
          )}
        </div>

        <div>
          <label className={labelCls}>متن کامل مقاله * <span className="font-semibold text-zinc-400">(پاراگراف‌ها را با یک خط خالی جدا کنید)</span></label>
          <textarea
            className={`${inputCls} resize-y leading-8`}
            rows={12}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={'پاراگراف اول مقاله را اینجا بنویسید…\n\nپاراگراف دوم…'}
          />
          <p className="mt-1.5 text-[11px] font-semibold text-zinc-400">
            {faNum(body.trim().length)} نویسه · زمان مطالعه تقریبی {faNum(Math.max(1, Math.round(body.trim().split(/\s+/).filter(Boolean).length / 180)))} دقیقه
          </p>
        </div>

        <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3 text-base`}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="-scale-x-100" />}
          {editing ? 'ذخیره تغییرات' : 'انتشار مقاله روی کربن'}
        </button>
      </form>
    </div>
  );
}

/* ------------------------------- voice studio ----------------------------- */

// Fallback only — real ICE servers (incl. TURN relay credentials) are
// fetched from the server on join; STUN alone cannot cross CGNAT/symmetric
// NAT, which is why voice previously connected nobody.
const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

type PeerConnState = 'connecting' | 'connected' | 'disconnected' | 'failed';

const PEER_STATE_LABEL: Record<PeerConnState, string> = {
  connecting: 'در حال اتصال…',
  connected: 'متصل',
  disconnected: 'اتصال قطع شد، در حال تلاش دوباره…',
  failed: 'خطای اتصال',
};

interface PeerEntry {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  pendingIce: RTCIceCandidateInit[];
}

function VoiceView({
  t,
  user,
  onNeedLogin,
  toast,
}: {
  t: Record<string, string>;
  user: User | null;
  onNeedLogin: () => void;
  toast: (kind: 'error' | 'success', text: string) => void;
}) {
  const [groups, setGroups] = useState<VoiceGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [adminMuted, setAdminMuted] = useState(false);
  const [selfSpeaking, setSelfSpeaking] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [peerStates, setPeerStates] = useState<Record<string, PeerConnState>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', topic: '', category: 'gaming' as Category, maxMembers: 10, preset: 'studio' as VoicePreset });

  const streamRef = useRef<MediaStream | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS);
  const requestIceRestartRef = useRef<(remoteId: string) => void>(() => undefined);
  const lastSpokeRef = useRef(0);
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const audioBoxRef = useRef<HTMLDivElement>(null);
  const signalCursorRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  // mirrors for use inside intervals / peer callbacks
  const stateRef = useRef({ muted: false, deafened: false, adminMuted: false, speaking: false, groupId: null as string | null });
  stateRef.current = { muted, deafened, adminMuted, speaking: selfSpeaking, groupId: activeGroupId };
  const userRef = useRef(user);
  userRef.current = user;
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? null;
  const canModerate = !!user && !!activeGroup && (user.role === 'admin' || user.id === activeGroup.creatorId);

  const refreshGroups = useCallback(async (quiet = false) => {
    try {
      const res = await api.listGroups();
      setGroups(res.groups);
    } catch (e) {
      if (!quiet) toastRef.current('error', errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshGroups();
    const id = window.setInterval(() => {
      const el = document.activeElement;
      const typing = el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
      if (!typing) refreshGroups(true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [refreshGroups]);

  /* ------------------------------ peer plumbing ----------------------------- */

  const applyBitrateCap = (pc: RTCPeerConnection) => {
    for (const sender of pc.getSenders()) {
      if (sender.track?.kind !== 'audio') continue;
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) params.encodings = [{}];
        params.encodings[0].maxBitrate = 96000;
        sender.setParameters(params).catch(() => undefined);
      } catch {
        /* not supported everywhere — fine */
      }
    }
  };

  const setPeerState = useCallback((userId: string, state: PeerConnState) => {
    setPeerStates((prev) => (prev[userId] === state ? prev : { ...prev, [userId]: state }));
  }, []);

  const closePeer = useCallback((userId: string) => {
    const entry = peersRef.current.get(userId);
    if (!entry) return;
    entry.pc.onicecandidate = null;
    entry.pc.ontrack = null;
    entry.pc.onconnectionstatechange = null;
    entry.pc.oniceconnectionstatechange = null;
    entry.pc.close();
    entry.audio.srcObject = null;
    entry.audio.remove();
    peersRef.current.delete(userId);
    setPeerStates((prev) => {
      if (!(userId in prev)) return prev;
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  }, []);

  const ensurePeer = useCallback(
    (remoteId: string): PeerEntry => {
      const existing = peersRef.current.get(remoteId);
      if (existing && existing.pc.connectionState !== 'closed') return existing;
      if (existing) peersRef.current.delete(remoteId);
      const groupId = stateRef.current.groupId;
      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', '');
      audio.muted = stateRef.current.deafened;
      audioBoxRef.current?.appendChild(audio);
      const entry: PeerEntry = { pc, audio, pendingIce: [] };
      peersRef.current.set(remoteId, entry);
      setPeerState(remoteId, 'connecting');

      const localTrack = streamRef.current?.getAudioTracks()[0];
      if (localTrack && streamRef.current) pc.addTrack(localTrack, streamRef.current);

      pc.ontrack = (ev) => {
        audio.srcObject = ev.streams[0] ?? new MediaStream([ev.track]);
        audio.muted = stateRef.current.deafened;
        audio.play().catch(() => undefined);
      };
      pc.onicecandidate = (ev) => {
        if (ev.candidate && groupId) {
          api.sendSignal(groupId, remoteId, 'ice', ev.candidate.toJSON()).catch(() => undefined);
        }
      };
      const onState = () => {
        const cs = pc.connectionState;
        if (cs === 'connected') setPeerState(remoteId, 'connected');
        else if (cs === 'failed') {
          setPeerState(remoteId, 'failed');
          requestIceRestartRef.current(remoteId);
        } else if (cs === 'disconnected') {
          setPeerState(remoteId, 'disconnected');
          window.setTimeout(() => {
            if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
              requestIceRestartRef.current(remoteId);
            }
          }, 4000);
        } else if (cs === 'connecting' || cs === 'new') setPeerState(remoteId, 'connecting');
      };
      pc.onconnectionstatechange = onState;
      pc.oniceconnectionstatechange = onState;
      return entry;
    },
    [setPeerState],
  );

  /** Lower userId is the impolite side and creates the offer — avoids glare. */
  const maybeOffer = useCallback(
    async (remoteId: string, iceRestart = false) => {
      const me = userRef.current;
      const groupId = stateRef.current.groupId;
      if (!me || !groupId || me.id >= remoteId) return;
      let entry = ensurePeer(remoteId);
      if (entry.pc.connectionState === 'failed' && !iceRestart) {
        closePeer(remoteId);
        entry = ensurePeer(remoteId);
      }
      if (entry.pc.signalingState !== 'stable') return;
      // Already negotiated (or connected): never re-offer on heartbeat —
      // a fresh offer every sync resets ICE gathering and the connection
      // never leaves 'new'. Only an explicit ICE restart re-offers.
      if (!iceRestart && (entry.pc.remoteDescription || entry.pc.connectionState === 'connected')) return;
      try {
        const offer = await entry.pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
        await entry.pc.setLocalDescription(offer);
        applyBitrateCap(entry.pc);
        await api.sendSignal(groupId, remoteId, 'offer', entry.pc.localDescription?.toJSON() ?? offer);
      } catch {
        /* peer may have left mid-negotiation */
      }
    },
    [ensurePeer, closePeer],
  );

  // ICE restart must be renegotiated with a fresh offer; calling
  // pc.restartIce() alone (the old code) never reaches the other side.
  const requestIceRestart = useCallback(
    (remoteId: string) => {
      const me = userRef.current;
      const groupId = stateRef.current.groupId;
      if (!me || !groupId) return;
      if (me.id < remoteId) {
        maybeOffer(remoteId, true);
      } else {
        api.sendSignal(groupId, remoteId, 'restart', {}).catch(() => undefined);
      }
    },
    [maybeOffer],
  );
  requestIceRestartRef.current = requestIceRestart;

  const syncPeers = useCallback((list: VoiceParticipant[]) => {
    const me = userRef.current;
    if (!me) return;
    const others = list.filter((p) => p.userId !== me.id);
    for (const p of others) {
      ensurePeer(p.userId);
      maybeOffer(p.userId);
    }
    const present = new Set(others.map((p) => p.userId));
    for (const id of [...peersRef.current.keys()]) {
      if (!present.has(id)) closePeer(id);
    }
  }, [ensurePeer, maybeOffer, closePeer]);

  const handleSignal = useCallback(async (fromUserId: string, kind: string, rawPayload: unknown) => {
    const me = userRef.current;
    const groupId = stateRef.current.groupId;
    if (!me || !groupId || fromUserId === me.id) return;
    let payload: unknown = rawPayload;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        return; // empty/legacy payload — nothing negotiable
      }
    }
    if (kind === 'restart') {
      maybeOffer(fromUserId, true);
      return;
    }
    const entry = ensurePeer(fromUserId);
    const pc = entry.pc;
    try {
      if (kind === 'offer') {
        const polite = me.id > fromUserId;
        if (pc.signalingState !== 'stable') {
          if (!polite) return; // impolite side ignores colliding offer
          await pc.setLocalDescription({ type: 'rollback' });
        }
        await pc.setRemoteDescription(payload as RTCSessionDescriptionInit);
        for (const c of entry.pendingIce.splice(0)) await pc.addIceCandidate(c).catch(() => undefined);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        applyBitrateCap(pc);
        await api.sendSignal(groupId, fromUserId, 'answer', pc.localDescription?.toJSON() ?? answer);
      } else if (kind === 'answer') {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(payload as RTCSessionDescriptionInit);
          for (const c of entry.pendingIce.splice(0)) await pc.addIceCandidate(c).catch(() => undefined);
        }
      } else if (kind === 'ice') {
        const candidate = payload as RTCIceCandidateInit;
        if (pc.remoteDescription) await pc.addIceCandidate(candidate).catch(() => undefined);
        else entry.pendingIce.push(candidate);
      }
    } catch {
      /* stale signal from a previous session — ignore */
    }
  }, [ensurePeer, maybeOffer]);

  /* ------------------------------- leave / join ----------------------------- */

  const teardown = useCallback((notifyServer: boolean) => {
    const groupId = stateRef.current.groupId;
    timersRef.current.forEach((id) => window.clearInterval(id));
    timersRef.current = [];
    for (const id of [...peersRef.current.keys()]) closePeer(id);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    analyserRef.current = null;
    signalCursorRef.current = 0;
    setPeerStates({});
    setActiveGroupId(null);
    setParticipants([]);
    setMuted(false);
    setDeafened(false);
    setAdminMuted(false);
    setSelfSpeaking(false);
    if (notifyServer && groupId) api.leaveGroup(groupId).catch(() => undefined);
  }, [closePeer]);

  // leave the room when the view unmounts
  useEffect(() => () => teardown(true), [teardown]);

  const startLoops = useCallback((groupId: string) => {
    // speaking detection
    const speakTimer = window.setInterval(() => {
      const analyser = analyserRef.current;
      const track = streamRef.current?.getAudioTracks()[0];
      if (!analyser || !track) return;
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += (v - 128) * (v - 128);
      const rms = Math.sqrt(sum / data.length);
      if (track.enabled && rms > 7) lastSpokeRef.current = Date.now();
      // Hold the speaking flag briefly so the 2s heartbeat reliably carries
      // it to other participants (their orange ring) instead of sampling
      // only the exact instant of a heartbeat.
      const speaking = track.enabled && Date.now() - lastSpokeRef.current < 1500;
      setSelfSpeaking((prev) => (prev === speaking ? prev : speaking));
    }, 220);

    const heartbeatTimer = window.setInterval(async () => {
      const s = stateRef.current;
      if (s.groupId !== groupId) return;
      try {
        const res = await api.heartbeat(groupId, {
          muted: s.muted || s.adminMuted,
          deafened: s.deafened,
          speaking: s.speaking,
        });
        if (!res.self.present) {
          teardown(false);
          toastRef.current('error', 'از گروه اخراج شدید.');
          refreshGroups(true);
          return;
        }
        setParticipants(res.participants);
        syncPeers(res.participants);
        setAdminMuted((prev) => {
          if (res.self.adminMuted && !prev)
            toastRef.current('error', 'مدیر گروه میکروفون شما را بست؛ تا باز شدن آن نمی‌توانید صحبت کنید.');
          return res.self.adminMuted;
        });
      } catch {
        /* transient network error — next heartbeat retries */
      }
    }, 2000);

    const signalTimer = window.setInterval(async () => {
      if (stateRef.current.groupId !== groupId) return;
      try {
        const res = await api.pollSignals(groupId, signalCursorRef.current);
        for (const sig of res.signals) {
          if (sig.id > signalCursorRef.current) signalCursorRef.current = sig.id;
          await handleSignal(sig.fromUserId, sig.kind, sig.payload);
        }
      } catch {
        /* retry next tick */
      }
    }, 800);

    timersRef.current = [speakTimer, heartbeatTimer, signalTimer];
  }, [teardown, syncPeers, handleSignal, refreshGroups]);

  const join = async (group: VoiceGroup) => {
    if (!user) return onNeedLogin();
    if (activeGroupId === group.id) return;
    if (activeGroupId) teardown(true);
    setJoiningId(group.id);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000,
          channelCount: 1,
        },
      });
    } catch {
      setJoiningId(null);
      toast('error', 'دسترسی به میکروفون داده نشد. لطفاً در تنظیمات مرورگر اجازه استفاده از میکروفون را بدهید و دوباره تلاش کنید.');
      return;
    }
    try {
      // TURN relay credentials must be in hand before any peer connection
      // is created, otherwise ICE gathers host/srflx candidates only.
      try {
        const ice = await api.iceServers();
        if (ice.iceServers?.length) iceServersRef.current = ice.iceServers;
      } catch {
        iceServersRef.current = DEFAULT_ICE_SERVERS;
      }
      const res = await api.joinGroup(group.id);
      streamRef.current = stream;
      signalCursorRef.current = res.signalCursor ?? 0;
      setMuted(false);
      setDeafened(false);
      setAdminMuted(res.self.adminMuted);
      setParticipants(res.participants);
      setActiveGroupId(group.id);
      stateRef.current = { muted: false, deafened: false, adminMuted: res.self.adminMuted, speaking: false, groupId: group.id };
      // speaking analyser
      try {
        const ctx = new AudioContext();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      } catch {
        /* speaking ring just won't light up locally */
      }
      startLoops(group.id);
      syncPeers(res.participants);
      toast('success', `به گروه «${group.name}» پیوستید.`);
      refreshGroups(true);
    } catch (e) {
      stream.getTracks().forEach((tr) => tr.stop());
      toast('error', errMsg(e));
    } finally {
      setJoiningId(null);
    }
  };

  const leave = () => {
    teardown(true);
    toast('success', 'از گروه ویس خارج شدید.');
    refreshGroups(true);
  };

  // mic track follows mute / admin-mute
  useEffect(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (track) track.enabled = !muted && !adminMuted;
  }, [muted, adminMuted, activeGroupId]);

  // deafen silences every remote stream; undeafening is a user gesture,
  // so also retry play() in case autoplay was blocked earlier
  useEffect(() => {
    for (const entry of peersRef.current.values()) {
      entry.audio.muted = deafened;
      if (!deafened && entry.audio.srcObject) entry.audio.play().catch(() => undefined);
    }
  }, [deafened]);

  const createGroup = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!user) return onNeedLogin();
    if (form.name.trim().length < 3) return toast('error', 'عنوان گروه باید دست‌کم ۳ نویسه باشد.');
    setCreating(true);
    try {
      const res = await api.createGroup({
        name: form.name.trim(),
        topic: form.topic.trim(),
        category: form.category,
        maxMembers: form.maxMembers,
        preset: form.preset,
      });
      setShowCreate(false);
      setForm({ name: '', topic: '', category: 'gaming', maxMembers: 10, preset: 'studio' });
      await refreshGroups(true);
      toast('success', 'گروه ویس ساخته شد.');
      join(res.group);
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setCreating(false);
    }
  };

  const moderate = async (p: VoiceParticipant, action: 'mute' | 'kick') => {
    if (!activeGroup) return;
    if (action === 'kick' && !window.confirm(`«${p.name}» از گروه اخراج شود؟`)) return;
    try {
      if (action === 'mute') {
        await api.muteParticipant(activeGroup.id, p.userId, !p.adminMuted);
        toast('success', p.adminMuted ? `میکروفون «${p.name}» باز شد.` : `میکروفون «${p.name}» بسته شد.`);
      } else {
        await api.kickParticipant(activeGroup.id, p.userId);
        setParticipants((ps) => ps.filter((x) => x.userId !== p.userId));
        closePeer(p.userId);
        toast('success', `«${p.name}» از گروه اخراج شد.`);
      }
    } catch (e) {
      toast('error', errMsg(e));
    }
  };

  /* ---------------------------------- render --------------------------------- */

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6">
      <div ref={audioBoxRef} className="hidden" aria-hidden="true" />

      <header className="relative mt-5 overflow-hidden rounded-[2rem] bg-zinc-950 text-white shadow-2xl">
        <img src={`${import.meta.env.BASE_URL}images/esports-voice-studio.jpg`} alt="" className="hero-bg absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-l from-black/85 via-black/55 to-[#FF4D00]/25" />
        <div className="aurora-a pointer-events-none absolute -top-24 end-1/4 h-72 w-72 rounded-full bg-[#FF4D00]/30 blur-3xl" aria-hidden="true" />
        <div className="aurora-b pointer-events-none absolute -bottom-28 start-1/5 h-80 w-80 rounded-full bg-red-500/20 blur-3xl" aria-hidden="true" />
        <Embers count={14} />
        <div className="relative flex flex-wrap items-end justify-between gap-5 p-7 sm:p-10">
          <div className="stagger">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-extrabold backdrop-blur">
              <span className="live-dot h-2 w-2 rounded-full bg-red-500" /> {t.live} · استودیوی ویس کربن
              <EqBars active />
            </span>
            <h1 className="gradient-text mt-4 text-3xl font-black leading-snug sm:text-4xl">اتاق‌های ویس زنده و شفاف</h1>
            <p className="mt-2 max-w-lg text-sm leading-7 text-zinc-300">
              به یک گروه بپیوندید و با کیفیت استودیویی با بقیه حرف بزنید؛ یا گروه خودتان را بسازید و میزبان گفتگو شوید.
            </p>
          </div>
          <button
            onClick={() => (user ? setShowCreate((s) => !s) : onNeedLogin())}
            className={primaryBtn}
          >
            <Plus size={17} /> ساخت گروه جدید
          </button>
        </div>
      </header>

      {showCreate && (
        <form onSubmit={createGroup} className="fade-up mt-6 grid gap-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelCls}>عنوان گروه *</label>
            <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} placeholder="مثلاً تحلیل بازی امشب" />
          </div>
          <div>
            <label className={labelCls}>موضوع گفتگو</label>
            <input className={inputCls} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} maxLength={160} placeholder="درباره چه چیزی حرف می‌زنیم؟" />
          </div>
          <div>
            <label className={labelCls}>دسته‌بندی</label>
            <div className="relative">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })} className={`${inputCls} appearance-none pe-9 font-bold`}>
                {(['gaming', 'football', 'news', 'tech', 'general'] as Category[]).map((c) => (
                  <option key={c} value={c}>{t[c]}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            </div>
          </div>
          <div>
            <label className={labelCls}>ظرفیت (نفر)</label>
            <input
              className={inputCls}
              type="number"
              min={2}
              max={25}
              value={form.maxMembers}
              onChange={(e) => setForm({ ...form, maxMembers: Math.min(25, Math.max(2, Number(e.target.value) || 2)) })}
            />
          </div>
          <div>
            <label className={labelCls}>کیفیت صدا</label>
            <div className="relative">
              <select value={form.preset} onChange={(e) => setForm({ ...form, preset: e.target.value as VoicePreset })} className={`${inputCls} appearance-none pe-9 font-bold`}>
                <option value="studio">استودیویی (بهترین کیفیت)</option>
                <option value="esports">ای‌اسپورت (متعادل)</option>
                <option value="low-latency">کم‌تأخیر (اینترنت ضعیف)</option>
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            </div>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={creating} className={`${primaryBtn} w-full`}>
              {creating ? <Loader2 size={16} className="animate-spin" /> : <Headphones size={16} />}
              ساخت گروه و ورود
            </button>
          </div>
        </form>
      )}

      {/* in-room panel */}
      {activeGroup && user && (
        <section className="fade-up mt-6 overflow-hidden rounded-3xl border border-[#FF4D00]/40 bg-zinc-950 text-white shadow-2xl shadow-[#FF4D00]/10">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/10 p-5 sm:p-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-2.5 py-0.5 text-[11px] font-black">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" /> {t.live}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-black">{activeGroup.name}</h2>
              {activeGroup.topic && <p className="truncate text-xs text-zinc-400">{activeGroup.topic}</p>}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300">
              <Users size={14} /> {faNum(participants.length)} / {faNum(activeGroup.maxMembers)}
            </span>
          </div>

          {adminMuted && (
            <p className="mx-5 mt-4 flex items-center gap-2 rounded-xl bg-red-500/15 px-4 py-2.5 text-xs font-extrabold text-red-300 sm:mx-6">
              <MicOff size={15} /> مدیر گروه میکروفون شما را بسته است؛ صدای شما برای دیگران پخش نمی‌شود.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 sm:p-6 lg:grid-cols-4">
            {participants.map((p, pi) => {
              const isSelf = p.userId === user.id;
              const speaking = isSelf ? selfSpeaking : p.speaking;
              const pMuted = isSelf ? muted || adminMuted : p.muted || p.adminMuted;
              const pDeafened = isSelf ? deafened : p.deafened;
              return (
                <div
                  key={p.userId}
                  style={{ animationDelay: `${Math.min(pi, 10) * 70}ms` }}
                  className={`participant-in relative flex flex-col items-center gap-2 rounded-2xl border px-3 py-5 text-center transition duration-300 ${
                    speaking ? 'border-[#FF4D00] bg-[#FF4D00]/10 shadow-lg shadow-[#FF4D00]/20' : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-full text-xl font-black transition duration-300 ${
                      speaking ? 'speaking-ring speaking-bob bg-[#FF4D00] text-white' : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {p.name.slice(0, 1)}
                  </span>
                  <p className="flex max-w-full items-center gap-1 truncate text-sm font-extrabold">
                    {p.role === 'admin' && <Crown size={13} className="shrink-0 text-amber-400" />}
                    <span className="truncate">{p.name}{isSelf ? ' (شما)' : ''}</span>
                  </p>
                  {!isSelf && (
                    <p
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        peerStates[p.userId] === 'connected'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : peerStates[p.userId] === 'failed'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          peerStates[p.userId] === 'connected'
                            ? 'bg-emerald-400'
                            : peerStates[p.userId] === 'failed'
                              ? 'bg-red-400'
                              : 'animate-pulse bg-amber-400'
                        }`}
                      />
                      {PEER_STATE_LABEL[peerStates[p.userId] ?? 'connecting']}
                    </p>
                  )}
                  <p className="flex h-5 items-center gap-2 text-zinc-400">
                    {p.adminMuted ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-red-400"><MicOff size={13} /> بسته توسط مدیر</span>
                    ) : pMuted ? (
                      <MicOff size={14} className="text-red-400" />
                    ) : (
                      <Mic size={14} className={speaking ? 'text-[#FF8A3D]' : ''} />
                    )}
                    {pDeafened && <VolumeX size={14} className="text-red-400" />}
                  </p>
                  <EqBars active={speaking && !pMuted} />
                  {canModerate && !isSelf && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => moderate(p, 'mute')}
                        title={p.adminMuted ? 'باز کردن میکروفون' : 'بستن میکروفون'}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-extrabold transition hover:border-[#FF4D00] hover:text-[#FF8A3D]"
                      >
                        {p.adminMuted ? <Mic size={12} /> : <MicOff size={12} />}
                        {p.adminMuted ? 'باز کردن' : 'بی‌صدا'}
                      </button>
                      <button
                        onClick={() => moderate(p, 'kick')}
                        title="اخراج از گروه"
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-[11px] font-extrabold text-red-300 transition hover:bg-red-500 hover:text-white"
                      >
                        <Ban size={12} /> اخراج
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 p-5">
            <button
              onClick={() => setMuted((m) => !m)}
              disabled={adminMuted}
              className={`inline-flex items-center gap-2 chip-lift rounded-full px-5 py-3 text-sm font-extrabold disabled:opacity-40 ${
                muted || adminMuted ? 'bg-red-500 text-white' : 'bg-zinc-800 text-white hover:bg-zinc-700'
              }`}
            >
              {muted || adminMuted ? <MicOff size={17} /> : <Mic size={17} />}
              {adminMuted ? 'میکروفون بسته است' : muted ? 'باز کردن میکروفون' : 'بی‌صدا کردن'}
            </button>
            <button
              onClick={() => setDeafened((d) => !d)}
              className={`inline-flex items-center gap-2 chip-lift rounded-full px-5 py-3 text-sm font-extrabold ${
                deafened ? 'bg-red-500 text-white' : 'bg-zinc-800 text-white hover:bg-zinc-700'
              }`}
            >
              {deafened ? <VolumeX size={17} /> : <Volume2 size={17} />}
              {deafened ? 'شنیدن صدای گروه' : 'قطع صدای گروه'}
            </button>
            <button
              onClick={leave}
              className="inline-flex items-center gap-2 rounded-full bg-[#FF4D00] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF4D00]/30 transition hover:bg-[#e64500] active:scale-95"
            >
              <LogOut size={17} /> خروج از گروه
            </button>
          </div>
        </section>
      )}

      {/* group list */}
      <section className="mt-8">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-black">
          <Headphones size={19} className="text-[#FF4D00]" /> گروه‌های ویس
          <span className="text-sm font-bold text-zinc-400">({faNum(groups.length)})</span>
        </h2>
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="در حال دریافت گروه‌های ویس…">
            {Array.from({ length: 3 }, (_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : groups.length === 0 ? (
          <EmptyState icon={<Headphones size={36} />} text="هنوز گروه ویس فعالی وجود ندارد؛ اولین گروه را شما بسازید و دوستانتان را دعوت کنید." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g, gi) => {
              const isActive = g.id === activeGroupId;
              const full = g.participants.length >= g.maxMembers;
              return (
                <Reveal key={g.id} delay={(gi % 6) * 80} className="h-full">
                <article
                  className={`card-lift shine flex h-full flex-col rounded-3xl border bg-white p-5 shadow-sm dark:bg-zinc-950 ${
                    isActive ? 'border-[#FF4D00] shadow-lg shadow-[#FF4D00]/20' : 'border-zinc-200 hover:border-[#FF4D00]/50 hover:shadow-2xl hover:shadow-[#FF4D00]/10 dark:border-zinc-800'
                  }`}
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-2.5 py-0.5 text-[11px] font-black text-white">
                      <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" /> {t.live}
                    </span>
                    <CategoryBadge category={g.category} t={t} />
                    {g.isLocked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <Lock size={11} /> قفل
                      </span>
                    )}
                    <span className="ms-auto inline-flex items-center gap-1 text-xs font-extrabold text-zinc-500 dark:text-zinc-400">
                      <Users size={13} /> {faNum(g.participants.length)} / {faNum(g.maxMembers)}
                    </span>
                  </div>
                  <h3 className="text-base font-black leading-7">{g.name}</h3>
                  {g.topic && <p className="mt-1 line-clamp-2 text-[13px] leading-6 text-zinc-500 dark:text-zinc-400">{g.topic}</p>}
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-zinc-400">
                    <Crown size={12} className="text-amber-500" /> میزبان: {g.createdBy}
                  </p>
                  {g.participants.length > 0 && (
                    <div className="avatar-stack mt-3 flex -space-x-2 space-x-reverse">
                      {g.participants.slice(0, 6).map((p) => (
                        <span
                          key={p.userId}
                          title={p.name}
                          className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-xs font-black dark:border-zinc-950 ${
                            p.speaking ? 'speaking-ring bg-[#FF4D00] text-white' : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {p.name.slice(0, 1)}
                        </span>
                      ))}
                      {g.participants.length > 6 && (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-zinc-100 text-[10px] font-black text-zinc-500 dark:border-zinc-950 dark:bg-zinc-900">
                          +{faNum(g.participants.length - 6)}
                        </span>
                      )}
                    </div>
                  )}
                  <button
                    disabled={joiningId === g.id || (full && !isActive)}
                    onClick={() => (isActive ? leave() : join(g))}
                    className={`mt-5 w-full ${isActive ? ghostBtn : primaryBtn}`}
                  >
                    {joiningId === g.id ? (
                      <><Loader2 size={16} className="animate-spin" /> در حال اتصال…</>
                    ) : isActive ? (
                      <><LogOut size={16} /> خروج از این گروه</>
                    ) : full ? (
                      <><Users size={16} /> ظرفیت تکمیل است</>
                    ) : g.isLocked ? (
                      <><Lock size={16} /> ورود به گروه قفل‌شده</>
                    ) : (
                      <><Headphones size={16} /> پیوستن به گفتگو</>
                    )}
                  </button>
                </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------- admin view ------------------------------ */

function AdminView({
  t,
  user,
  onNeedLogin,
  onOpenArticle,
  toast,
}: {
  t: Record<string, string>;
  user: User | null;
  onNeedLogin: () => void;
  onOpenArticle: (a: Article) => void;
  toast: (kind: 'error' | 'success', text: string) => void;
}) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.adminOverview());
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.role === 'admin') load();
    else setLoading(false);
  }, [user, load]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState icon={<Shield size={38} />} text="پنل مدیریت فقط برای ادمین کربن قابل دسترس است. با نام کاربری و رمز عبور ادمین وارد شوید." />
        <div className="mt-6 text-center">
          <button onClick={onNeedLogin} className={primaryBtn}><ShieldCheck size={17} /> ورود ادمین</button>
        </div>
      </div>
    );
  }

  const act = async (id: string, fn: () => Promise<unknown>, success: string) => {
    setBusyId(id);
    try {
      await fn();
      toast('success', success);
      await load();
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setBusyId(null);
    }
  };

  const changePassword = async (ev: FormEvent) => {
    ev.preventDefault();
    if (pw.next.length < 8) return toast('error', 'رمز عبور جدید باید دست‌کم ۸ نویسه باشد.');
    if (pw.next !== pw.confirm) return toast('error', 'رمز عبور جدید و تکرار آن یکسان نیستند.');
    setPwBusy(true);
    try {
      await api.changePassword(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      toast('success', 'رمز عبور ادمین با موفقیت تغییر کرد.');
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setPwBusy(false);
    }
  };

  const sectionCls = 'card-lift rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm hover:border-[#FF4D00]/40 hover:shadow-xl hover:shadow-[#FF4D00]/5 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6';
  const smallBtn = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition disabled:opacity-40';
  const neutralBtn = `${smallBtn} border-zinc-300 text-zinc-600 hover:border-[#FF4D00] hover:text-[#FF4D00] dark:border-zinc-700 dark:text-zinc-300`;
  const dangerBtn = `${smallBtn} border-red-300 text-red-600 hover:bg-red-500 hover:text-white dark:border-red-900`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6">
      <header className="fade-up mt-8 mb-6 flex flex-wrap items-center gap-4">
        <span className="logo-float flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF4D00]/15 text-[#FF4D00]">
          <ShieldCheck size={22} />
        </span>
        <div className="flex-1">
          <h1 className="text-2xl font-black">پنل مدیریت کربن</h1>
          <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">کاربران آنلاین، گزارش ورود، مقاله‌ها و گروه‌های ویس را از اینجا مدیریت کنید.</p>
        </div>
        <button onClick={load} className={ghostBtn}><Radio size={15} /> تازه‌سازی</button>
      </header>

      {loading || !data ? (
        <Spinner label="در حال دریافت اطلاعات مدیریت…" />
      ) : (
        <div className="space-y-6">
          {/* stats */}
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'کاربران آنلاین', value: data.stats.online, icon: <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" /> },
              { label: 'کل کاربران', value: data.stats.users, icon: <Users size={18} /> },
              { label: 'مقاله‌ها', value: data.stats.articles, icon: <Newspaper size={18} /> },
              { label: 'دیدگاه‌ها', value: data.stats.comments, icon: <MessageCircle size={18} /> },
              { label: 'گروه‌های ویس', value: data.stats.voiceGroups, icon: <Headphones size={18} /> },
            ].map((s, si) => (
              <Reveal key={s.label} delay={si * 80}>
              <div className={`${sectionCls} flex items-center gap-3 !p-4`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF4D00]/12 text-[#FF4D00]">{s.icon}</span>
                <div>
                  <p className="text-xl font-black tabular-nums"><AnimatedNumber value={s.value} /></p>
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">{s.label}</p>
                </div>
              </div>
              </Reveal>
            ))}
          </section>

          {/* online now */}
          <section className={sectionCls}>
            <h2 className="mb-4 flex items-center gap-2 text-base font-black">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
              کاربران آنلاین اکنون ({faNum(data.online.length)})
            </h2>
            {data.online.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">در این لحظه کاربری آنلاین نیست.</p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {data.online.map((u) => (
                  <span key={u.id} className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-extrabold">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {u.name}
                    {u.role === 'admin' && <Crown size={12} className="text-amber-500" />}
                    <span className="font-semibold text-zinc-500 dark:text-zinc-400" dir="ltr">{u.email}</span>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* users */}
          <section className={sectionCls}>
            <h2 className="mb-4 flex items-center gap-2 text-base font-black"><Users size={18} className="text-[#FF4D00]" /> کاربران ({faNum(data.users.length)})</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-start text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] text-zinc-400 dark:border-zinc-800">
                    <th className="pb-2.5 pe-3 font-extrabold">کاربر</th>
                    <th className="pb-2.5 pe-3 font-extrabold">نقش</th>
                    <th className="pb-2.5 pe-3 font-extrabold">مقاله‌ها</th>
                    <th className="pb-2.5 pe-3 font-extrabold">عضویت</th>
                    <th className="pb-2.5 pe-3 font-extrabold">آخرین حضور</th>
                    <th className="pb-2.5 font-extrabold">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-900">
                      <td className="py-3 pe-3">
                        <p className="flex items-center gap-1.5 font-extrabold">
                          {u.name}
                          {u.banned && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-black text-red-500">مسدود</span>}
                        </p>
                        <p className="text-[11px] font-semibold text-zinc-400" dir="ltr">{u.email}</p>
                      </td>
                      <td className="py-3 pe-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${u.role === 'admin' ? 'bg-amber-400/20 text-amber-600 dark:text-amber-400' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'}`}>
                          {u.role === 'admin' ? 'ادمین' : 'کاربر'}
                        </span>
                      </td>
                      <td className="py-3 pe-3 tabular-nums">{faNum(u.articleCount)}</td>
                      <td className="py-3 pe-3 text-zinc-500 dark:text-zinc-400">{faDate(u.createdAt)}</td>
                      <td className="py-3 pe-3 text-zinc-500 dark:text-zinc-400">{u.lastSeenAt ? faDateTime(u.lastSeenAt) : '—'}</td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            disabled={busyId === u.id || u.id === user.id}
                            className={u.banned ? neutralBtn : dangerBtn}
                            onClick={() =>
                              (!u.banned && !window.confirm(`«${u.name}» مسدود شود؟`)) ||
                              act(u.id, () => api.banUser(u.id, !u.banned), u.banned ? 'مسدودیت کاربر برداشته شد.' : 'کاربر مسدود شد.')
                            }
                          >
                            <Ban size={12} /> {u.banned ? 'رفع مسدودیت' : 'مسدود کردن'}
                          </button>
                          <button
                            disabled={busyId === u.id || u.id === user.id}
                            className={neutralBtn}
                            onClick={() =>
                              act(u.id, () => api.setUserRole(u.id, u.role === 'admin' ? 'user' : 'admin'),
                                u.role === 'admin' ? 'دسترسی ادمین کاربر گرفته شد.' : 'کاربر به ادمین ارتقا یافت.')
                            }
                          >
                            <Shield size={12} /> {u.role === 'admin' ? 'حذف ادمینی' : 'ادمین کردن'}
                          </button>
                          <button
                            disabled={busyId === u.id || u.id === user.id}
                            className={dangerBtn}
                            onClick={() =>
                              window.confirm(`حساب «${u.name}» برای همیشه حذف شود؟`) &&
                              act(u.id, () => api.deleteUser(u.id), 'حساب کاربر حذف شد.')
                            }
                          >
                            <Trash2 size={12} /> حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* articles */}
            <section className={sectionCls}>
              <h2 className="mb-4 flex items-center gap-2 text-base font-black"><Newspaper size={18} className="text-[#FF4D00]" /> مقاله‌ها ({faNum(data.articles.length)})</h2>
              {data.articles.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">مقاله‌ای وجود ندارد.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.articles.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-2xl bg-zinc-50 p-3 dark:bg-zinc-900">
                      <img src={a.coverUrl || PRESET_COVERS[0].url} alt="" className="h-11 w-16 shrink-0 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PRESET_COVERS[0].url; }} />
                      <div className="min-w-0 flex-1">
                        <button onClick={() => onOpenArticle(a)} className="block max-w-full truncate text-start text-[13px] font-extrabold transition hover:text-[#FF4D00]">
                          {a.title}
                        </button>
                        <p className="text-[11px] font-semibold text-zinc-400">
                          {a.authorName} · {t[a.category]} · {faNum(a.views)} بازدید
                        </p>
                      </div>
                      <button
                        disabled={busyId === a.id}
                        className={a.featured ? `${smallBtn} border-amber-400 bg-amber-400/15 text-amber-600 dark:text-amber-400` : neutralBtn}
                        onClick={() => act(a.id, () => api.featureArticle(a.id, !a.featured), a.featured ? 'از حالت ویژه خارج شد.' : 'مقاله ویژه شد.')}
                      >
                        <Star size={12} fill={a.featured ? 'currentColor' : 'none'} /> {a.featured ? 'ویژه' : 'ویژه کردن'}
                      </button>
                      <button
                        disabled={busyId === a.id}
                        className={dangerBtn}
                        onClick={() =>
                          window.confirm(`مقاله «${a.title}» حذف شود؟`) &&
                          act(a.id, () => api.deleteArticle(a.id), 'مقاله حذف شد.')
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* voice groups */}
            <section className={sectionCls}>
              <h2 className="mb-4 flex items-center gap-2 text-base font-black"><Headphones size={18} className="text-[#FF4D00]" /> گروه‌های ویس ({faNum(data.groups.length)})</h2>
              {data.groups.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">گروه ویس فعالی وجود ندارد.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.groups.map((g) => (
                    <li key={g.id} className="flex items-center gap-3 rounded-2xl bg-zinc-50 p-3 dark:bg-zinc-900">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF4D00]/12 text-[#FF4D00]">
                        <Headphones size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-[13px] font-extrabold">
                          {g.name}
                          {g.isLocked && <Lock size={12} className="shrink-0 text-zinc-400" />}
                        </p>
                        <p className="text-[11px] font-semibold text-zinc-400">
                          میزبان: {g.createdBy} · {faNum(g.participants.length)} / {faNum(g.maxMembers)} نفر حاضر
                        </p>
                      </div>
                      <button
                        disabled={busyId === g.id}
                        className={neutralBtn}
                        onClick={() => act(g.id, () => api.lockGroup(g.id, !g.isLocked), g.isLocked ? 'قفل گروه باز شد.' : 'گروه قفل شد.')}
                      >
                        {g.isLocked ? <LockOpen size={12} /> : <Lock size={12} />}
                        {g.isLocked ? 'باز کردن قفل' : 'قفل کردن'}
                      </button>
                      <button
                        disabled={busyId === g.id}
                        className={dangerBtn}
                        onClick={() =>
                          window.confirm(`گروه ویس «${g.name}» حذف شود؟`) &&
                          act(g.id, () => api.deleteGroup(g.id), 'گروه ویس حذف شد.')
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            {/* login logs */}
            <section className={sectionCls}>
              <h2 className="mb-4 flex items-center gap-2 text-base font-black"><LogIn size={18} className="text-[#FF4D00]" /> گزارش ورودها</h2>
              {data.logs.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">هنوز گزارش ورودی ثبت نشده است.</p>
              ) : (
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-start text-[12px]">
                    <thead className="sticky top-0 bg-white dark:bg-zinc-950">
                      <tr className="border-b border-zinc-200 text-[11px] text-zinc-400 dark:border-zinc-800">
                        <th className="pb-2 pe-3 font-extrabold">شناسه</th>
                        <th className="pb-2 pe-3 font-extrabold">نقش</th>
                        <th className="pb-2 pe-3 font-extrabold">وضعیت</th>
                        <th className="pb-2 pe-3 font-extrabold">توضیح</th>
                        <th className="pb-2 font-extrabold">زمان</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.logs.map((log) => (
                        <tr key={log.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-900">
                          <td className="py-2.5 pe-3 font-bold" dir="ltr">{log.identifier || log.email}</td>
                          <td className="py-2.5 pe-3">{log.role === 'admin' ? 'ادمین' : 'کاربر'}</td>
                          <td className="py-2.5 pe-3">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${log.status === 'success' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/15 text-red-500'}`}>
                              {log.status === 'success' ? 'موفق' : 'ناموفق'}
                            </span>
                          </td>
                          <td className="py-2.5 pe-3 text-zinc-500 dark:text-zinc-400">{log.note}</td>
                          <td className="py-2.5 whitespace-nowrap text-zinc-500 dark:text-zinc-400">{faDateTime(log.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* change password */}
            <section className={sectionCls}>
              <h2 className="mb-4 flex items-center gap-2 text-base font-black"><Lock size={18} className="text-[#FF4D00]" /> تغییر رمز عبور ادمین</h2>
              <form onSubmit={changePassword} className="space-y-4">
                <div>
                  <label className={labelCls}>رمز عبور فعلی</label>
                  <input className={inputCls} dir="ltr" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>رمز عبور جدید</label>
                  <input className={inputCls} dir="ltr" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>تکرار رمز عبور جدید</label>
                  <input className={inputCls} dir="ltr" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
                </div>
                <button type="submit" disabled={pwBusy} className={`${primaryBtn} w-full`}>
                  {pwBusy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                  ذخیره رمز جدید
                </button>
              </form>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------- app ---------------------------------- */

export default function App() {
  const [view, setView] = useState<View>('feed');
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const [serverDraft, setServerDraft] = useState('');
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Article | null>(null);
  const [feedRefresh, setFeedRefresh] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('carbon_lang');
      return saved === 'en' || saved === 'ar' || saved === 'tr' ? saved : 'fa';
    } catch {
      return 'fa';
    }
  });
  const [scrolled, setScrolled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('carbon_theme') !== 'light';
    } catch {
      return true;
    }
  });

  const t = STRINGS[lang];

  const toast = useCallback((kind: 'error' | 'success', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((ts) => [...ts.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 4500);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('carbon_theme', dark ? 'dark' : 'light');
    } catch { /* ignore */ }
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' || lang === 'tr' ? 'ltr' : 'rtl';
    try {
      localStorage.setItem('carbon_lang', lang);
    } catch { /* ignore */ }
  }, [lang]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, (y / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [view]);

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then((res) => setUser(res.user))
      .catch(() => setToken(null));
  }, []);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* token is dropped locally regardless */
    }
    setToken(null);
    setUser(null);
    setEditing(null);
    if (view === 'admin') setView('feed');
    toast('success', 'از حساب خود خارج شدید.');
  };

  const navItems: { id: View; label: string; icon: ReactNode }[] = [
    { id: 'feed', label: t.articles, icon: <Newspaper size={16} /> },
    { id: 'voice', label: t.voice, icon: <Headphones size={16} /> },
    { id: 'publish', label: t.publish, icon: <PenLine size={16} /> },
    ...(user?.role === 'admin'
      ? [{ id: 'admin' as View, label: t.admin, icon: <ShieldCheck size={16} /> }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900 transition-colors dark:bg-[#0a0a0b] dark:text-zinc-50">
      <div className="scroll-progress" style={{ width: `${scrollPct}%` }} aria-hidden="true" />
      {/* navbar */}
      <header className={`nav-shell sticky top-0 z-40 border-b border-zinc-200/70 bg-white/85 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-[#0a0a0b]/85 ${scrolled ? 'nav-scrolled' : ''}`}>
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
          <button onClick={() => setView('feed')} className="group flex shrink-0 items-center gap-2.5" aria-label="کربن — صفحه اصلی">
            <span className="logo-hover inline-block"><CarbonLogo size={38} /></span>
            <span className="text-start leading-tight">
              <span className="block text-[15px] font-black tracking-wide">
                CARBON <span className="text-[#FF4D00]">·</span> کربن
              </span>
              <span className="hidden text-[10px] font-bold text-zinc-400 sm:block">گیمینگ · فوتبال · ویس زنده</span>
            </span>
          </button>

          <nav className="mx-auto hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`chip-lift inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-extrabold ${
                  view === item.id
                    ? 'chip-pop bg-[#FF4D00] text-white shadow-lg shadow-[#FF4D00]/35'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-[#FF4D00] dark:text-zinc-300 dark:hover:bg-zinc-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>

          <div className="ms-auto flex shrink-0 items-center gap-2 md:ms-0">
            <div className="relative">
              <Globe size={14} className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
                aria-label="زبان / Language"
                className="appearance-none rounded-full border border-zinc-300 bg-transparent py-1.5 pe-3 ps-8 text-xs font-extrabold outline-none transition hover:border-[#FF4D00] dark:border-zinc-700 dark:[&>option]:bg-zinc-900"
              >
                <option value="fa">فارسی</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
                <option value="tr">Türkçe</option>
              </select>
            </div>
            <button
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'حالت روشن' : 'حالت تیره'}
              className="chip-lift flex h-9 w-9 items-center justify-center rounded-full border border-zinc-300 text-zinc-600 hover:border-[#FF4D00] hover:text-[#FF4D00] dark:border-zinc-700 dark:text-zinc-300"
            >
              <span key={dark ? 'sun' : 'moon'} className="icon-swap inline-flex">{dark ? <Sun size={16} /> : <Moon size={16} />}</span>
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-2 rounded-full bg-zinc-100 py-1.5 pe-3 ps-1.5 text-xs font-extrabold dark:bg-zinc-900 sm:inline-flex">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF4D00] text-[11px] font-black text-white">
                    {user.name.slice(0, 1)}
                  </span>
                  <span className="max-w-28 truncate">{user.name}</span>
                  {user.role === 'admin' && <Crown size={13} className="text-amber-500" />}
                </span>
                <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-3.5 py-2 text-xs font-extrabold transition hover:border-red-400 hover:text-red-500 dark:border-zinc-700">
                  <LogOut size={14} /> {t.logout}
                </button>
              </div>
            ) : (
              <button onClick={() => setAuthOpen(true)} className={`${primaryBtn} !rounded-full !px-4 !py-2 !text-xs`}>
                <UserIcon size={14} /> {t.login}
              </button>
            )}
          </div>
        </div>

        {/* mobile nav */}
        <nav className="flex items-center gap-1 overflow-x-auto px-4 pb-2.5 md:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`chip-lift inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                view === item.id
                  ? 'chip-pop bg-[#FF4D00] text-white shadow-lg shadow-[#FF4D00]/35'
                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main key={view} className="view-enter">
        {view === 'feed' && (
          <FeedView
            t={t}
            user={user}
            onOpenArticle={(a) => setOpenArticleId(a.id)}
            onGoVoice={() => setView('voice')}
            onGoPublish={() => setView('publish')}
            onNeedLogin={() => setAuthOpen(true)}
            toast={toast}
            refreshSignal={feedRefresh}
          />
        )}
        {view === 'voice' && (
          <VoiceView t={t} user={user} onNeedLogin={() => setAuthOpen(true)} toast={toast} />
        )}
        {view === 'publish' && (
          <PublishView
            t={t}
            user={user}
            editing={editing}
            onNeedLogin={() => setAuthOpen(true)}
            onDone={() => {
              setEditing(null);
              setView('feed');
              setFeedRefresh((n) => n + 1);
            }}
            onCancelEdit={() => {
              setEditing(null);
              setView('feed');
            }}
            toast={toast}
          />
        )}
        {view === 'admin' && (
          <AdminView
            t={t}
            user={user}
            onNeedLogin={() => setAuthOpen(true)}
            onOpenArticle={(a) => setOpenArticleId(a.id)}
            toast={toast}
          />
        )}
      </main>

      <div className="gradient-line" aria-hidden="true" />
      <footer className="py-8">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-4 px-4 sm:px-6">
          <span className="flex items-center gap-2.5">
            <span className="logo-hover inline-block"><CarbonLogo size={30} /></span>
            <span className="text-sm font-black">CARBON · کربن</span>
          </span>
          <p className="text-xs leading-6 text-zinc-500 dark:text-zinc-400">
            رسانه مستقل گیمینگ، فوتبال و فناوری — مقاله‌ها و اتاق‌های ویس برای همه بازدیدکنندگان.
          </p>
          <button
            type="button"
            className="ms-auto text-[11px] font-bold text-zinc-400 underline-offset-4 hover:text-[#FF4D00] hover:underline"
            onClick={() => { setServerDraft(getApiBase() || DEFAULT_API_BASE); setServerOpen(true); }}
          >
            تنظیم سرور
          </button>
          <span className="text-[11px] font-bold text-zinc-400">© {new Date().getFullYear()} Carbon Media</span>
        </div>
      </footer>

      {serverOpen && (
        <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="modal-panel w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-lg font-black">تنظیم سرور کربن</h2>
            <p className="mt-2 text-sm leading-7 text-zinc-500 dark:text-zinc-400">
              آدرس سروری که اپ به آن وصل می‌شود. اگر دامنه کربن عوض شد، آدرس جدید را اینجا وارد کنید؛ نیازی به نصب دوباره اپ نیست.
            </p>
            <input
              className="mt-4 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-left text-sm text-zinc-900 outline-none focus:border-[#FF4D00] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              dir="ltr"
              value={serverDraft}
              onChange={(e) => setServerDraft(e.target.value)}
              placeholder={DEFAULT_API_BASE}
            />
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-xl bg-[#FF4D00] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#e64500]"
                onClick={() => { setApiBase(serverDraft); setServerOpen(false); window.location.reload(); }}
              >
                ذخیره و اتصال دوباره
              </button>
              <button
                type="button"
                className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-bold dark:border-zinc-700"
                onClick={() => { setApiBase(null); setServerOpen(false); window.location.reload(); }}
              >
                بازگشت به پیش‌فرض
              </button>
              <button
                type="button"
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-zinc-500"
                onClick={() => setServerOpen(false)}
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
          onAuthed={(u) => {
            setUser(u);
            setFeedRefresh((n) => n + 1);
            toast('success', `خوش آمدید، ${u.name}!`);
            if (u.role === 'admin') setView('admin');
          }}
        />
      )}

      {openArticleId && (
        <ArticleReader
          articleId={openArticleId}
          t={t}
          user={user}
          onClose={() => setOpenArticleId(null)}
          onNeedLogin={() => setAuthOpen(true)}
          onEdit={(a) => {
            setEditing(a);
            setOpenArticleId(null);
            setView('publish');
          }}
          onChanged={() => setFeedRefresh((n) => n + 1)}
          toast={toast}
        />
      )}

      {scrolled && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="بازگشت به بالای صفحه"
          className="btn-glow to-top-in fixed bottom-5 end-5 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-[#FF4D00] text-white shadow-xl shadow-[#FF4D00]/35"
        >
          <ChevronDown size={20} className="rotate-180" />
        </button>
      )}

      {/* toasts */}
      <div className="pointer-events-none fixed bottom-5 start-1/2 z-[60] flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4 rtl:translate-x-1/2">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`toast-in pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl px-4 py-3 text-[13px] font-extrabold leading-6 text-white shadow-2xl ${
              item.kind === 'error' ? 'bg-red-600' : 'bg-emerald-600'
            }`}
          >
            {item.kind === 'error' ? <Ban size={16} className="mt-0.5 shrink-0" /> : <Check size={16} className="mt-0.5 shrink-0" />}
            <span className="flex-1">{item.text}</span>
            <button
              onClick={() => setToasts((ts) => ts.filter((x) => x.id !== item.id))}
              aria-label="بستن پیام"
              className="shrink-0 rounded-full p-0.5 transition hover:bg-white/20"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
