// Edge Function: розпізнавання словацьких фактур / pokladničných dokladov через Claude.
// Вхід (POST JSON): { file_b64: string, media_type: string, categories?: {id:number,name:string,hint:string}[] }
// Вихід: { data: Extracted } або { error: string }
import Anthropic from "npm:@anthropic-ai/sdk@1.16.0";
import { betaZodOutputFormat } from "npm:@anthropic-ai/sdk@1.16.0/helpers/beta/zod";
import { z } from "npm:zod@4";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const money = z.number().nullable();
const isoDate = z.string().nullable().describe("YYYY-MM-DD alebo null");

const Extracted = z.object({
  doc_type: z.enum(["faktura", "pokladnicny_doklad", "dobropis", "zalohova_faktura", "ine"]),
  payment_method: z.enum(["prevod", "hotovost", "karta", "dobierka", "zapocet", "neuvedene"]),
  supplier: z.object({
    name: z.string(),
    ico: z.string().nullable(),
    dic: z.string().nullable(),
    ic_dph: z.string().nullable(),
    address: z.string().nullable(),
    iban: z.string().nullable(),
  }),
  customer_ico: z.string().nullable(),
  invoice_number: z.string().nullable(),
  variable_symbol: z.string().nullable(),
  issue_date: isoDate,
  delivery_date: isoDate,
  due_date: isoDate,
  currency: z.string(),
  total_without_vat: money,
  vat_total: money,
  total_with_vat: money,
  vat_breakdown: z.array(z.object({ rate: z.number(), base: money, vat: money })),
  category_id: z.number().int().nullable(),
  article_id: z.number().int().nullable(),
  prevadzka: z.string().nullable(),
  final_recipient: z.string().nullable(),
  specifikacia: z.string(),
  pages: z.string().nullable().describe("strany v PDF, kde je tento doklad, napr. \"1-2\""),
  warnings: z.array(z.string()),
});

// jeden súbor (PDF sken) môže obsahovať viac faktúr
const Result = z.object({ invoices: z.array(Extracted) });

