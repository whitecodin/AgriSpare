import { api, Row } from "./client";
export async function checkout(plan: string) {
  const order = await api("billing", { plan });
  await new Promise<void>((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => ok();
    s.onerror = () => fail(Error("Cannot load checkout"));
    document.head.append(s);
  });
  const widget = new (window as unknown as Row).Razorpay({
    key: order.key,
    order_id: order.id,
    amount: order.amount,
    currency: "INR",
    name: "AgriSpare Test",
    handler: async (v: Row) => {
      try {
        await api("billing", v);
        alert(
          "Signature checked. Access updates after a captured payment webhook.",
        );
      } catch {
        alert("Unable to verify payment");
      }
    },
  });
  widget.open();
}
