import { categories, synonyms } from "./client";
export type Supplier = {
  slug: string;
  name: string;
  area: string;
  address: string;
  pin: string | null;
  phone: string | null;
  products: string[];
  categories: string[];
  district: string;
  source: string;
  contact_source: string | null;
  reviewed: string;
};
const aliases = [
  /drip|lateral|टपक|ड्रिप|ড্রিপ|সেচ|सिंचाई|बूंद/,
  /sprink|फव्वार|स्प्रिंकलर|स्प्रिंकल|স্প্রিঙ্ক|স্প্রিংকল/,
  /filter|फिल्टर|फ़िल्टर|ফিল্টার/,
  /valve|वाल्व|ভালভ/,
  /connector|fitting|coupl|कनेक्टर|সংযোগ/,
  /fertig|फर्टिगेशन|ফার্টিগেশন/,
  /pump|पम्प|पंप|মোটর|পাম্প|मोटर|motor/,
];
const commands = [
  ["photo", /photo|scan|camera|तस्वीर|फोटो|स्कैन|ছবি|স্ক্যান/],
  ["pickup", /pickup|reservation|booking|order status|बुकिंग|ऑर्डर|বুকিং|অর্ডার/],
  ["tech", /technician|mechanic|repair|मिस्त्री|मरम्मत|तकनीशियन|মিস্ত্রি|মেরামত/],
  ["home", /^home$|home page|मुख्य पेज|होम|হোম/],
  ["help", /help|मदद|सहायता|সাহায্য/],
] as const;
export function intent(value: string) {
  const raw = synonyms(value).replace(/[?.!,।]+$/g, "");
  for (const [kind, match] of commands)
    if (match.test(raw)) return { kind, term: "", category: "" };
  const pin = raw.match(/[1-9]\d{5}/)?.[0];
  const type = aliases.findIndex((r) => r.test(raw));
  if (type >= 0 && !/\d/.test(raw.replace(pin || "", ""))) {
    const specific = raw.match(
      /solar|submersible|brass|foot valve|hdpe|taro|सोलर|সোলার/,
    )?.[0];
    return {
      kind: "search",
      category: categories[type],
      term: pin || specific?.replace(/सोलर|সোলার/, "solar") || "",
    };
  }
  if (pin) return { kind: "search", term: pin, category: "" };
  const term = raw
    .replace(
      /\b(show|search|for|please|nearby|find|me|near|in|my|all|around|udaipur|local|shops?|suppliers?|dealers?|stores?|parts?|where|can|i|buy|a)\b/g,
      " ",
    )
    .replace(
      /मुझे|उदयपुर|दिखाओ|दुकानें|दुकान|डीलर|पास|की|में|खोजो|बताओ|দেখাও|কাছের|দোকান|উদয়পুর|খুঁজুন/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  return { kind: "search", term, category: "" };
}
export function matches(
  rows: Supplier[],
  q: string,
  category: string,
  pin?: string,
) {
  const query = synonyms(q);
  return rows.filter((row) => {
    if (
      (pin && pin !== row.pin) ||
      (category && !row.categories.includes(category))
    )
      return false;
    const s = [
      row.name,
      row.area,
      row.pin,
      row.address,
      row.district,
      ...row.categories,
      ...row.products,
    ]
      .join(" ")
      .toLowerCase();
    const index = aliases.findIndex((r) => r.test(query));
    return (
      !query ||
      query.split(/\s+/).every((t) => s.includes(t)) ||
      (index >= 0 &&
        query.split(/\s+/).length === 1 &&
        row.categories.includes(categories[index]))
    );
  });
}
