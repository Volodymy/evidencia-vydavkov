// Edge Function: rozpoznanie ručne vyplneného inventúrneho hárku (fotky/PDF strán) cez Claude.
// Vstup (POST JSON): { files: {file_b64, media_type}[], template?: {section,name,unit}[], prevadzky?: string[] }
// Výstup: { data: { datum, title, prevadzka, lines: {section,name,unit,raw,note,uncertain}[] } } alebo { error }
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

const Line = z.object({
  section: z.string().describe("sekcia presne ako na hárku, napr. Mäso/polotovary, Nápoje, Zelenina; \"\" ak strana začína bez nadpisu"),
  name: z.string().describe("názov položky ako na hárku (aj ručne dopísané položky)"),
  unit: z.string().nullable().describe("jednotka zo stĺpca jednotka (kg, ks, l, bal …)"),
  raw: z.string().nullable().describe("množstvo PRESNE ako je napísané rukou, napr. '108,7', '84 ks', '198+106=304', '—', '≈900'; prázdna bunka = null"),
  note: z.string().nullable().describe("krátka poznámka: 'dopísané rukou', 'opravené', 'prečiarknuté …', alebo čo je nejasné"),
  uncertain: z.boolean().describe("true, ak číslo alebo priradenie k riadku nie je isté"),
});
const Result = z.object({
  datum: z.string().nullable().describe("dátum z hárku YYYY-MM-DD"),
  title: z.string().nullable().describe("nadpis hárku, napr. 'Inventúrny hárok Frango Nivy'"),
  prevadzka: z.string().nullable().describe("prevádzka zo zoznamu, ak sa dá určiť z nadpisu"),
  lines: z.array(Line),
});

const SYSTEM = `Si presný prepisovač ručne vyplnených inventúrnych hárkov reštaurácie (slovenčina).
Dostaneš fotku strany (alebo viac strán v poradí) jedného hárku. Prepíš každý riadok tabuľky v poradí zhora nadol.
Pravidlá:
- Tabuľka má stĺpce: Názov/kategória | jednotka | množstvo. Sekcie sú oranžové nadpisy (Mäso/polotovary, Nápoje, Obaľovacie zmesi, Zelenina, Suchý sklad a koreniny, Obaly+drogéria …).
- Často dostaneš len JEDNU stranu. Riadky na začiatku strany pred prvým nadpisom sekcie (pokračovanie z predchádzajúcej strany) majú section = "" (prázdny reťazec). Dátum a nadpis vyplň len ak sú na tejto strane, inak null.
- POZOR na šikmé fotky a ohnutý papier: čiary tabuľky bývajú šikmé, ručne písané čísla sú často posunuté pod alebo nad riadok. Priraďuj čísla podľa buniek stĺpca množstvo (sleduj čiary), nie podľa výšky textu. Skontroluj, či počet hodnôt sedí s počtom riadkov; prázdne bunky ostávajú prázdne (raw = null). Ak si nie si istý, nastav uncertain = true.
- raw = presne to, čo je napísané (čiarka ako desatinný oddeľovač, '—' pre pomlčku, výpočty celé napr. '198+106=304', jednotky ak sú dopísané napr. '84 ks', '5 litrov').
- Ručne dopísané položky (pod tabuľkou, na okraji, napr. 'Kura 1,0 = 63', 'Pepper 66') pridaj ako samostatné riadky do sekcie, ku ktorej patria, s note 'dopísané rukou'.
- Prázdne riadky tabuľky bez názvu vynechaj. Prečiarknuté slová uveď v note.
- Ak dostaneš šablónu položiek, používaj jej názvy a jednotky pre rovnaké položky, ale riaď sa tým, čo je na hárku (poradie, nové položky).
Nič si nevymýšľaj.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: isMember, error: memberErr } = await sb.rpc("inv_is_member");
  if (memberErr || !isMember) return json({ error: "Prístup zamietnutý" }, 403);

  const apiKey = (Deno.env.get("ANTHROPIC_API_KEY") ?? "").trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");
  if (!apiKey) return json({ error: "Chýba ANTHROPIC_API_KEY v Supabase Edge Function Secrets" }, 500);

  let body: { files?: { file_b64: string; media_type: string }[]; template?: { section: string; name: string; unit: string | null }[]; prevadzky?: string[] };
  try { body = await req.json(); } catch { return json({ error: "Neplatný JSON" }, 400); }
  const { files = [], template = [], prevadzky = [] } = body;
  if (!files.length) return json({ error: "Chýbajú fotky hárku" }, 400);
  if (files.length > 12) return json({ error: "Najviac 12 strán naraz" }, 400);

  const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
  const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const [i, f] of files.entries()) {
    blocks.push({ type: "text", text: `Strana ${i + 1}:` });
    if (f.media_type === "application/pdf") blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: f.file_b64 } });
    else if (imageTypes.includes(f.media_type as typeof imageTypes[number])) blocks.push({ type: "image", source: { type: "base64", media_type: f.media_type as typeof imageTypes[number], data: f.file_b64 } });
    else return json({ error: `Nepodporovaný formát: ${f.media_type}` }, 400);
  }
  const tpl = template.length ? template.map((t) => `${t.section} | ${t.name} | ${t.unit ?? ""}`).join("\n") : "žiadna";
  blocks.push({ type: "text", text: `Prevádzky: ${prevadzky.join(", ") || "neuvedené"}\n\nŠablóna položiek z minulej inventúry (sekcia | názov | jednotka):\n${tpl}\n\nPrepíš celý hárok.` });

  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 20000, // nad ~21k tokenov SDK vyžaduje streaming
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(Result) },
      system: SYSTEM,
      messages: [{ role: "user", content: blocks }],
    });
    if (response.stop_reason === "refusal") return json({ error: "Model odmietol spracovať hárok" }, 422);
    if (response.stop_reason === "max_tokens") return json({ error: "Odpoveď bola príliš dlhá – pošlite menej strán naraz" }, 422);
    const out = response.parsed_output;
    if (!out?.lines?.length) return json({ error: "Nepodarilo sa rozpoznať hárok" }, 422);
    return json({ data: out });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return json({ error: "Neplatný ANTHROPIC_API_KEY" }, 500);
    if (error instanceof Anthropic.RateLimitError) return json({ error: "Príliš veľa požiadaviek, skúste o chvíľu" }, 429);
    if (error instanceof Anthropic.BadRequestError) return json({ error: `Chybná požiadavka: ${error.message}` }, 400);
    if (error instanceof Anthropic.APIError) return json({ error: `Chyba API ${error.status}: ${error.message}` }, 502);
    return json({ error: String(error) }, 500);
  }
});