const SYSTEM = `Si účtovný asistent. Z obrázka alebo PDF slovenského účtovného dokladu (faktúra, pokladničný doklad / bloček, dobropis) vytiahni údaje presne podľa schémy.

Pravidlá:
- Súbor môže obsahovať VIAC dokladov (napr. naskenované viaceré faktúry v jednom PDF, často EU Poultry s.r.o.). Prejdi VŠETKY strany a každú faktúru vráť ako samostatnú položku v poli invoices, v poradí ako idú v súbore. Faktúra na viacerých stranách je jedna položka. Dodacie listy, objednávky, prílohy a súpisy bez vlastného čísla faktúry nevracaj ako samostatné doklady. Pri každej uveď pages.
- Dodávateľ = ten, kto vystavil doklad (nie odberateľ). Odberateľ je zvyčajne S7 s.r.o.
- IČO je 8 číslic (bez medzier), DIČ 10 číslic, IČ DPH v tvare SK + 10 číslic. IBAN bez medzier.
- Dátumy vráť ako YYYY-MM-DD. Na slovenských dokladoch je formát DD.MM.RRRR.
- issue_date = dátum vystavenia/vyhotovenia; delivery_date = dátum dodania (DUZP); due_date = dátum splatnosti.
- Sumy ako čísla s bodkou (1 234,56 -> 1234.56). total_without_vat = základ dane spolu, vat_total = DPH spolu, total_with_vat = celkom na úhradu vrátane DPH (pred odpočítaním záloh nepočítaj zálohy, ak sú uvedené zvlášť, vráť sumu celej faktúry a spomeň to vo warnings).
- Ak doklad nemá rekapituláciu, spočítaj sumy z položiek a over: základ + DPH = celkom (tolerancia 0.02). Nesúlad uveď vo warnings.
- variable_symbol: ak chýba, použi číslo faktúry.
- payment_method: "Príkazom", "Bankový prevod", "prevodom" -> prevod; "hotovosť", "v hotovosti" -> hotovost; platobná karta -> karta. Pokladničný doklad / bloček z registračnej pokladnice bez uvedenia spôsobu -> hotovost.
- Ak údaj nevieš prečítať, vráť null a pridaj krátke upozornenie do warnings (po slovensky). Nič si nevymýšľaj.
- category_id: vyber kategóriu výdavku zo zoznamu nižšie podľa obsahu dokladu; ak si nie si istý, vráť null.
- article_id: vyber najvhodnejší článok nákladov (Článok) zo zoznamu nižšie. Suroviny, potraviny, nápoje, obaľovacie zmesi, tovar na predaj -> "other supplier". Nájomné a zálohy na energie v rámci nájmu -> rental expenses. Obaly, čistiace prostriedky, hygienické potreby pre prevádzku -> auxiliary materials. Ak si nie si istý, vráť null.
- final_recipient: konečný príjemca / miesto dodania / prevádzka uvedená na doklade (adresa), ak je uvedená.
- prevadzka: vyber prevádzku zo zoznamu nižšie podľa konečného príjemcu, miesta dodania alebo textu dokladu (napr. "Mlynské Nivy" -> Nivy, "Retail Park Slnečnice" -> Slnečnice, "Promenáda" / "Living Park" -> Nitra P, centrálna kuchyňa Nitra -> Nitra CK). Ak nie je zrejmá, vráť null.
- specifikacia: krátky popis po slovensky (2–6 slov), čo bolo fakturované, v štýle: "suroviny - mrazené", "suroviny - suchý sklad", "suroviny - zelenina", "obaľovacie zmesi", "nápoje", "obalový materiál, čistiace prostriedky", "nájomné za gastro prevádzku 12.2026", "media 10.2026", "internet", "servisné práce".`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Overenie, že volajúci je člen CRM (JWT overuje platforma, tu kontrolujeme členstvo).
  const authHeader = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: isMember, error: memberErr } = await sb.rpc("inv_is_member");
  if (memberErr || !isMember) return json({ error: "Prístup zamietnutý" }, 403);

  const apiKey = (Deno.env.get("ANTHROPIC_API_KEY") ?? "").trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");
  if (!apiKey) return json({ error: "Chýba ANTHROPIC_API_KEY v Supabase Edge Function Secrets" }, 500);

  let body: {
    file_b64?: string;
    media_type?: string;
    categories?: { id: number; name: string; hint: string }[];
    articles?: { id: number; label: string }[];
    prevadzky?: string[];
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Neplatný JSON" }, 400);
  }
  const { file_b64, media_type, categories = [], articles = [], prevadzky = [] } = body;
  if (!file_b64 || !media_type) return json({ error: "Chýba súbor" }, 400);

  const isPdf = media_type === "application/pdf";
  const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
  if (!isPdf && !imageTypes.includes(media_type as typeof imageTypes[number])) {
    return json({ error: `Nepodporovaný formát: ${media_type}` }, 400);
  }

  const fileBlock: Anthropic.Beta.BetaContentBlockParam = isPdf
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: file_b64 } }
    : {
      type: "image",
      source: { type: "base64", media_type: media_type as typeof imageTypes[number], data: file_b64 },
    };

  const catText = categories.length
    ? categories.map((c) => `${c.id} = ${c.name} (${c.hint})`).join("\n")
    : "žiadne";
  const artText = articles.length ? articles.map((a) => `${a.id} = ${a.label}`).join("\n") : "žiadne";
  const prevText = prevadzky.length ? prevadzky.join(", ") : "žiadne";

  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 20000, // nad ~21k tokenov SDK vyžaduje streaming
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Result) },
      system: SYSTEM,
      messages: [{
        role: "user",
        content: [fileBlock, { type: "text", text: `Kategórie výdavkov:\n${catText}\n\nČlánky nákladov (id = skupina / položka):\n${artText}\n\nPrevádzky: ${prevText}\n\nVytiahni údaje zo všetkých dokladov v tomto súbore.` }],
      }],
    });

    if (response.stop_reason === "refusal") return json({ error: "Model odmietol spracovať doklad" }, 422);
    if (response.stop_reason === "max_tokens") return json({ error: "Odpoveď bola príliš dlhá" }, 422);
    const invoices = response.parsed_output?.invoices ?? [];
    if (!invoices.length) return json({ error: "Nepodarilo sa rozpoznať údaje" }, 422);
    return json({ data: invoices[0], invoices });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return json({ error: `Neplatný ANTHROPIC_API_KEY (kľúč začína „${apiKey.slice(0, 10)}…“, dĺžka ${apiKey.length})` }, 500);
    if (error instanceof Anthropic.RateLimitError) return json({ error: "Príliš veľa požiadaviek, skúste o chvíľu" }, 429);
    if (error instanceof Anthropic.BadRequestError) return json({ error: `Chybná požiadavka: ${error.message}` }, 400);
    if (error instanceof Anthropic.APIError) return json({ error: `Chyba API ${error.status}: ${error.message}` }, 502);
    return json({ error: String(error) }, 500);
  }
});
