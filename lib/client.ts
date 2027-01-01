import { createClient } from "@supabase/supabase-js";
export const sb = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { flowType: "pkce" } },
    )
  : null;
export async function api(action: string, body: object = {}) {
  const token = (await sb?.auth.getSession())?.data.session?.access_token;
  const multipart = body instanceof FormData;
  const r = await fetch("/api/" + action, {
    method: "POST",
    headers: {
      ...(!multipart ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: multipart ? body : JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export const money = (value: number) => "₹" + value.toLocaleString("en-IN");
export const date = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
export const categories = [
  "Drip pipes",
  "Sprinklers",
  "Filters",
  "Valves",
  "Connectors",
  "Fertigation",
  "Pumps",
];
export const photos = [6, 1, 0, 3, 4, 5, 2];
export const localities = [
  ["Udaipur", "313001", 24.5854, 73.7125],
  ["Bhilwara", "311001", 25.35, 74.64],
  ["Jaipur", "302001", 26.91, 75.79],
  ["Asansol", "713301", 23.68, 86.97],
] as const;
export const words = [
  ["Drip irrigation", "ड्रिप सिंचाई", "ড্রিপ সেচ"],
  ["Sprinklers", "स्प्रिंकलर", "স্প্রিঙ্কলার"],
  ["Filters", "फ़िल्टर", "ফিল্টার"],
  ["Valves", "वाल्व", "ভালভ"],
  ["Connectors", "कनेक्टर", "সংযোগকারী"],
  ["Fertigation", "फर्टिगेशन", "ফার্টিগেশন"],
  ["Pumps", "पंप", "পাম্প"],
];
export type Offer = {
  id: string;
  part: string;
  price: number;
  qty: number;
  held: number;
  available: number;
  distance: number | null;
  dealer: string;
  checked_at: string;
  reviews: { rating: number; body: string }[] | null;
};
export type Part = {
  id: string;
  name: string;
  code: string;
  category: string;
  photo: string;
  brand: string;
  spec: string;
  warranty: string;
  instructions: string;
  fits: { model: string; source: string; proof: string }[];
};
export type Shop = {
  owner: string;
  shop: string;
  phone: string;
  district: string;
  village: string;
  pin: string;
  lat: number;
  lng: number;
  distance: number;
  hours: string;
};
export type Tech = Shop & {
  name: string;
  fee: number;
  expertise: string;
  radius: number;
};
export type Catalog = {
  directory?: import("./assistant").Supplier[];
  parts: Part[];
  offers: Offer[];
  dealers: Shop[];
  techs: Tech[];
  plans: Record<string, number>;
};
export type Row = Record<string, any>;
export function normalize(c: Catalog) {
  return {
    ...c,
    parts: c.parts || [],
    offers: c.offers || [],
    dealers: c.dealers || [],
    techs: c.techs || [],
  };
}
export const rating = (o: Offer) =>
  o.reviews?.length
    ? o.reviews.reduce((sum, x) => sum + x.rating, 0) / o.reviews.length
    : 0;
export const km = (n: number | null) =>
  n == null ? "Distance unknown" : n.toFixed(1) + " km";
export const synonyms = (q: string) =>
  q
    .trim()
    .toLowerCase()
    .replace(/फिल्टर|फ़िल्टर|ফিল্টার|chalni/g, "filter")
    .replace(/पंप|পাম্প|motor/g, "pump")
    .replace(/नली|পাইপ|nali/g, "pipe")
    .replace(/वाल्व|ভালভ|tap/g, "valve")
    .replace(/फव्वारा|স্প্রিঙ্কলার/g, "sprinkler");
export function fields(f: HTMLFormElement) {
  return Object.fromEntries(
    [...new FormData(f)].filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
}
export async function upload(file: File) {
  const data = new FormData();
  data.set("photo", file);
  return (await api("upload", data)).key;
}
export function photo(p: Part) {
  return p.photo?.startsWith("/")
    ? p.photo
    : p.photo
      ? "/api/file?key=" + p.photo
      : "/logo.svg";
}
