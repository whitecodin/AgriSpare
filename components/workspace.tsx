"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Papa from "papaparse";
import { Button as B } from "./ui/button";
import { Attachment } from "./graphics";
import {
  Row,
  Part,
  Offer,
  categories,
  fields,
  date,
  money,
  api,
  sb,
} from "@/lib/client";
function download(filename: string, body: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([body]));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
function input(
  name: string,
  placeholder: string,
  type = "text",
  required = true,
  value?: string | number,
) {
  return (
    <label key={name}>
      {placeholder}
      <input
        name={name}
        type={type}
        required={required}
        min={type === "number" ? 0 : undefined}
        defaultValue={value}
      />
    </label>
  );
}
function select(name: string, values: Row[], optional = "") {
  return (
    <select name={name} required={!optional}>
      <option value="">{optional || "Select part"}</option>
      {values.map((p) => (
        <option value={p.id} key={p.id}>
          {p.code} {p.name}
        </option>
      ))}
    </select>
  );
}
export function Workspace({
  dash: d,
  cat,
  tab,
  board,
  update,
  task,
  cards,
  recent,
  camera,
  find,
  logout,
  edit,
}: Row) {
  const [stock, setStock] = useState<Row>({});
  const me = d.me,
    id = me.id,
    boss = me.role === "admin",
    shop = ["dealer", "distributor"].includes(me.role),
    tech = me.role === "technician";
  const parts: Part[] = cat.parts,
    part = (key: string) => parts.find((x) => x.id === key);
  const inv: Offer[] = (d.inventory || [])
    .map((x: Offer) => ({ ...x, available: x.qty - x.held }))
    .filter((x: Offer) => x.dealer === id || boss);
  const rows = inv.map((x) => {
    const p = part(x.part)!;
    return {
      code: p.code,
      name: p.name,
      category: p.category,
      brand: p.brand,
      spec: p.spec,
      price: x.price,
      qty: x.qty,
    };
  });
  const tabs = [
    "Overview",
    "Pickups",
    "Equipment",
    "Repairs",
    "Saved",
    ...(shop ? ["Inventory", "Sourcing", "Billing"] : []),
    ...(tech || boss ? ["Compatibility"] : []),
    ...(boss ? ["Users", "Moderation", "Reports", "Billing"] : []),
    "Settings",
  ];
  const orders: Row[] = d.orders || [],
    collected = orders.filter((x) => x.status === "collected");
  function form(
    action: string,
    contents: React.ReactNode,
    text: string,
    extra: Row = {},
    fn?: (v: Row) => void,
  ) {
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const el = e.currentTarget,
            v = { ...Object.fromEntries(new FormData(el)), ...extra };
          if (fn) fn(v);
          else update(action, v, "Saved", () => el.reset());
        }}
      >
        {contents}
        <B>{text}</B>
      </form>
    );
  }
  const empty = <p>Nothing here yet.</p>;
  const process = (op: string, x: Row, st: string, label: string) => (
    <B
      key={st}
      variant="outline"
      onClick={() => update(op, { id: x.id, status: st })}
    >
      {label}
    </B>
  );
  const groups = (key: string) => d[key] || [];
  return (
    <div className="workspace">
      <div className="sectionTitle">
        <h2>Hello, {me.name}</h2>
        <button onClick={logout}>Log out</button>
      </div>
      <p>
        {me.role} · {me.district}{" "}
        {me.approved
          ? ""
          : " · " + me.requested + " application awaiting approval"}
      </p>
      <div className="actions tabs">
        {tabs.map((x) => (
          <B
            variant={tab === x ? "default" : "light"}
            key={x}
            onClick={() => board(x)}
          >
            {x}
          </B>
        ))}
      </div>
      {tab === "Overview" && (
        <>
          <div className="actions">
            <B onClick={camera}>Search by photo</B>
            <B variant="outline" onClick={() => find()}>
              Search by name
            </B>
          </div>
          {(shop || boss) && (
            <div className="gridcards">
              {[
                [
                  "Inventory value",
                  money(inv.reduce((s, x) => s + x.qty * x.price, 0)),
                ],
                ["Low stock", inv.filter((x) => x.available < 3).length],
                [
                  "Pending pickups",
                  orders.filter((x) => x.status === "pending").length,
                ],
                [
                  "Collected value",
                  money(collected.reduce((s, x) => s + x.price * x.qty, 0)),
                ],
              ].map(([k, v]) => (
                <div key={k} className="panel">
                  <small>{k}</small>
                  <h2>{v}</h2>
                </div>
              ))}
            </div>
          )}
          {(shop || boss) && (
            <>
              <h3>Stock demand by district</h3>
              {!d.demand && <p>No reportable requests yet.</p>}
              {groups("demand").map((x: Row) => (
                <p key={x.district + x.name}>
                  {x.district} · {x.name} · {x.requests} enquiries · {x.missed}{" "}
                  unavailable
                </p>
              ))}
              <h3>Trading partners</h3>
              {groups("partners").map((x: Row) => (
                <p key={x.shop}>
                  {x.shop} · {x.phone} · {x.trades} accepted quotes
                </p>
              ))}
            </>
          )}
          <h3>Notifications</h3>
          {groups("equipment")
            .filter((x: Row) => x.reminder)
            .map((x: Row) => (
              <p key={x.id}>
                {x.model} · Maintenance due {x.reminder.slice(0, 10)}
              </p>
            ))}
          {groups("notifications").map((x: Row) => (
            <p key={x.id}>
              {date(x.created_at)} · {x.message}
            </p>
          ))}
          {!d.notifications && empty}
          <h3>Recently viewed</h3>
          {cards(parts.filter((p) => recent.includes(p.id)))}
        </>
      )}
      {tab === "Saved" && cards(parts.filter((p) => d.saved?.includes(p.id)))}
      {tab === "Pickups" && (
        <>
          <h3>Stock checks</h3>
          {groups("requests").map((x: Row) => (
            <div className="actions" key={x.id}>
              {x.name} · {x.status}
              {x.dealer === id &&
                x.status === "pending" &&
                ["available", "unavailable"].map((st) =>
                  process("answer", x, st, st),
                )}
            </div>
          ))}
          <h3>Pickup history</h3>
          {!orders.length && empty}
          <div className="grid3">
            {orders.map((x) => (
              <article key={x.id} className="panel">
                <small>
                  {x.status} · {x.id.slice(0, 8)}
                </small>
                <h3>
                  {x.part} × {x.qty}
                </h3>
                <p>
                  {x.shop} · {money(x.price * x.qty)}
                  <br />
                  {date(x.pickup)} IST
                </p>
                {["confirmed", "ready"].includes(x.status) && (
                  <>
                    <QRCodeSVG value={x.id} size={112} />
                    <small>Hold until {date(x.expires)}</small>
                  </>
                )}
                <div className="actions">
                  {x.seller === id &&
                    (
                      {
                        pending: [
                          process(
                            "transition",
                            x,
                            "confirmed",
                            "Confirm stock",
                          ),
                          process("transition", x, "rejected", "Reject"),
                        ],
                        confirmed: process(
                          "transition",
                          x,
                          "ready",
                          "Ready for pickup",
                        ),
                        ready: process(
                          "transition",
                          x,
                          "collected",
                          "Mark collected",
                        ),
                      } as Row
                    )[x.status]}
                  {x.buyer === id &&
                    ["pending", "confirmed", "ready"].includes(x.status) &&
                    process("transition", x, "cancelled", "Cancel")}
                </div>
                {x.buyer === id &&
                  x.status === "collected" &&
                  !x.reviewed &&
                  form(
                    "review",
                    <>
                      <select name="outcome">
                        <option>Installed</option>
                        <option>Wrong fit</option>
                        <option>Returned</option>
                      </select>
                      <select name="rating">
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                      {input("body", "Review")}
                    </>,
                    "Send feedback",
                    { id: x.id },
                  )}
              </article>
            ))}
          </div>
        </>
      )}
      {tab === "Equipment" && (
        <div className="grid2">
          <div>
            <h3>Equipment passport</h3>
            {form(
              "equipment",
              <>
                {input("brand", "Brand")}
                {input("model", "Model")}
                {input("serial", "Serial number", "text", false)}
                {input("installed", "Installed parts", "text", false)}
                {input("purchased", "Purchased", "date", false)}
                {input("warranty", "Warranty until", "date", false)}
                {input("reminder", "Next maintenance", "date", false)}
                {input("photo", "Photo", "file", false)}
                {input("document", "Invoice image", "file", false)}
              </>,
              "Add equipment",
            )}
          </div>
          <div>
            {groups("equipment").map((x: Row) => (
              <div className="panel" key={x.id}>
                <h3>
                  {x.brand} · {x.model}
                </h3>
                <p>
                  {x.serial} · {x.installed}
                  <br />
                  Warranty {x.warranty || "unknown"} · Service{" "}
                  {x.reminder || "unset"}
                </p>
                <Attachment file={x.photo} />
                <Attachment file={x.invoice} />
                {groups("jobs")
                  .filter((j: Row) => j.equipment === x.id)
                  .map((j: Row) => (
                    <p key={j.id}>
                      {j.description} · {j.status}
                    </p>
                  ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === "Repairs" && (
        <>
          <h3>Appointments</h3>
          {!d.jobs && empty}
          {groups("jobs").map((x: Row) => (
            <div className="panel" key={x.id}>
              <h3>{x.description}</h3>
              <p>
                {date(x.scheduled)} · {x.status}{" "}
                {x.price != null && money(x.price)}
              </p>
              <Attachment file={x.photo} />
              {tech &&
                x.status === "requested" &&
                form(
                  "repair",
                  input("price", "Total ₹", "number"),
                  "Send quote",
                  { id: x.id, status: "quoted" },
                )}
              {x.owner === id &&
                x.status === "quoted" &&
                process("repair", x, "scheduled", "Accept quote")}
              {x.tech === id &&
                x.status === "scheduled" &&
                process("repair", x, "serviced", "Finish service")}
              {x.owner === id &&
                x.status === "serviced" &&
                process("repair", x, "completed", "Confirm repair")}
            </div>
          ))}
          <h3>Identification requests</h3>
          {groups("scans").map((x: Row) => (
            <div className="panel" key={x.id}>
              {x.description}
              <Attachment file={x.photo} />
              {x.notes ? (
                <p>
                  {part(x.part)?.name} · {x.notes}
                </p>
              ) : (
                tech &&
                form(
                  "respond",
                  <>
                    {select("part", parts, "Uncertain")}
                    {input(
                      "notes",
                      "Evidence or additional measurements needed",
                    )}
                  </>,
                  "Respond",
                  { id: x.id },
                )
              )}
            </div>
          ))}
        </>
      )}
      {tab === "Inventory" && shop && (
        <div className="grid2">
          <div>
            <h3>{stock.code ? "Edit stock" : "List a part"}</h3>
            <small>
              Existing code and brand must match the shared catalogue. Only
              price and quantity change for existing parts.
            </small>
            <div key={stock.code || "new"}>
              {form(
                "inventory",
                <>
                  {input("code", "Part code", "text", true, stock.code)}
                  {input("brand", "Brand", "text", true, stock.brand)}
                  {input("name", "Part name", "text", true, stock.name)}
                  <select name="category" defaultValue={stock.category}>
                    {categories.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {input("spec", "Specification", "text", false, stock.spec)}
                  {input("price", "Unit price ₹", "number", true, stock.price)}
                  {input("qty", "Physical quantity", "number", true, stock.qty)}
                  {!stock.code && (
                    <>
                      {input("warranty", "Warranty", "text", false)}
                      {input("instructions", "Installation", "text", false)}
                      {input("photo", "Product image", "file", false)}
                    </>
                  )}
                </>,
                "Save inventory",
                {},
                ({ photo, ...v }) =>
                  update(
                    "inventory",
                    { rows: [v], photo },
                    "Inventory saved",
                    () => {
                      setStock({});
                      board("Overview");
                    },
                  ),
              )}
            </div>
            {stock.code && (
              <button onClick={() => setStock({})}>Cancel editing</button>
            )}
          </div>
          <div>
            <div className="actions">
              <button
                onClick={() =>
                  download(
                    "inventory.csv",
                    Papa.unparse(rows, { escapeFormulae: true }),
                  )
                }
              >
                Export CSV
              </button>
              <label>
                Import CSV
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      Papa.parse(file, {
                        header: true,
                        skipEmptyLines: true,
                        complete: (r) => update("inventory", { rows: r.data }),
                      });
                  }}
                />
              </label>
            </div>
            {inv.map((o, i) => (
              <div className="panel" key={o.id}>
                <b>{rows[i].name}</b> · {money(o.price)}
                <p>
                  {o.available} available / {o.held} held
                </p>
                <div className="actions">
                  <button
                    onClick={() => {
                      setStock(rows[i]);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      confirm("Remove listing?") &&
                      update("remove", { id: o.id })
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === "Sourcing" && shop && (
        <>
          <h3>Dealer network</h3>
          {form(
            "source",
            <>
              {input("description", "Part, model and delivery area")}
              {input("qty", "Quantity", "number")}
              {select(
                "target",
                cat.dealers
                  .filter((x: Row) => x.owner !== id)
                  .map((x: Row) => ({ id: x.owner, name: x.shop })),
                "All dealers",
              )}
              <label>
                <input name="anonymous" type="checkbox" value="true" /> Hide my
                shop until acceptance
              </label>
            </>,
            "Request quotes",
          )}
          {groups("sources").map((x: Row) => (
            <div className="panel" key={x.id}>
              <h3>
                {x.description} × {x.qty}
              </h3>
              {x.shop || "Anonymous"} · {x.status}
              {x.quotes?.map((v: Row) => (
                <div className="actions" key={v.id}>
                  {cat.dealers.find((s: Row) => s.owner === v.seller)?.shop} ·{" "}
                  {money(v.price)} · {v.status}
                  {x.mine && x.status === "open" && (
                    <button onClick={() => update("accept", { id: v.id })}>
                      Accept
                    </button>
                  )}
                </div>
              ))}
              {!x.mine &&
                !x.quotes &&
                x.status === "open" &&
                form("quote", input("price", "Total ₹", "number"), "Quote", {
                  id: x.id,
                })}
            </div>
          ))}
        </>
      )}
      {tab === "Compatibility" && (tech || boss) && (
        <>
          {form(
            "fit",
            <>
              {select("id", parts)}
              {input("brand", "Equipment brand")}
              {input("model", "Equipment model")}
              {input(
                "proof",
                boss ? "Manufacturer document reference" : "Technical evidence",
              )}
            </>,
            "Submit for review",
          )}
          {groups("fitQueue").map((x: Row) => (
            <div key={x.id} className="panel">
              {x.name} · {x.model}
              <p>{x.proof}</p>
              <button onClick={() => update("verify", { id: x.id })}>
                {x.approved ? "Unpublish" : "Approve evidence"}
              </button>
            </div>
          ))}
        </>
      )}
      {boss &&
        tab === "Users" &&
        groups("people").map((x: Row) => (
          <div className="panel" key={x.id}>
            <h3>
              {x.name} · {x.role}
            </h3>
            <div className="actions">
              <Attachment file={x.document} />
              {!x.approved && (
                <button onClick={() => update("approve", { id: x.id })}>
                  Approve {x.requested}
                </button>
              )}
              {x.role !== "admin" && (
                <button onClick={() => update("block", { id: x.id })}>
                  {x.blocked ? "Enable" : "Suspend"}
                </button>
              )}
            </div>
          </div>
        ))}
      {boss && tab === "Moderation" && (
        <>
          <h3>Complaints</h3>
          {groups("complaints").map((x: Row) => (
            <p key={x.id}>
              {x.description} ·{" "}
              {x.status === "open" ? (
                <button onClick={() => update("resolve", { id: x.id })}>
                  Resolve
                </button>
              ) : (
                x.status
              )}
            </p>
          ))}
          <h3>Reviews</h3>
          {groups("reviews").map((x: Row) => (
            <p key={x.booking}>
              {x.body}{" "}
              <button onClick={() => update("moderate", { id: x.booking })}>
                {x.visible ? "Hide" : "Show"}
              </button>
            </p>
          ))}
        </>
      )}
      {boss && tab === "Reports" && (
        <>
          <h3>Inventory oversight</h3>
          {rows.map((r, i) => (
            <p key={i}>
              {r.code} · {r.qty} units · {money(r.price)}
            </p>
          ))}
          <h3>Audit history</h3>
          {groups("audit").map((x: Row) => (
            <p key={x.id}>
              {date(x.created_at)} · {x.actor} · {x.action}
            </p>
          ))}
        </>
      )}
      {tab === "Billing" && (
        <>
          <h3>{d.plan || "Free"} · Test billing</h3>
          {Object.entries(cat.plans).map(([k, n]) => (
            <div key={k} className="panel">
              <b>
                {k} · ₹{String(n)} / month
              </b>
              {boss ? (
                form(
                  "pricing",
                  input("price", "Monthly ₹", "number"),
                  "Set rate",
                  { plan: k },
                )
              ) : (
                <button
                  onClick={() =>
                    task(async () => {
                      const { checkout } = await import("@/lib/checkout");
                      await checkout(k);
                    })
                  }
                >
                  Start test checkout
                </button>
              )}
            </div>
          ))}
          {groups("payments").map((x: Row) => (
            <p key={x.id}>
              {x.plan} · {x.status} · {money(x.amount / 100)}
            </p>
          ))}
        </>
      )}
      {tab === "Settings" && (
        <div className="stack">
          <B onClick={edit}>Edit profile</B>
          <button
            onClick={() =>
              download(
                "my-records.json",
                JSON.stringify(
                  {
                    me,
                    ...Object.fromEntries(
                      [
                        "equipment",
                        "orders",
                        "requests",
                        "jobs",
                        "scans",
                        "saved",
                        "repairs",
                        "payments",
                        "notifications",
                      ].map((k) => [
                        k,
                        groups(k).filter(
                          (v: Row) =>
                            typeof v === "string" ||
                            [
                              v.owner,
                              v.seller,
                              v.buyer,
                              v.tech,
                              v.technician,
                            ].includes(id),
                        ),
                      ]),
                    ),
                  },
                  null,
                  2,
                ),
              )
            }
          >
            Export my records
          </button>
          {!boss && (
            <button
              onClick={() => {
                if (
                  confirm(
                    "Delete your account? Transaction records may be retained.",
                  )
                ) {
                  if (sb)
                    update(
                      "report",
                      { description: "Request account erasure" },
                      "Erasure requested",
                    );
                  else
                    task(async () => {
                      await api("delete");
                      window.location.reload();
                    });
                }
              }}
            >
              {sb ? "Request account erasure" : "Delete local account"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
