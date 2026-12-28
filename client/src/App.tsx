import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import BrandLogo from "./components/BrandLogo";
import AdminLoginModal from "./components/AdminLoginModal";
import AdminPortal from "./components/AdminPortal";
import { api, resolveImageUrl, apiUrl, getToken } from "./lib/api";
import type { Category, Product } from "./lib/api";

/* ---------------- helpers ---------------- */

function loadIdList(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((n): n is number => typeof n === "number")
      : [];
  } catch {
    return [];
  }
}

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            obs.disconnect();
          }
        });
      },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function useCountUp(target: number, duration = 1400) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!target) {
      setValue(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

const MARQUEE_ITEMS = [
  "Verified Jumia Links",
  "Curated Picks",
  "Zero Hidden Fees",
  "Fast Redirects",
  "Hand-picked Deals",
  "Secure Partner Checkout",
];

/* ---------------- app ---------------- */

export default function App() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<number | "all">("all");

  const [loginOpen, setLoginOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => Boolean(getToken()));

  const [savedIds, setSavedIds] = useState<number[]>(() =>
    loadIdList("efind_saved_products")
  );
  const [recentIds, setRecentIds] = useState<number[]>(() =>
    loadIdList("efind_recent_products")
  );
  const [savedOnly, setSavedOnly] = useState(false);

  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const [cats, prods] = await Promise.all([
          api.getCategories(),
          api.getAllProducts(),
        ]);
        setCategories(cats);
        setAllProducts(prods);
      } catch (e: any) {
        console.error(e);
        setLoadError(e?.message || "Failed to load data from server");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      const y = window.scrollY;
      setScrollProgress(total > 0 ? (y / total) * 100 : 0);
      setScrolled(y > 8);
      setShowTop(y > 600);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (savedIds.length === 0 && savedOnly) setSavedOnly(false);
  }, [savedIds, savedOnly]);

  const selectedCategory = useMemo(
    () =>
      activeCategoryId === "all"
        ? null
        : categories.find((c) => c.id === activeCategoryId) ?? null,
    [categories, activeCategoryId]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProducts.filter((p) => {
      const matchCat =
        activeCategoryId === "all" || p.category_id === activeCategoryId;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (categories.find((c) => c.id === p.category_id)?.name || "")
          .toLowerCase()
          .includes(q);
      const matchSaved = !savedOnly || savedIds.includes(p.id);
      return matchCat && matchSearch && matchSaved;
    });
  }, [allProducts, categories, search, activeCategoryId, savedOnly, savedIds]);

  const recentProducts = useMemo(
    () =>
      recentIds
        .map((id) => allProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 8),
    [recentIds, allProducts]
  );

  const totalClicks = useMemo(
    () =>
      categories.reduce((sum, c) => sum + (c.clicks || 0), 0) +
      allProducts.reduce((sum, p) => sum + (p.clicks || 0), 0),
    [categories, allProducts]
  );

  const productCount = useCountUp(allProducts.length);
  const categoryCount = useCountUp(categories.length);
  const clicksCount = useCountUp(totalClicks);

  const selectCategory = useCallback((id: number | "all") => {
    setActiveCategoryId(id);
    requestAnimationFrame(() => {
      document
        .getElementById("deals")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  const toggleSaved = useCallback(
    (productId: number) => {
      setSavedIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists
          ? prev.filter((id) => id !== productId)
          : [productId, ...prev];
        try {
          localStorage.setItem("efind_saved_products", JSON.stringify(next));
        } catch {}
        showToast(exists ? "Removed from wishlist" : "Saved to wishlist ❤️");
        return next;
      });
    },
    [showToast]
  );

  const recordRecent = useCallback((productId: number) => {
    setRecentIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(
        0,
        8
      );
      try {
        localStorage.setItem("efind_recent_products", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  if (isAdmin) {
    return (
      <AdminPortal
        onLogout={() => setIsAdmin(false)}
        onExitToSite={() => setIsAdmin(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* SCROLL PROGRESS */}
      <div className="fixed left-0 top-0 z-50 h-[3px] w-full bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-[#4DA3FF] via-[#0A6CFF] to-[#061A40] transition-[width] duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* HEADER */}
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-300 ${
          scrolled
            ? "border-slate-200 bg-white/95 shadow-[0_8px_30px_-12px_rgba(6,26,64,0.25)] backdrop-blur-xl"
            : "border-transparent bg-white/70 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <BrandLogo
            size="md"
            onClick={() => {
              if (!isAdmin) setLoginOpen(true);
            }}
          />

          <nav className="hidden items-center gap-7 md:flex">
            <a
              href="#categories"
              className="nav-link text-sm font-bold text-slate-600 transition hover:text-[#0A6CFF]"
            >
              Categories
            </a>
            <a
              href="#deals"
              className="nav-link text-sm font-bold text-slate-600 transition hover:text-[#0A6CFF]"
            >
              Top Picks
            </a>
            <a
              href="#how-it-works"
              className="nav-link text-sm font-bold text-slate-600 transition hover:text-[#0A6CFF]"
            >
              How It Works
            </a>
            <a
              href="#deals"
              className="rounded-full bg-gradient-to-r from-[#0A6CFF] to-[#061A40] px-5 py-2.5 text-sm font-bold text-white shadow-glow transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              Shop Deals
            </a>
          </nav>

          <a
            href="#deals"
            className="rounded-full bg-gradient-to-r from-[#0A6CFF] to-[#061A40] px-4 py-2 text-xs font-bold text-white shadow-sm md:hidden"
          >
            Deals
          </a>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#061A40] via-[#0B2A6B] to-[#0A6CFF] px-4 py-14 text-white sm:py-20">
        {/* decorative dots + orbs */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] bg-[length:26px_26px]" />
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#4DA3FF]/25 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute -left-20 bottom-0 h-80 w-80 rounded-full bg-white/10 blur-3xl animate-float" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-blue-100 backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-emerald-400" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Verified Jumia & Partner Deals
            </div>

            <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Discover.
              <br />
              <span className="bg-gradient-to-r from-[#4DA3FF] via-white to-[#4DA3FF] bg-[length:200%_100%] bg-clip-text text-transparent animate-gradient-x">
                Shop Smarter.
              </span>
            </h1>

            <p className="mt-4 max-w-lg text-base text-blue-100 sm:text-lg">
              Hand-picked kitchen appliances, computer accessories, and electronics
              gadgets — curated in one clean storefront. Click any deal to shop
              directly on Jumia with confidence.
            </p>

            {/* Search */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  🔍
                </span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products or categories..."
                  className="w-full rounded-2xl border border-white/20 bg-white py-3.5 pl-10 pr-10 text-sm text-slate-900 shadow-lg outline-none placeholder:text-slate-400 focus:ring-4 focus:ring-[#4DA3FF]/40"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    ✕
                  </button>
                )}
              </div>
              <a
                href="#deals"
                className="rounded-2xl bg-white px-6 py-3.5 text-center text-sm font-black text-[#061A40] shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-50 hover:shadow-card-hover"
              >
                Find Deals
              </a>
            </div>

            <div className="mt-6 flex flex-wrap gap-4 text-xs font-semibold text-blue-100">
              <span className="flex items-center gap-1.5">
                <span className="text-emerald-400">✔</span> Curated Listings
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-emerald-400">✔</span> Direct Partner Links
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-emerald-400">✔</span> Zero Hidden Fees
              </span>
            </div>

            {/* Animated stats */}
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {[
                { label: "Curated Listings", value: productCount },
                { label: "Categories", value: categoryCount },
                { label: "Shopper Clicks", value: clicksCount },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur transition hover:bg-white/15"
                >
                  <p className="text-2xl font-black text-white">{s.value}</p>
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-200">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Hero right panel */}
          <div className="relative hidden md:block animate-fade-up">
            <div className="absolute -left-8 top-6 z-10 animate-float rounded-2xl bg-white px-4 py-3 shadow-card">
              <p className="text-xs font-black text-[#061A40]">🔥 Hot Deals</p>
              <p className="text-[10px] text-slate-500">Updated daily</p>
            </div>
            <div className="absolute -right-6 top-24 z-10 animate-float-slow rounded-2xl bg-white px-4 py-3 shadow-card">
              <p className="text-xs font-black text-[#061A40]">⚡ Fast Redirect</p>
              <p className="text-[10px] text-slate-500">Straight to Jumia</p>
            </div>
            <div
              className="absolute -bottom-5 left-10 z-10 animate-float rounded-2xl bg-white px-4 py-3 shadow-card"
              style={{ animationDelay: "1.2s" }}
            >
              <p className="text-xs font-black text-[#061A40]">❤️ Wishlist</p>
              <p className="text-[10px] text-slate-500">Save your picks</p>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur-md">
              <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
                Browse top categories
              </p>
              <div className="mt-4 space-y-3">
                {categories.slice(0, 4).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => selectCategory(cat.id)}
                    className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3.5 text-left text-slate-900 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    <div>
                      <p className="text-sm font-black text-[#061A40]">{cat.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {cat.product_count} item{cat.product_count === 1 ? "" : "s"} ·{" "}
                        {cat.clicks} clicks
                      </p>
                    </div>
                    <span className="font-black text-[#0A6CFF]">→</span>
                  </button>
                ))}
                {categories.length === 0 && (
                  <p className="text-sm text-blue-100">Loading categories...</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST MARQUEE */}
      <div className="relative overflow-hidden border-y border-slate-200 bg-white py-3">
        <div className="flex w-max animate-marquee items-center gap-10 whitespace-nowrap px-4 text-[11px] font-black uppercase tracking-widest text-slate-500">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span key={`${item}-${i}`} className="flex items-center gap-3">
              <span className="text-[#0A6CFF]">✦</span>
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* CATEGORY NAVIGATION TABS */}
      <section id="categories" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-12 sm:pt-16">
        <Reveal className="text-center">
          <p className="text-xs font-black uppercase tracking-widest text-[#0A6CFF]">
            Explore Categories
          </p>
          <h2 className="mt-1 text-2xl font-black text-[#061A40] sm:text-3xl">
            Shop by Category
          </h2>
        </Reveal>

        {loadError && (
          <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="mt-6 flex justify-center gap-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-10 w-32 rounded-full" />
            ))}
          </div>
        ) : (
          <div className="no-scrollbar mt-6 flex gap-2.5 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => selectCategory("all")}
              className={`shrink-0 rounded-full border px-5 py-2.5 text-sm font-bold whitespace-nowrap transition-all duration-300 ${
                activeCategoryId === "all"
                  ? "scale-[1.03] border-transparent bg-gradient-to-r from-[#061A40] to-[#0A6CFF] text-white shadow-glow"
                  : "border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-[#0A6CFF] hover:text-[#0A6CFF] hover:shadow-md"
              }`}
            >
              All Products
            </button>

            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.id)}
                className={`shrink-0 rounded-full border px-5 py-2.5 text-sm font-bold whitespace-nowrap transition-all duration-300 ${
                  activeCategoryId === cat.id
                    ? "scale-[1.03] border-transparent bg-gradient-to-r from-[#061A40] to-[#0A6CFF] text-white shadow-glow"
                    : "border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-[#0A6CFF] hover:text-[#0A6CFF] hover:shadow-md"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* PRODUCTS / DEALS */}
      <section
        id="deals"
        className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:py-16"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-[#0A6CFF]">
              E-Find Picks
            </p>
            <h2 className="mt-1 text-2xl font-black text-[#061A40] sm:text-3xl">
              {selectedCategory ? selectedCategory.name : "Trending Products"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {selectedCategory && (
              <p className="text-xs font-bold text-slate-500">
                {selectedCategory.product_count} listed item
                {selectedCategory.product_count === 1 ? "" : "s"} ·{" "}
                {selectedCategory.clicks} clicks
              </p>
            )}

            {savedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-all duration-300 ${
                  savedOnly
                    ? "border-transparent bg-rose-500 text-white shadow-md"
                    : "border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-600"
                }`}
              >
                ❤️ Saved ({savedIds.length})
              </button>
            )}
          </div>
        </div>

        {/* VIEW OTHER PRODUCTS — first thing inside selected category */}
        {selectedCategory && selectedCategory.other_products_link && (
          <div className="mt-6 overflow-hidden rounded-3xl border-2 border-[#0A6CFF]/20 bg-gradient-to-r from-[#EAF3FF] via-white to-[#EAF3FF] bg-[length:200%_100%] p-5 shadow-sm animate-gradient-x sm:p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-[#0A6CFF]">
                  More from {selectedCategory.name}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Browse the full collection directly on Jumia.
                </p>
              </div>
              <a
                href={apiUrl(`/api/out/category/${selectedCategory.id}`)}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0A6CFF] px-5 py-3 text-sm font-black text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-glow"
              >
                View other products available
                <span className="transition-transform duration-300 group-hover:translate-x-1">
                  →
                </span>
              </a>
            </div>
          </div>
        )}

        {/* RECENTLY VIEWED */}
        {recentProducts.length > 0 && !savedOnly && (
          <div className="mt-8">
            <p className="text-xs font-black uppercase tracking-widest text-slate-400">
              Recently viewed
            </p>
            <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-2">
              {recentProducts.map((p) => (
                <a
                  key={p.id}
                  href={apiUrl(`/api/out/product/${p.id}`)}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  onClick={() => recordRecent(p.id)}
                  className="group w-40 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-card"
                >
                  <div className="h-20 overflow-hidden bg-slate-100">
                    <img
                      src={resolveImageUrl(p.image_url)}
                      alt={p.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                    />
                  </div>
                  <p className="line-clamp-2 p-2.5 text-[11px] font-bold text-[#061A40]">
                    {p.name}
                  </p>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* LOADING SKELETONS */}
        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="overflow-hidden rounded-3xl border border-slate-200 bg-white"
              >
                <div className="skeleton aspect-[4/3] w-full" />
                <div className="space-y-3 p-5">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                  <div className="skeleton h-9 w-full rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-4xl">🛍️</p>
            <p className="mt-3 text-lg font-black text-[#061A40]">
              {savedOnly
                ? "No saved products yet"
                : "No individual products match yet"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              {savedOnly
                ? "Tap the heart on any product card to save it here for later."
                : selectedCategory?.other_products_link
                ? 'Use the "View other products available" button above to browse the full Jumia collection.'
                : "Try clearing the search or choosing another category."}
            </p>
            {savedOnly && (
              <button
                type="button"
                onClick={() => setSavedOnly(false)}
                className="mt-5 rounded-xl bg-[#061A40] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0B2A6B]"
              >
                Show all products
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product, index) => {
              const category = categories.find(
                (c) => c.id === product.category_id
              );
              const saved = savedIds.includes(product.id);

              return (
                <Reveal key={product.id} delay={(index % 3) * 90}>
                  <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card transition-all duration-300 hover:-translate-y-2 hover:border-[#0A6CFF]/30 hover:shadow-card-hover">
                    <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                      <img
                        src={resolveImageUrl(product.image_url)}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061A40]/50 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                      <span className="absolute left-3 top-3 rounded-full bg-[#061A40]/90 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
                        {category?.name || "Deal"}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleSaved(product.id)}
                        aria-label={
                          saved ? "Remove from wishlist" : "Save to wishlist"
                        }
                        className={`absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full shadow transition-all duration-200 ${
                          saved
                            ? "scale-110 bg-rose-500 text-white shadow-lg"
                            : "bg-white/90 text-slate-500 backdrop-blur hover:scale-110 hover:text-rose-500"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="h-4.5 w-4.5"
                          width="18"
                          height="18"
                          fill={saved ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                        </svg>
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="line-clamp-2 text-base font-black text-[#061A40]">
                        {product.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Verified partner deal · {product.clicks} shopper clicks
                      </p>

                      <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Available on Jumia
                        </span>
                        <a
                          href={apiUrl(`/api/out/product/${product.id}`)}
                          target="_blank"
                          rel="sponsored noopener noreferrer"
                          onClick={() => recordRecent(product.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A6CFF] px-4 py-2.5 text-xs font-black text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-glow"
                        >
                          View Deal
                          <span className="transition-transform duration-300 group-hover:translate-x-0.5">
                            →
                          </span>
                        </a>
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-20 bg-[#061A40] px-4 py-16 text-white">
        <div className="mx-auto max-w-6xl">
          <Reveal className="text-center">
            <p className="text-xs font-black uppercase tracking-widest text-[#4DA3FF]">
              Simple & Transparent
            </p>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">
              How E-Find Works
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: "🧭",
                title: "Browse Curated Categories",
                desc: "Pick a category like Kitchen Appliances, Computer Accessories, or Gadgets.",
              },
              {
                step: "02",
                icon: "🖱️",
                title: "Click a Product or Category Button",
                desc: "Choose an individual product card or tap 'View other products available'.",
              },
              {
                step: "03",
                icon: "🔒",
                title: "Checkout Securely on Jumia",
                desc: "You are redirected to the official Jumia product/collection page to complete your purchase.",
              },
            ].map((item, i) => (
              <Reveal key={item.step} delay={i * 120}>
                <div className="group h-full rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-[#4DA3FF]/40 hover:bg-white/10">
                  <div className="flex items-center justify-between">
                    <span className="bg-gradient-to-r from-[#4DA3FF] to-white bg-clip-text text-3xl font-black text-transparent">
                      {item.step}
                    </span>
                    <span className="text-2xl transition-transform duration-300 group-hover:scale-125">
                      {item.icon}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-black">{item.title}</h3>
                  <p className="mt-2 text-sm text-blue-100">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white px-4 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <BrandLogo
                size="sm"
                onClick={() => {
                  if (!isAdmin) setLoginOpen(true);
                }}
              />
              <p className="mt-3 max-w-xs text-sm text-slate-500">
                Curated deals from trusted partners. Discover, compare and shop
                smarter with E-Find.
              </p>
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                Explore
              </p>
              <ul className="mt-3 space-y-2 text-sm font-bold text-slate-600">
                <li>
                  <a href="#categories" className="transition hover:text-[#0A6CFF]">
                    Categories
                  </a>
                </li>
                <li>
                  <a href="#deals" className="transition hover:text-[#0A6CFF]">
                    Top Picks
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition hover:text-[#0A6CFF]">
                    How It Works
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                Categories
              </p>
              <ul className="mt-3 space-y-2 text-sm font-bold text-slate-600">
                {categories.slice(0, 5).map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => selectCategory(cat.id)}
                      className="text-left transition hover:text-[#0A6CFF]"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-200 pt-6">
            <p className="text-center text-xs text-slate-500 sm:text-left">
              <strong>Affiliate Disclosure:</strong> E-Find lists curated products
              and may earn a commission when you purchase through partner links
              (including Jumia/JForce). Prices and availability are determined by
              the partner store.
            </p>
            <p className="mt-3 text-center text-xs text-slate-400 sm:text-left">
              © {new Date().getFullYear()} E-Find — Discover. Shop Smarter.
            </p>
          </div>
        </div>
      </footer>

      {/* BACK TO TOP */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Back to top"
        className={`fixed bottom-6 right-6 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-[#061A40] text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:bg-[#0A6CFF] hover:shadow-glow ${
          showTop
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        ↑
      </button>

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-slide-up rounded-full bg-[#061A40] px-5 py-2.5 text-sm font-semibold text-white shadow-2xl">
          {toast}
        </div>
      )}

      <AdminLoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => {
          setLoginOpen(false);
          setIsAdmin(true);
        }}
      />
    </div>
  );
}