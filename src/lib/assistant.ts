import { digits, type Product } from "./market";
import { z } from "zod";
export async function suggest(text: string, image: string, items: Product[]) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    if (image) throw Error("برای خواندن عکس، اتصال هوش مصنوعی لازم است");
    return digits(text)
      .replace(/[,٬](?=\d{3})/g, "")
      .split(/[،,\n]| و (?=[^\d]*\d)/)
      .flatMap((row) => {
        const m = row.match(/([^:،\d]+?)\s*[:=]?\s*(\d+)\s*(هزار)?/);
        if (!m) return [];
        const name = m[1].trim().replace(/ is$/, "");
        return [{ name, price: +m[2] * (m[3] ? 1000 : 1) }];
      });
  }
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      store: false,
      instructions:
        "Return ONLY JSON array of proposed product edits from Persian merchant request. Fields name (required), id (only if existing), group, variant, about, price (integer Toman), old (original price for promotions), stock (integer, 0 if unavailable). Omit unknowns. No invention. No other operations. Catalog: " +
        JSON.stringify(
          items.map(({ id, name, price, variant, group }) => ({
            id,
            name,
            price,
            variant,
            group,
          })),
        ),
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: text || "استخراج منو" },
            ...(image ? [{ type: "input_image", image_url: image }] : []),
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw Error("دستیار پاسخ نداد");
  const out = await response.json();
  return z
    .array(
      z.object({
        name: z.string(),
        id: z.string().optional(),
        group: z.string().optional(),
        variant: z.string().optional(),
        about: z.string().optional(),
        price: z.number().optional(),
        old: z.number().optional(),
        stock: z.number().optional(),
      }),
    )
    .max(50)
    .parse(
      JSON.parse(
        out.output
          .find((x: { type: string }) => x.type === "message")
          .content[0].text.replace(/```json|```/g, ""),
      ),
    );
}
