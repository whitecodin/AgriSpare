// Optional opt-in integration. Run from a trusted worker after checking consent.
import { env } from "node:process";
import { z } from "zod";
export async function sendPickupNotice(input: unknown) {
  const notice = z
    .object({
      consent: z.literal(true),
      to: z.string().regex(/^91[6-9][0-9]{9}$/),
      reservation: z.uuid(),
      status: z.enum([
        "confirmed",
        "ready",
        "expired",
        "cancelled",
        "collected",
        "rejected",
      ]),
    })
    .parse(input);
  const {
    WHATSAPP_GRAPH_VERSION: version,
    WHATSAPP_PHONE_ID: phone,
    WHATSAPP_TOKEN: token,
    WHATSAPP_TEMPLATE: template,
  } = env;
  if (!version || !phone || !token || !template)
    throw Error("WhatsApp Business is disabled");
  const response = await fetch(
    "https://graph.facebook.com/" + version + "/" + phone + "/messages",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: notice.to,
        type: "template",
        template: {
          name: template,
          language: { code: "en" },
          components: [
            {
              type: "body",
              parameters: [notice.reservation, notice.status].map((text) => ({
                type: "text",
                text,
              })),
            },
          ],
        },
      }),
    },
  );
  if (!response.ok) throw Error("Template send failed");
  return response.json();
}
