"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, ArrowRight } from "lucide-react";
import { Button } from "./ui/button";
import { intent, matches, Supplier } from "@/lib/assistant";
import { Catalog, Row } from "@/lib/client";
import { words, categories, synonyms } from "@/lib/client";
const locales = ["en-IN", "hi-IN", "bn-IN"];
const examples = [
  ["Show pump dealers", "उदयपुर में पंप दिखाओ", "পাম্প দেখাও"],
  ["Find filters", "फिल्टर खोजो", "ফিল্টার খুঁজুন"],
  ["My pickups", "मेरी बुकिंग", "আমার বুকিং"],
  ["Find a technician", "मिस्त्री खोजो", "মিস্ত্রি খুঁজুন"],
  ["Scan a photo", "फोटो स्कैन", "ছবি স্ক্যান"],
];
type Action = ReturnType<typeof intent>;
export function Assistant({
  initial,
  rows,
  cat,
  open,
}: {
  initial: number;
  rows: Supplier[];
  cat: Catalog;
  open: (a: Action) => void;
}) {
  const [lang, L] = useState(initial),
    [listening, setListening] = useState(false),
    [text, T] = useState(""),
    [answer, A] = useState(""),
    [action, setAction] = useState<Action>(),
    [error, E] = useState(""),
    [speak, S] = useState(true);
  const rec = useRef<Row | null>(null);
  const t = (...v: string[]) => v[lang] || v[0];
  const stop = () => {
    const r = rec.current;
    rec.current = null;
    r?.abort();
    window.speechSynthesis?.cancel();
    setListening(false);
  };
  useEffect(
    () => () => {
      const r = rec.current;
      rec.current = null;
      r?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );
  function read(v: string) {
    if (!window.speechSynthesis) {
      E(
        t(
          "Speech output unavailable.",
          "आवाज़ उपलब्ध नहीं है।",
          "কণ্ঠস্বর পাওয়া যাচ্ছে না।",
        ),
      );
      return;
    }
    const u = new SpeechSynthesisUtterance(v);
    u.lang = locales[lang];
    u.rate = 0.94;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
  function run(v: string) {
    stop();
    T(v);
    E("");
    if (!v.trim()) return;
    const a = intent(v);
    setAction(a);
    let message = "";
    if (a.kind === "search") {
      const m = matches(rows, a.term, a.category);
      const products = cat.parts.filter(
        (p) =>
          (!a.category || a.category === p.category) &&
          [p.name, p.code, p.brand, p.category]
            .join(" ")
            .toLowerCase()
            .includes(synonyms(a.term)) &&
          cat.offers.some((o) => o.part === p.id && o.available > 0),
      );
      const name = words[categories.indexOf(a.category)]?.[lang] || a.term;
      const top = m
        .slice(0, 2)
        .map((s) => s.name + ", " + s.area)
        .join(". ");
      message = products.length
        ? t(
            "Catalogue matches: " + products.length + ". ",
            "कैटलॉग में " + products.length + " परिणाम। ",
            "ক্যাটালগে " + products.length + "টি ফলাফল। ",
          )
        : "";
      if (m.length)
        message += t(
          name +
            ". " +
            m.length +
            " suppliers in Udaipur district. " +
            top +
            ". Call to check stock.",
          name +
            "। उदयपुर जिले में " +
            m.length +
            " विक्रेता। " +
            top +
            "। स्टॉक के लिए फोन करें।",
          name +
            "। উদয়পুর জেলায় " +
            m.length +
            " জন বিক্রেতা। " +
            top +
            "। মজুত জানতে ফোন করুন।",
        );
      else if (!products.length)
        message = t(
          "No match. Try a part code or ask a technician.",
          "नहीं मिला। पार्ट कोड से खोजें या मिस्त्री से पूछें।",
          "মেলেনি। কোড দিয়ে খুঁজুন বা মিস্ত্রিকে জিজ্ঞাসা করুন।",
        );
    } else if (a.kind === "pickup")
      message = t(
        "Open Pickups to see your requests. Sign in if asked.",
        "अपनी बुकिंग देखने के लिए लॉग इन करें।",
        "বুকিং দেখতে লগ ইন করুন।",
      );
    else if (a.kind === "tech")
      message = t(
        "Open the technician list to request a repair.",
        "मरम्मत के लिए तकनीशियन सूची खोलें।",
        "মেরামতের জন্য মিস্ত্রিদের তালিকা খুলুন।",
      );
    else if (a.kind === "photo")
      message = t(
        "Open the scanner and add a clear label photo.",
        "स्कैनर खोलें और लेबल की फोटो दें।",
        "স্ক্যানার খুলে লেবেলের ছবি দিন।",
      );
    else if (a.kind === "home")
      message = t("Return to the homepage.", "होम पेज पर जाएँ।", "হোম পেজে যান।");
    else message = examples.map((x) => x[lang]).join(". ");
    A(message);
    if (speak) read(message);
  }
  function listen() {
    if (listening) {
      stop();
      return;
    }
    const w = window as unknown as Row,
      Speech = w.SpeechRecognition || w.webkitSpeechRecognition;
    const fallback = t(
      "Voice input unavailable. Check microphone access or type below.",
      "माइक की अनुमति जाँचें या नीचे लिखें।",
      "মাইকের অনুমতি দেখুন অথবা লিখুন।",
    );
    if (!Speech) {
      E(fallback);
      return;
    }
    try {
      stop();
      E("");
      const r = new Speech();
      rec.current = r;
      r.lang = locales[lang];
      r.continuous = false;
      r.interimResults = false;
      r.onresult = (e: Row) => {
        if (rec.current === r) run(e.results[0][0].transcript);
      };
      r.onerror = () => {
        if (rec.current === r) {
          E(fallback);
          stop();
        }
      };
      r.onend = () => {
        if (rec.current === r) {
          rec.current = null;
          setListening(false);
        }
      };
      setListening(true);
      r.start();
    } catch {
      stop();
      E(fallback);
    }
  }
  return (
    <div className="stack helper">
      <select
        aria-label="Assistant language"
        value={lang}
        onChange={(e) => {
          stop();
          L(+e.target.value);
          T("");
          A("");
          E("");
          setAction(undefined);
        }}
      >
        {["English", "हिन्दी", "বাংলা"].map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
      <small>
        {t(
          "Tap to speak. Your browser may process speech online. You can also type.",
          "बोलने के लिए दबाएँ। ब्राउज़र आवाज़ ऑनलाइन भेज सकता है। आप लिख भी सकते हैं।",
          "বলতে চাপুন। ব্রাউজার অনলাইনে অডিও পাঠাতে পারে। লিখতেও পারেন।",
        )}
      </small>
      <Button disabled={false} onClick={listen}>
        {listening ? (
          <>
            <Square />
            {t("Listening · Stop", "सुन रहा हूँ · रोकें", "শুনছি · থামান")}
          </>
        ) : (
          <>
            <Mic />
            {t("Start listening", "बोलें", "বলুন")}
          </>
        )}
      </Button>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(text);
        }}
      >
        <input
          aria-label="Ask AgriSpare"
          value={text}
          onChange={(e) => {
            T(e.target.value);
            A("");
            setAction(undefined);
          }}
          placeholder={examples[0][lang]}
        />
        <button aria-label="Ask">
          <ArrowRight />
        </button>
      </form>
      <label>
        <input
          type="checkbox"
          checked={speak}
          onChange={(e) => {
            S(e.target.checked);
            if (!e.target.checked) stop();
          }}
        />{" "}
        {t("Read answers aloud", "उत्तर सुनें", "উত্তর শুনুন")}
      </label>
      {error && <small role="alert">{error}</small>}
      {answer && (
        <section className="fit">
          <div aria-live="polite">{answer}</div>
          <div className="actions">
            <button onClick={() => read(answer)}>
              <Volume2 />
              {t("Repeat", "फिर सुनें", "আবার শুনুন")}
            </button>
            <button onClick={stop}>
              <Square />
              {t("Stop", "रोकें", "থামান")}
            </button>
          </div>
          {action && action.kind !== "help" && (
            <Button onClick={() => open(action)}>
              {t("Open results", "देखें", "দেখুন")}
              <ArrowRight />
            </Button>
          )}
        </section>
      )}
      <div className="prompts">
        {examples.map((x) => (
          <button key={x[0]} onClick={() => run(x[lang])}>
            {x[lang]}
          </button>
        ))}
      </div>
    </div>
  );
}
