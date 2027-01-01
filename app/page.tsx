"use client";
import { Directory } from "@/components/directory";
import { Assistant } from "@/components/assistant";
import { matches } from "@/lib/assistant";
import React, { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  MapPin,
  Globe2,
  ChevronDown,
  ChevronRight,
  Camera,
  ScanLine,
  House,
  UserRound,
  ClipboardList,
  Menu,
  X,
  Heart,
  Store,
  Mic,
  Volume2,
  LocateFixed,
  Map as MapIcon,
  ShieldCheck,
  Wrench,
  Sun,
  SlidersHorizontal,
  PackageCheck,
  Leaf,
  Phone,
  Check,
  ScanBarcode,
  ArrowLeft,
  Bell,
  Navigation,
} from "lucide-react";
import { motion } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import Fuse from "fuse.js";
import {
  api,
  sb,
  money,
  km,
  categories,
  photos,
  words,
  localities,
  normalize,
  fields,
  photo,
  date,
  rating,
  synonyms,
  upload,
  Part,
  Offer,
  Catalog,
  Row,
  Shop,
  Tech,
} from "@/lib/client";
import { Button as B } from "@/components/ui/button";
import { MapView, Barcode } from "@/components/graphics";
import { Account, ProfileForm } from "@/components/account";
import { Workspace } from "@/components/workspace";
const empty: Catalog = {
  parts: [],
  offers: [],
  dealers: [],
  techs: [],
  plans: { Basic: 499, Professional: 999, Distributor: 2499 },
};
const policy: Record<string, string> = {
  Privacy:
    "We use your account and pickup details to fulfil requests. GPS is optional. Shop locations are public. Shared images may be sent to the configured vision provider or assigned technician. Keep IDs out of part photos. Clear browser storage to remove saved browsing history.",
  Terms:
    "Pilot service for sourcing equipment. A technician or manufacturer should confirm fit before purchase. Shop owners are responsible for accurate stock and product information.",
  "Cancellation & refunds":
    "Cancel uncollected reservations in Pickups. No online payment is collected for parts. Arrange returns and refunds directly with the shop. Billing runs in test mode only.",
};
const faqs = [
  [
    "How do I know a part fits?",
    "Look for the exact model and evidence in the compatibility section. Ask a technician when the model or dimensions differ.",
  ],
  [
    "Can I reserve without paying online?",
    "Yes. Ask the shop to physically check the item. Wait for a ready notification, then pay the shop directly.",
  ],
  [
    "What if my part is missing?",
    "Try a photo of the label, search by part number or send a technician a review request.",
  ],
  [
    "Is AgriSpare free for farmers?",
    "Search and pickup requests are free. Shops set part prices and technicians quote separately.",
  ],
];
export default function Page() {
  const [cat, setCat] = useState(empty),
    [dash, setDash] = useState<Row>({}),
    [page, setPage] = useState("home"),
    [modal, setModal] = useState(""),
    [lang, L] = useState(0),
    [place, P] = useState<{
      name: string;
      a: number | null;
      b: number | null;
      pin?: string;
    }>({ name: "Udaipur", a: 24.5854, b: 73.7125 }),
    [q, Q] = useState(""),
    [typing, T] = useState(false),
    [catFilter, F] = useState(""),
    [f, setF] = useState<Row>({}),
    [partId, select] = useState(""),
    [chosen, C] = useState(""),
    [role, R] = useState("farmer"),
    [tech, H] = useState<Tech>(),
    [scan, S] = useState<Row>(),
    [files, U] = useState<File[]>([]),
    [toast, M] = useState(""),
    [busy, D] = useState(false),
    [loading, W] = useState(true),
    [offline, O] = useState(false),
    [low, G] = useState(false),
    [recent, V] = useState<string[]>([]),
    [failure, E] = useState(""),
    [tab, A] = useState("Overview"),
    [logged, I] = useState(false);

  const tr = (...x: string[]) => x[lang] || x[0];
  const me = dash.me;
  const part = cat.parts.find((x) => x.id === partId);
  const dealer = (id: string) => cat.dealers.find((x) => x.owner === id);
  const shops = (id: string) =>
    cat.offers.filter((o) => o.part === id).sort((a, b) => a.price - b.price);
  const offer = cat.offers.find((x) => x.id === chosen);
  const info = (e: unknown) =>
    M(e instanceof Error ? e.message : "Please try again");
  async function task(fn: () => Promise<void>) {
    if (busy) return;
    D(true);
    try {
      await fn();
    } catch (e) {
      info(e);
    } finally {
      D(false);
    }
  }
  const refresh = React.useCallback(
    async function refresh() {
      try {
        const next = normalize(
          await api("catalog", { a: place.a, b: place.b }),
        );
        setCat(next);
        E("");
        localStorage.setItem(
          (sb ? "cloud-" : "demo-") + place.name,
          JSON.stringify(next),
        );
      } catch (e) {
        const cached = localStorage.getItem(
          (sb ? "cloud-" : "demo-") + place.name,
        );
        if (cached) {
          setCat(JSON.parse(cached));
          E("Saved catalogue • availability may have changed");
        } else E(e instanceof Error ? e.message : "Catalogue unavailable");
      } finally {
        W(false);
      }
    },
    [place],
  );
  async function account() {
    const session = await api("session");
    I(!!session.uid);
    if (session.uid) {
      const a = await api("dashboard");
      setDash(a);
      if (!a.me) setModal("onboard");
    } else setDash({});
  }
  useEffect(() => {
    L(Number(localStorage.lang) || 0);
    G(localStorage.light === "1");
    V(JSON.parse(localStorage.recent || "[]"));
    const sync = () => O(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const onhash = () => {
      const [p, id] = location.hash.slice(1).split("/");
      if (p === "part") select(id);
      if (["part", "home", "search", "tech", "account"].includes(p || "home")) {
        setPage(p || "home");
        window.scrollTo(0, 0);
      }
    };
    onhash();
    window.addEventListener("hashchange", onhash);
    const a = sb?.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setModal("reset");
      setTimeout(() => account().catch(info), 0);
    });
    if (!sb) account().catch(info);
    return () => {
      a?.data.subscription.unsubscribe();
      window.removeEventListener("hashchange", onhash);
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = ["en", "hi", "bn"][lang];
    localStorage.setItem("lang", String(lang));
  }, [lang]);
  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden && navigator.onLine) {
        refresh();
        if (logged) account().catch(info);
      }
    }, 45000);
    return () => clearInterval(timer);
  }, [refresh, logged]);
  useEffect(() => {
    if (!sb || !me?.id) return;
    const channel = sb
      .channel("alerts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "agri",
          table: "notifications",
          filter: "owner=eq." + me.id,
        },
        () => account().catch(info),
      )
      .subscribe();
    return () => {
      void sb!.removeChannel(channel);
    };
  }, [me?.id]);
  useEffect(() => {
    if (toast) {
      const a = setTimeout(() => M(""), 4800);
      return () => clearTimeout(a);
    }
  }, [toast]);
  function go(p: string) {
    setModal("");
    T(false);
    history.pushState(null, "", "#" + p);
    setPage(p.split("/")[0]);
    window.scrollTo(0, 0);
  }
  function login(job = "farmer", signup = false) {
    R(job);
    setModal(signup ? "signup" : "login");
  }
  function guard(fn: () => void) {
    if (!me) {
      if (logged) setModal("onboard");
      else login();
    } else fn();
  }
  function board(t = "Overview") {
    guard(() => {
      A(t);
      go("account");
    });
  }
  function find(value = "", category = "") {
    Q(value);
    F(category);
    setF({});
    go("search");
  }
  function show(p: Part) {
    select(p.id);
    const r = [p.id, ...recent.filter((x) => x !== p.id)].slice(0, 8);
    V(r);
    localStorage.setItem("recent", JSON.stringify(r));
    go("part/" + p.id);
  }
  function jump(id: string) {
    go("home");
    setTimeout(
      () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }),
      70,
    );
  }
  function register() {
    if (!me) login("dealer", true);
    else if (me.role === "dealer" || me.role === "distributor")
      board("Inventory");
    else
      M(
        "Use a separate business account. Sign out and choose Become a dealer.",
      );
  }
  function camera() {
    S(undefined);
    U([]);
    setModal("photo");
  }
  function update(
    op: string,
    payload: Row = {},
    msg = "Saved",
    after?: () => void,
  ) {
    guard(() =>
      task(async () => {
        const body = { ...payload };
        for (const k of ["photo", "document"])
          if (body[k] instanceof File) {
            if (body[k].size) body[k] = await upload(body[k]);
            else delete body[k];
          }
        await api(op, body);
        setModal("");
        M(msg);
        await Promise.all([account(), refresh()]);
        after?.();
      }),
    );
  }
  function save(p: Part) {
    update(
      "save",
      { id: p.id },
      dash.saved?.includes(p.id) ? "Removed from saved" : "Saved to profile",
    );
  }
  function locate() {
    navigator.geolocation?.getCurrentPosition(
      (x) => {
        P({ name: "My location", a: x.coords.latitude, b: x.coords.longitude });
        setModal("");
      },
      () => M("GPS unavailable. Use your PIN code."),
    );
  }
  const voiceTitle = tr("Voice assistant", "आवाज़ सहायक", "ভয়েস সহায়ক");
  const mic = () => setModal("Voice assistant");
  const directory =
    place.name === "Udaipur" || place.pin || place.name === "My location"
      ? matches(cat.directory || [], "", "", place.pin)
      : [];
  const listings = matches(directory, q, catFilter);
  const hits = q.trim()
    ? new Fuse(cat.parts, {
        keys: ["code", "name", "category", "brand", "fits.model", "spec"],
        threshold: 0.36,
        ignoreLocation: true,
      })
        .search(synonyms(q))
        .map((r) => r.item)
    : cat.parts;
  const filtered = (p: Part) =>
    shops(p.id).filter(
      (o) =>
        (!place.pin || dealer(o.dealer)?.pin === place.pin) &&
        (!f.radius || (o.distance != null && o.distance <= +f.radius)) &&
        (!f.max || o.price <= +f.max) &&
        (!f.stock || o.available > 0) &&
        (!f.rating || rating(o) >= 4),
    );
  const results = hits.filter(
    (p) =>
      (!catFilter || p.category === catFilter) &&
      (!f.brand || p.brand === f.brand) &&
      (!f.model || p.fits?.some((x) => x.model === f.model)) &&
      filtered(p).length,
  );
  if (f.sort)
    results.sort(
      (a, b) =>
        Math.min(
          ...filtered(a).map((o) =>
            f.sort === "Distance" ? (o.distance ?? Infinity) : o.price,
          ),
        ) -
        Math.min(
          ...filtered(b).map((o) =>
            f.sort === "Distance" ? (o.distance ?? Infinity) : o.price,
          ),
        ),
    );
  const scanText = tr("Search by photo", "फोटो से खोजें", "ছবি দিয়ে খুঁজুন");
  const searchText = tr("Find parts", "पार्ट्स खोजें", "যন্ত্রাংশ খুঁজুন");
  const home = tr("Home", "होम", "হোম");
  const loginText = tr("Log in", "लॉग इन", "লগ ইন");
  function searchbar() {
    return (
      <div className="relative searchwrap">
        <form
          className="searchbox"
          onSubmit={(e) => {
            e.preventDefault();
            find(q);
          }}
        >
          <Search />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              T(true);
            }}
            onFocus={() => T(true)}
            onBlur={() => setTimeout(() => T(false), 180)}
            aria-label="Find a spare part"
            placeholder={tr(
              "Search part name, model or code",
              "पार्ट का नाम, मॉडल या कोड",
              "নাম, মডেল বা কোড",
            )}
          />
          <button
            type="button"
            onClick={mic}
            aria-label={voiceTitle}
            title={voiceTitle}
          >
            <Mic />
          </button>
          <B>
            {searchText}
            <ArrowRight />
          </B>
        </form>
        {typing && q && hits.length > 0 && (
          <div className="suggest">
            {hits.slice(0, 4).map((p) => (
              <button key={p.id} onClick={() => show(p)}>
                {p.name} · {p.code}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  function cards(parts: Part[], all = false) {
    return (
      <div className="gridcards">
        {parts.map((p) => {
          const list = all ? filtered(p) : shops(p.id),
            o = list[0];
          return (
            <article key={p.id} className="partcard">
              <button
                className="love"
                aria-label="Save part"
                onClick={() => save(p)}
              >
                <Heart fill={dash.saved?.includes(p.id) ? "#bb542f" : "none"} />
              </button>
              <button
                onClick={() => show(p)}
                className="block w-full text-left"
              >
                <img loading="lazy" src={photo(p)} alt={p.name} />
                <small>
                  {p.brand} · {p.code}
                </small>
                <h3>{p.name}</h3>
                {o ? (
                  <>
                    <div className="flex justify-between items-baseline">
                      <b className="text-xl">{money(o.price)}</b>
                      <small>{km(o.distance)}</small>
                    </div>
                    <p>
                      {o.available ? o.available + " available" : "Check stock"}{" "}
                      · {list.length} shops
                    </p>
                  </>
                ) : (
                  <p>Ask about availability</p>
                )}
              </button>
            </article>
          );
        })}
      </div>
    );
  }
  function shopCard(d: Shop) {
    return (
      <article className="panel" key={d.owner}>
        <Store />
        <h3>{d.shop}</h3>
        <p>
          {d.village}, {d.district} · {km(d.distance)}
          <br />
          {d.hours}
        </p>
        <div className="actions">
          {d.phone && (
            <a href={"tel:" + d.phone}>
              <Phone />
              Call
            </a>
          )}
          {d.lat != null && (
            <a
              target="_blank"
              href={
                "https://www.google.com/maps/dir/?api=1&destination=" +
                d.lat +
                "," +
                d.lng
              }
            >
              <Navigation />
              Directions
            </a>
          )}
        </div>
      </article>
    );
  }
  function techCards() {
    return (
      <div className="gridcards">
        {cat.techs.map((t) => (
          <article className="panel" key={t.owner}>
            <ShieldCheck />
            <h3>{t.name}</h3>
            <p>
              {t.expertise}
              <br />
              {t.district} · {km(t.distance)} · {money(t.fee)}
              <br />
              {t.hours} · {t.radius} km radius
            </p>
            <div className="actions">
              {["Request repair", "Check fit"].map((x) => (
                <button
                  key={x}
                  onClick={() =>
                    guard(() => {
                      H(t);
                      setModal(x);
                    })
                  }
                >
                  {x}
                </button>
              ))}
            </div>
          </article>
        ))}
        {!cat.techs.length && <p>No verified technicians listed yet.</p>}
      </div>
    );
  }
  const logo = (
    <button className="logo" onClick={() => go("home")}>
      <img src="/logo.svg" alt="" />
      AgriSpare
    </button>
  );
  const nav = (
    <>
      <button
        className={page === "home" ? "active" : ""}
        onClick={() => go("home")}
      >
        {home}
      </button>
      <button onClick={() => find()}>{searchText}</button>
      <button onClick={() => jump("how")}>
        {tr("How it works", "कैसे काम करता है", "কীভাবে কাজ করে")}
      </button>
      <button onClick={() => go("tech")}>
        {tr("Find a technician", "तकनीशियन खोजें", "মিস্ত্রি খুঁজুন")}
      </button>
      <button onClick={register}>
        {tr("Become a dealer", "डीलर बनें", "ডিলার হন")}
      </button>
    </>
  );
  const locationBtn = (
    <button onClick={() => setModal("Location")} className="location">
      <MapPin />
      {place.name}
      <ChevronDown size={15} />
    </button>
  );
  const language = (
    <button onClick={() => setModal("Language")} className="language">
      <Globe2 />
      {tr("EN", "हिं", "বা")}
      <ChevronDown size={14} />
    </button>
  );
  const caption = (
    <>
      {!sb && <small className="demo">Local demo · Fictional listings</small>}
    </>
  );
  const footerLinks = Object.keys(policy);
  const btns = (
    <>
      {me ? (
        <B onClick={() => board()}>
          <UserRound />
          {me.name.split(" ")[0]}
        </B>
      ) : (
        <B onClick={() => login()}>
          <UserRound />
          {loginText}
        </B>
      )}
    </>
  );
  return (
    <>
      <header>
        <div className="wrap head">
          {logo}
          <nav>{nav}</nav>
          <div className="tools">
            {language}
            {btns}
            <button
              className="mobile"
              aria-label="Menu"
              onClick={() => setModal("Menu")}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {(offline || failure) && (
        <div className="notice">
          {offline ? "Offline • cached stock only" : failure}{" "}
          <button onClick={refresh}>Retry</button>
        </div>
      )}
      <main>
        {page === "home" && (
          <>
            <section className={"hero " + (low ? "light" : "")}>
              <div className="land" />
              <div className="wrap heroIn">
                <motion.div
                  initial={{ opacity: 0.4, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.38 }}
                  className="heroCopy"
                >
                  <div className="over">
                    <Sun />{" "}
                    {tr(
                      "Built for Indian farms",
                      "भारतीय खेतों के लिए",
                      "ভারতীয় কৃষকদের জন্য",
                    )}
                    <span />
                  </div>
                  <h1>
                    {tr(
                      "The right agricultural",
                      "सही कृषि पार्ट्स,",
                      "কৃষির সঠিক যন্ত্রাংশ,",
                    )}
                    <br />
                    {tr("spare part,", "आपकी सोच से", "আপনার ভাবনার")}
                    <br />
                    <em>
                      {tr("closer than you think.", "भी करीब।", "চেয়েও কাছে।")}
                    </em>
                  </h1>
                  <p>
                    {tr(
                      "Identify a part, check nearby stock and reserve it for pickup at a local shop.",
                      "पार्ट पहचानें, नज़दीकी स्टॉक देखें और दुकान से लेने के लिए बुक करें।",
                      "যন্ত্রাংশ চিনুন, কাছের দোকানে খুঁজুন আর তুলে নিতে বুক করুন।",
                    )}
                  </p>
                  {searchbar()}
                  <div className="heroActions">
                    <button onClick={camera}>
                      <Camera />
                      {scanText}
                    </button>
                    <span />
                    {locationBtn}
                    <span />
                    <button className="assistantBtn" onClick={mic}>
                      <Mic />
                      {voiceTitle}
                    </button>
                  </div>
                </motion.div>
                {caption}
              </div>
            </section>
            <div className="trim" />
            <section className="wrap blockSec">
              <div className="sectionTitle">
                <h2>
                  {tr("Browse by category", "श्रेणी के अनुसार", "বিভাগ অনুযায়ী")}
                </h2>
                <button onClick={() => find()}>
                  {tr("View all parts", "सभी पार्ट्स", "সব দেখুন")}
                  <ArrowRight />
                </button>
              </div>
              <div className="cats">
                {categories.map((c, i) => (
                  <button key={c} onClick={() => find("", c)}>
                    <img src={"/part" + photos[i] + ".webp"} alt="" />
                    {words[i][lang]}
                  </button>
                ))}
              </div>
            </section>
            <section className="wrap blockSec">
              {(results.length > 0 || !directory.length) && (
                <div className="sectionTitle">
                  <h2>
                    {tr("Parts near you", "नज़दीकी पार्ट्स", "কাছাকাছি যন্ত্রাংশ")}
                  </h2>
                  {locationBtn}
                </div>
              )}
              {loading ? (
                <div className="animate-pulse bg-stone-200 h-44 rounded-xl" />
              ) : results.length ? (
                cards(results.slice(0, 4), true)
              ) : !directory.length ? (
                <p>No listings here yet. Try a different location.</p>
              ) : null}
              <Directory rows={directory} language={lang} more={() => find()} />
            </section>
            <section id="how" className="forest">
              <div className="wrap blockSec">
                <h2>{tr("How it works", "कैसे काम करता है", "কীভাবে কাজ করে")}</h2>
                <div className="grid3">
                  {[
                    [
                      Camera,
                      "Identify your part",
                      "Search the code or scan a clear photo of the label.",
                    ],
                    [
                      MapPin,
                      "Check nearby shops",
                      "Compare price, fit evidence and local availability.",
                    ],
                    [
                      PackageCheck,
                      "Reserve and collect",
                      "Get a physical stock check before you travel. Pay at pickup.",
                    ],
                  ].map(([Icon, title, text]: any, i) => (
                    <article key={title}>
                      <Icon />
                      <h3>
                        0{i + 1}　{title}
                      </h3>
                      <p>{text}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
            <section className="wrap blockSec">
              <h2>Will it fit your equipment?</h2>
              <p>
                Check across brands by exact model. An AI suggestion alone
                cannot establish mechanical fit.
              </p>
              {cat.parts.find((p) => p.fits?.length) && (
                <B
                  variant="light"
                  onClick={() => show(cat.parts.find((p) => p.fits?.length)!)}
                >
                  See a fit record <ArrowRight />
                </B>
              )}
              <h2 className="mt-10">Verified shops</h2>
              <div className="gridcards">
                {cat.dealers.slice(0, 4).map(shopCard)}
                {!cat.dealers.length && <p>No approved shops yet.</p>}
              </div>
              <h2 className="mt-9">Find a technician</h2>
              {techCards()}
            </section>
            <section className="sand" id="plans">
              <div className="wrap blockSec">
                <h2>Bring your shop online</h2>
                <p>
                  Recover missed orders through local sourcing. Experimental
                  monthly plans · Test billing only.
                </p>
                <div className="gridcards">
                  {Object.entries({ Free: 0, ...cat.plans })
                    .sort((a, b) => a[1] - b[1])
                    .map(([x, n]) => (
                      <div className="panel" key={x}>
                        <h3>{x}</h3>
                        <strong>{money(n)} / month</strong>
                        <p>
                          {
                            (
                              {
                                Free: "List parts and take requests",
                                Basic: "Pilot shop membership",
                                Professional: "Bulk inventory import",
                                Distributor: "Wholesale membership",
                              } as Row
                            )[x]
                          }
                        </p>
                      </div>
                    ))}
                </div>
                <B onClick={register}>
                  Register your shop <ArrowRight />
                </B>
              </div>
            </section>
            <section className="wrap blockSec">
              <h2>Common questions</h2>
              {faqs.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
              <div className="sectionTitle mt-10">
                <h2>Ready to find your part?</h2>
                <B onClick={() => (me ? find() : login("farmer", true))}>
                  Get started <ArrowRight />
                </B>
              </div>
            </section>
          </>
        )}
        {page !== "home" && (
          <section className="wrap blockSec sub">
            <div className="sectionTitle">
              <button onClick={() => go("home")}>
                <ArrowLeft />
                {home}
              </button>
              {caption}
              {locationBtn}
            </div>
            {page === "search" && (
              <>
                <h2>{searchText}</h2>
                <div className="actions">
                  {searchbar()}
                  <B variant="outline" onClick={camera}>
                    <Camera />
                    {scanText}
                  </B>
                  <button onClick={() => setModal("Scan barcode")}>
                    <ScanBarcode />
                    Barcode
                  </button>
                </div>
                <div className="filters">
                  <SlidersHorizontal />
                  <select
                    aria-label="Category"
                    value={catFilter}
                    onChange={(e) => F(e.target.value)}
                  >
                    <option value="">All categories</option>
                    {categories.map((x, i) => (
                      <option key={x} value={x}>
                        {words[i][lang]}
                      </option>
                    ))}
                  </select>
                  {Object.entries({
                    brand: [...new Set(cat.parts.map((x) => x.brand))],
                    model: [
                      ...new Set(
                        cat.parts.flatMap(
                          (x) => x.fits?.map((v) => v.model) || [],
                        ),
                      ),
                    ],
                    radius: ["5", "10", "25", "50", "100"],
                    sort: ["Price", "Distance"],
                  }).map(([k, v]) => (
                    <select
                      aria-label={k}
                      key={k}
                      value={f[k] || ""}
                      onChange={(e) => setF({ ...f, [k]: e.target.value })}
                    >
                      <option value="">{k}</option>
                      {v.map((x) => (
                        <option key={x} value={x}>
                          {x}
                          {k === "radius" ? " km" : ""}
                        </option>
                      ))}
                    </select>
                  ))}
                  <input
                    placeholder="Max ₹"
                    type="number"
                    min="0"
                    value={f.max || ""}
                    onChange={(e) => setF({ ...f, max: e.target.value })}
                  />
                  {["stock", "rating", "map"].map((k) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={!!f[k]}
                        onChange={() => setF({ ...f, [k]: !f[k] })}
                      />
                      {k === "stock" ? (
                        "In stock"
                      ) : k === "map" ? (
                        <>
                          <MapIcon />
                          Map
                        </>
                      ) : (
                        "4+ stars"
                      )}
                    </label>
                  ))}
                  <button onClick={() => find()}>Clear</button>
                </div>
                <p>
                  {results.length} shop inventory listings · {place.name}{" "}
                  {place.pin && "· Exact PIN only"}
                </p>
                {f.map && results.length > 0 && (
                  <MapView
                    shops={cat.dealers.filter((d) =>
                      results.some((p) =>
                        filtered(p).some((x) => x.dealer === d.owner),
                      ),
                    )}
                  />
                )}
                {cards(results, true)}
                <Directory rows={listings} language={lang} />
                {!loading && !results.length && !listings.length && (
                  <div className="panel">
                    <h3>No matching parts</h3>
                    <p>Try a shorter code or ask a technician for help.</p>
                    <B onClick={() => go("tech")}>Find a technician</B>
                  </div>
                )}
              </>
            )}
            {page === "tech" && (
              <>
                <h2>Find a technician</h2>
                <p>
                  Ask about a model or request an appointment. Confirm their
                  travel area before booking.
                </p>
                {techCards()}
              </>
            )}
            {page === "account" &&
              (me ? (
                <Workspace
                  {...{
                    dash,
                    cat,
                    tab,
                    board,
                    update,
                    task,
                    go,
                    cards,
                    recent,
                    camera,
                    find,
                    account,
                  }}
                  edit={() => setModal("Edit profile")}
                  logout={() =>
                    task(async () => {
                      if (sb) await sb.auth.signOut();
                      else await api("logout");
                      localStorage.removeItem("recent");
                      V([]);
                      setDash({});
                      I(false);
                      go("home");
                    })
                  }
                />
              ) : (
                <B onClick={() => login()}>{loginText}</B>
              ))}
            {page === "part" &&
              (part ? (
                <>
                  <button onClick={() => find(q, catFilter)}>
                    <ArrowLeft /> Back to results
                  </button>
                  <div className="detail">
                    <button
                      className="product"
                      onClick={() => setModal("Zoom")}
                    >
                      <img src={photo(part)} alt={part.name} />
                      <span>Click to enlarge</span>
                    </button>
                    <div>
                      <small>
                        {part.brand} / {part.category} / {part.code}
                      </small>
                      <h2>{part.name}</h2>
                      <p>{part.spec}</p>
                      <div className="actions">
                        <button onClick={() => save(part)}>
                          <Heart />
                          {dash.saved?.includes(part.id)
                            ? "Unsave"
                            : "Save part"}
                        </button>
                        <a
                          target="_blank"
                          href={
                            "https://wa.me/?text=" +
                            encodeURIComponent(
                              part.name +
                                " " +
                                part.code +
                                " " +
                                (typeof window !== "undefined"
                                  ? location.href
                                  : ""),
                            )
                          }
                        >
                          WhatsApp <ArrowUpRight />
                        </a>
                        <button
                          onClick={() =>
                            window.speechSynthesis?.speak(
                              new SpeechSynthesisUtterance(
                                part.name + " " + part.spec,
                              ),
                            )
                          }
                        >
                          <Volume2 />
                          Listen
                        </button>
                      </div>
                      <h3>Compatibility evidence</h3>
                      {part.fits?.map((x) => (
                        <div className="fit" key={x.model}>
                          <ShieldCheck />
                          {x.model} · {x.source} verified<p>{x.proof}</p>
                        </div>
                      )) || <p>Unverified. Ask for a model check.</p>}
                      {part.fits?.length > 0 && (
                        <p>
                          Compatibility applies to the listed equipment model
                          only. Related parts may serve different functions.
                        </p>
                      )}
                      <p>
                        Installation ·{" "}
                        {part.instructions || "Consult an installer"}
                        <br />
                        Warranty · {part.warranty || "Check with shop"}
                      </p>
                      <button onClick={() => go("tech")}>
                        <Wrench />
                        Ask a technician
                      </button>
                    </div>
                  </div>
                  <h2>Compare shops</h2>
                  <div className="grid3">
                    {shops(part.id).map((o) => {
                      const d = dealer(o.dealer)!;
                      return (
                        <article key={o.id} className="panel">
                          <strong>
                            {money(o.price)} · {o.available} available
                          </strong>
                          <h3>{d.shop}</h3>
                          <p>
                            {d.village} · {km(o.distance)} · {d.hours}
                            <br />
                            Stock updated {date(o.checked_at)}
                          </p>
                          {d.phone && <a href={"tel:" + d.phone}>{d.phone}</a>}
                          {d.lat != null && (
                            <a
                              target="_blank"
                              href={
                                "https://maps.google.com/?q=" +
                                d.lat +
                                "," +
                                d.lng
                              }
                            >
                              Directions ↗
                            </a>
                          )}
                          <div className="actions">
                            <B
                              disabled={!o.available || offline}
                              onClick={() =>
                                guard(() => {
                                  C(o.id);
                                  setModal("Reserve");
                                })
                              }
                            >
                              Reserve now
                            </B>
                            <button
                              onClick={() =>
                                update(
                                  "check",
                                  { id: o.id },
                                  "Stock check requested",
                                )
                              }
                            >
                              Request stock check
                            </button>
                          </div>
                          {o.reviews?.map((r, i) => (
                            <p key={i}>
                              {r.rating}/5 · {r.body}
                            </p>
                          )) || <small>No reviews yet</small>}
                        </article>
                      );
                    })}
                  </div>
                  <h2>Related parts</h2>
                  {cards(
                    cat.parts.filter(
                      (p) =>
                        p.id !== part.id &&
                        (p.category === part.category ||
                          p.fits?.some((a) =>
                            part.fits?.some((b) => a.model === b.model),
                          )),
                    ),
                  )}
                </>
              ) : (
                <p>{loading ? "Loading…" : "Part unavailable"}</p>
              ))}
          </section>
        )}
      </main>
      <footer className="forest">
        <div className="wrap blockSec">
          <div className="sectionTitle">
            {logo}
            <span>Find the right part. Get back to farming.</span>
          </div>
          <div className="actions">
            {footerLinks.map((x) => (
              <button key={x} onClick={() => setModal(x)}>
                {x}
              </button>
            ))}
            <button onClick={() => guard(() => setModal("Support"))}>
              Support & reports
            </button>
            {process.env.NEXT_PUBLIC_SUPPORT_EMAIL && (
              <a href={"mailto:" + process.env.NEXT_PUBLIC_SUPPORT_EMAIL}>
                Contact
              </a>
            )}
            {process.env.NEXT_PUBLIC_SOCIAL_URL && (
              <a href={process.env.NEXT_PUBLIC_SOCIAL_URL}>Social</a>
            )}
            <button
              onClick={() => {
                G(!low);
                localStorage.setItem("light", low ? "0" : "1");
              }}
            >
              {low ? "Show hero image" : "Low data mode"}
            </button>
          </div>
        </div>
      </footer>
      <div className="dock">
        {[
          [House, home, () => go("home")],
          [Search, tr("Search", "खोज", "খুঁজুন"), () => find()],
          [ScanLine, tr("Scan", "स्कैन", "স্ক্যান"), camera],
          [
            ClipboardList,
            tr("Pickups", "बुकिंग", "বুকিং"),
            () => board("Pickups"),
          ],
          [UserRound, tr("Profile", "प्रोफ़ाइल", "প্রোফাইল"), () => board()],
        ].map(([Icon, x, fn]: any) => (
          <button key={x} onClick={fn}>
            <Icon />
            {x}
          </button>
        ))}
      </div>
      <Dialog.Root
        open={!!modal}
        onOpenChange={(o) => {
          if (!o) setModal("");
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="shade" />
          <Dialog.Content className="dialog" aria-describedby={undefined}>
            <Dialog.Close aria-label="Close" className="close">
              <X />
            </Dialog.Close>
            <Dialog.Title asChild>
              <h2>
                {(
                  {
                    login: loginText,
                    "Voice assistant": voiceTitle,
                    photo: scanText,
                    signup: "Create account",
                    onboard: "Complete your profile",
                    reset: "New password",
                    Zoom: part?.name,
                  } as Row
                )[modal] || modal}
              </h2>
            </Dialog.Title>
            {modal === "Voice assistant" && (
              <Assistant
                initial={lang}
                cat={cat}
                rows={directory}
                open={(a) => {
                  if (a.kind === "search") find(a.term, a.category);
                  if (a.kind === "tech") go("tech");
                  if (a.kind === "home") go("home");
                  if (a.kind === "pickup") board("Pickups");
                  if (a.kind === "photo") camera();
                }}
              />
            )}
            {modal === "Menu" && (
              <div className="stack">
                {nav}
                <button onClick={mic}>
                  <Mic />
                  {voiceTitle}
                </button>
                {language}
                {locationBtn}
              </div>
            )}
            {policy[modal] && <p>{policy[modal]}</p>}
            {modal === "Language" && (
              <div className="stack">
                {["English", "हिन्दी", "বাংলা"].map((x, i) => (
                  <button
                    key={x}
                    onClick={() => {
                      L(i);
                      setModal("");
                    }}
                  >
                    {x}
                    {lang === i && <Check />}
                  </button>
                ))}
                <small>
                  Home and search controls · specialist screens in English
                </small>
              </div>
            )}
            {modal === "Location" && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const pin = fields(e.currentTarget).pin;
                  const found = localities.find((l) => l[1] === pin);
                  P(
                    found
                      ? { name: found[0], a: found[2], b: found[3] }
                      : { name: pin, a: null, b: null, pin },
                  );
                  setModal("");
                }}
              >
                <button type="button" onClick={locate}>
                  <LocateFixed /> Use GPS for distances
                </button>
                {localities.map(([name, pin, a, b]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      P({ name, a, b });
                      setModal("");
                    }}
                  >
                    {name} · {pin}
                  </button>
                ))}
                <input
                  name="pin"
                  required
                  pattern="[1-9][0-9]{5}"
                  placeholder="6-digit PIN"
                  inputMode="numeric"
                />
                <B>Apply PIN</B>
              </form>
            )}
            {["login", "signup", "onboard", "reset"].includes(modal) && (
              <Account
                {...{ role, modal, setModal, task, account, busy }}
                done={() => {
                  setModal("");
                  go("account");
                }}
                notify={M}
              />
            )}
            {modal === "Edit profile" && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  update(
                    "profile",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <ProfileForm
                  initial={me}
                  role={me.requested || "farmer"}
                  fixed
                />
                <B>Save changes</B>
              </form>
            )}
            {modal === "photo" && (
              <div className="stack">
                <p>
                  Add up to three photos of the label, part and assembly. JPG,
                  PNG or WebP, 5 MB each. Images may be processed by an external
                  vision provider.
                </p>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) =>
                    U(
                      [...files, ...Array.from(e.target.files || [])].slice(
                        0,
                        3,
                      ),
                    )
                  }
                />
                <label>
                  Use rear camera
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) =>
                      U(
                        [...files, ...Array.from(e.target.files || [])].slice(
                          0,
                          3,
                        ),
                      )
                    }
                  />
                </label>
                {files.map((f, i) => (
                  <button
                    key={i}
                    onClick={() => U(files.filter((_, k) => k !== i))}
                  >
                    <X />
                    {f.name}
                  </button>
                ))}
                <B
                  disabled={!files.length || busy}
                  onClick={() =>
                    guard(() =>
                      task(async () => {
                        const fd = new FormData();
                        files.forEach((f) => fd.append("photo", f));
                        S(await api("vision", fd));
                      }),
                    )
                  }
                >
                  {busy ? "Scanning…" : "Identify part"}
                </B>
                {scan && (
                  <>
                    <small>
                      {scan.mode} · Suggestions only. Confirm dimensions and
                      model.
                    </small>
                    {scan.parts.length ? (
                      scan.parts.map((p: Part) => (
                        <button key={p.id} onClick={() => show(p)}>
                          {p.name} · {p.code}
                        </button>
                      ))
                    ) : (
                      <p>
                        No reliable match. Add a clear label photo or
                        measurements.
                      </p>
                    )}
                  </>
                )}
                <button onClick={() => go("tech")}>Ask a technician</button>
                <button onClick={() => find()}>{searchText}</button>
              </div>
            )}
            {modal === "Scan barcode" && <Barcode found={find} />}
            {modal === "Zoom" && part && (
              <img alt={part.name} src={photo(part)} className="w-full" />
            )}
            {modal === "Reserve" && offer && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = fields(e.currentTarget);
                  update(
                    "reserve",
                    {
                      ...v,
                      id: offer.id,
                      pickup: new Date(v.pickup + "+05:30").toISOString(),
                    },
                    "Request sent",
                    () => board("Pickups"),
                  );
                }}
              >
                <h3>{part?.name}</h3>
                <p>
                  {dealer(offer.dealer)?.shop} · {money(offer.price)} each.
                  Stock is held only after confirmation.
                </p>
                <label>
                  Quantity
                  <input
                    required
                    type="number"
                    min="1"
                    max={offer.available}
                    name="qty"
                    defaultValue="1"
                  />
                </label>
                <label>
                  Pickup within 7 days (IST)
                  <input required type="datetime-local" name="pickup" />
                </label>
                <B disabled={busy}>Request pickup</B>
              </form>
            )}
            {["Request repair", "Check fit", "Support"].includes(modal) && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = Object.fromEntries(new FormData(e.currentTarget));
                  update(
                    modal === "Support"
                      ? "report"
                      : modal === "Check fit"
                        ? "identify"
                        : "service",
                    {
                      ...v,
                      id: tech?.owner,
                      scheduled: v.scheduled
                        ? new Date(v.scheduled + "+05:30").toISOString()
                        : undefined,
                    },
                    "Submitted",
                  );
                }}
              >
                <textarea
                  name="description"
                  required
                  placeholder="Describe the issue, part and model"
                />
                {modal !== "Support" && (
                  <label>
                    Photo shared with {tech?.name}
                    <input type="file" name="photo" accept="image/*" />
                  </label>
                )}
                {modal === "Request repair" && (
                  <>
                    <label>
                      Appointment (IST)
                      <input type="datetime-local" required name="scheduled" />
                    </label>
                    <select name="equipment">
                      <option value="">Equipment (optional)</option>
                      {dash.equipment?.map((e: Row) => (
                        <option key={e.id} value={e.id}>
                          {e.model}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <B disabled={busy}>Submit</B>
              </form>
            )}
            {toast && <p role="alert">{toast}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {toast && !modal && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
