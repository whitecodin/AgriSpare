import { MapPin, Phone, ArrowUpRight, Store } from "lucide-react";
import { Supplier } from "@/lib/assistant";
export function Directory({
  rows,
  language,
  more,
}: {
  rows: Supplier[];
  language: number;
  more?: () => void;
}) {
  const t = (...x: string[]) => x[language] || x[0];
  if (!rows.length) return null;
  return (
    <section className="directory">
      <div className="sectionTitle">
        <h2>
          {t("Udaipur suppliers", "उदयपुर के विक्रेता", "উদয়পুরের বিক্রেতা")} ·{" "}
          {rows.length}
        </h2>
        {more && (
          <button onClick={more}>
            {t("View all", "सभी देखें", "সব দেখুন")} <ArrowUpRight />
          </button>
        )}
      </div>
      <p>
        {t(
          "Public directory for Udaipur district. Call before travelling to confirm fit, price and stock. These listings do not accept reservations.",
          "उदयपुर जिले की सार्वजनिक सूची। जाने से पहले फोन पर उपलब्धता, कीमत और फिट की पुष्टि करें। यहाँ बुकिंग नहीं होती।",
          "উদয়পুর জেলার প্রকাশ্য তালিকা। যাওয়ার আগে ফোন করে মাপ, দাম ও মজুত জেনে নিন। এই তালিকায় বুকিং হয় না।",
        )}
      </p>
      <div className="grid3">
        {rows.slice(0, more ? 3 : rows.length).map((d) => (
          <article key={d.slug} className="panel supplier">
            <div className="flex items-center gap-2">
              <Store />
              <small>{d.area}</small>
            </div>
            <h3>{d.name}</h3>
            <p>
              {d.address} {d.pin}
            </p>
            <div className="tags">
              {d.products.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <div className="actions">
              {d.phone && (
                <a href={"tel:" + d.phone}>
                  <Phone />
                  {d.phone}
                </a>
              )}
              {d.pin && (
                <a
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(
                      [d.name, d.address, d.area, "Udaipur", d.pin].join(", "),
                    )
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <MapPin />
                  {t("Map", "नक्शा", "মানচিত্র")}
                </a>
              )}
            </div>
            <div className="sources">
              <a href={d.source} target="_blank" rel="noreferrer">
                {t("Source", "स्रोत", "উৎস")} <ArrowUpRight />
              </a>
              {d.contact_source && (
                <a target="_blank" rel="noreferrer" href={d.contact_source}>
                  Contact page
                </a>
              )}
              <small>{d.reviewed}</small>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
