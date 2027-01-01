import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { z } from "zod";
import { context } from "./server";
export function verify(raw: string, secret: string, sig: string) {
  const expected = createHmac("sha256", secret).update(raw).digest();
  return (
    /^[a-f0-9]{64}$/.test(sig) &&
    timingSafeEqual(expected, Buffer.from(sig, "hex"))
  );
}
export async function payment(r: NextRequest, hook: boolean) {
  const {
    RAZORPAY_KEY_ID: key,
    RAZORPAY_KEY_SECRET: secret,
    RAZORPAY_WEBHOOK_SECRET: wh,
    SUPABASE_SECRET_KEY: service,
    NEXT_PUBLIC_SUPABASE_URL: url,
  } = process.env;
  if (!key?.startsWith("rzp_test_") || !secret || !wh || !service || !url)
    throw Error("Test billing is not configured. No charge made.");
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const raw = await r.text();
  if (hook) {
    const event = r.headers.get("x-razorpay-event-id");
    if (!event || !verify(raw, wh, r.headers.get("x-razorpay-signature") || ""))
      throw Error("Invalid signature");
    const data = JSON.parse(raw);
    if (data.event === "payment.captured") {
      const { error } = await admin.rpc("agri_payment", {
        event,
        payload: data.payload.payment.entity,
      });
      if (error) throw Error("Reconciliation failed");
    }
    return { ok: true };
  }
  const { uid, call } = await context(r);
  const { me } = await call("dashboard");
  if (!["dealer", "distributor"].includes(me.role))
    throw Error("Approved shop required");
  const v = JSON.parse(raw);
  if (v.razorpay_signature) {
    if (
      !verify(
        v.razorpay_order_id + "|" + v.razorpay_payment_id,
        secret,
        v.razorpay_signature,
      )
    )
      throw Error("Invalid signature");
    return { verified: true };
  }
  const plan = z.enum(["Basic", "Professional", "Distributor"]).parse(v.plan);
  const amount =
    (await call("catalog", { a: null, b: null })).plans[plan] * 100;
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
    },
    body: JSON.stringify({
      amount,
      currency: "INR",
      receipt: crypto.randomUUID(),
    }),
  });
  if (!res.ok) throw Error("Test order declined");
  const { id } = await res.json();
  const { error } = await admin.rpc("agri_payment", {
    event: "created",
    payload: { id, owner: uid, amount, plan },
  });
  if (error) throw Error("Could not record order");
  return { key, id, amount };
}
