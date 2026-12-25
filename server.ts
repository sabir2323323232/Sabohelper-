import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY server par set nahi hai. Settings > Secrets check karein.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Strict anti-link and anti-earning server-side comment guard
const LINK_PATTERNS = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|youtu\.be|goo\.gl|linktr\.ee|shorturl\.at|is\.gd)\b/i,
  /\b[a-z0-9-]+\.(?:com|net|org|pk|in|io|co|xyz|info|me|gg|app|site|shop|online|link|top|vip|click|club|biz|tv|cc)\b/i,
  /\b[a-z0-9-]+\s*(?:\(\s*dot\s*\)|\[\s*dot\s*\]|\s+dot\s+)\s*(?:com|net|org|pk|in|io|xyz|me)\b/i,
  /@[a-z0-9_]{4,}/i,
];

const EARNING_SPAM_PATTERNS = [
  /\bearn\s*(?:money|cash|daily|online|free|dollars?|rs|pkr)\b/i,
  /\b(?:online\s*earning|daily\s*income|passive\s*income|work\s*from\s*home|part\s*time\s*job|make\s*money|free\s*money|quick\s*money|double\s*(?:your\s*)?money|free\s*bonus|sign\s*up\s*bonus|withdrawal|withdraw\s*proof)\b/i,
  /\b(?:paisa|paise|rupay|dollar)\s*(?:kamao|kamayein|kamain|kamana|double)\b/i,
  /\b(?:ghar\s*bethe|ghar\s*baith[ey]?)\s*(?:kamao|kamayein|earning|job|work)\b/i,
  /\b(?:refer|referral|promo\s*code|invite\s*code|affiliate|airdrop|crypto|bitcoin|usdt|binance|forex|trading\s*signal|investment\s*plan|invest\s*now|roi|guaranteed\s*profit)\b/i,
  /\b(?:whatsapp\s*me|dm\s*me|inbox\s*me|msg\s*me|message\s*me|contact\s*me|call\s*me|join\s*(?:my|our)\s*(?:group|channel|team)|telegram|click\s*(?:here|link|bio)|link\s*in\s*bio)\b/i,
  /\b(?:bisp|ehsaas\s*program\s*prize|lottery|jackpot|win\s*prize|lucky\s*draw)\b/i,
];

const PHONE_SOLICIT = /(?:\+?\d[\s\-().]{0,2}){9,}\d/;

const HONEST_CORE_INSTRUCTION =
  'You are Sacha Saathi, a strictly honest everyday helper for ordinary people. NEVER lie, exaggerate, or invent fake live prices, fake brand claims, or fake facts. Always write in clear, respectful Roman Urdu mixed with simple everyday English where helpful. Whenever something is an estimate, uncertain, or blurry in a photo, clearly say so ("Ye andaza hai, confirm rate nahi" or "Photo se wazeh nahi parha ja saka"). Never promise medical cures or legal guarantees.';

const app = express();
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

// Server-side validation endpoint for community comments
app.post('/api/comments/validate', (req, res) => {
  const text = String((req.body as { text?: string })?.text || '').trim();
  if (text.length < 3 || text.length > 500) {
    res.status(400).json({ allowed: false, reason: 'Comment 3 se 500 huroof ke darmiyan hona chahiye.' });
    return;
  }
  for (const re of LINK_PATTERNS) {
    if (re.test(text)) {
      res.status(400).json({ allowed: false, reason: 'Links, websites ya handles comments mein bilkul allow nahi hain.' });
      return;
    }
  }
  for (const re of EARNING_SPAM_PATTERNS) {
    if (re.test(text)) {
      res.status(400).json({ allowed: false, reason: 'Online earning, referral, crypto ya promotion comments bilkul accept nahi hote.' });
      return;
    }
  }
  if (PHONE_SOLICIT.test(text)) {
    res.status(400).json({ allowed: false, reason: 'Phone numbers comments mein post karna allow nahi hai.' });
    return;
  }
  res.json({ allowed: true });
});

// 1. Paisa Track: Honest plain-Urdu spending advice based ONLY on user's actual numbers
app.post('/api/ai/paisa-coach', async (req, res) => {
  try {
    const { summary, entries, currency = 'Rs.' } = req.body as {
      summary?: Record<string, unknown>;
      entries?: Array<{ title: string; amount: number; category: string; dayKey: string }>;
      currency?: string;
    };
    if (!summary || !Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Pehle kam az kam 1 kharcha add karein.' });
      return;
    }
    const ai = getAiClient();
    const recent = entries.slice(0, 25).map((e) => `- ${e.dayKey}: ${e.title} (${e.category}) = ${currency} ${e.amount}`).join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: `${HONEST_CORE_INSTRUCTION} Give blunt, helpful, zero-fluff spending reality based strictly on the numbers provided. Do not invent expenses not listed.`,
      input: `Currency: ${currency}\nCalculated Summary:\n${JSON.stringify(summary)}\n\nRecent Expenses:\n${recent}\n\nSeedhi baat mein 3 short points likho:\n1) Asal haalat kya hai (budget se andar ya upar)\n2) Sab se bara leak/kharcha kahan ja raha hai\n3) Kal se 1 practical step jo paisa bachaye.`,
      generation_config: { thinking_level: 'minimal' },
    });

    res.json({ text: interaction.output_text || 'Jawab hasil nahi ho saka.' });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'AI analysis fail ho gaya.' });
  }
});

// 2. Rate & Check: Honest Product / Price / Ingredient / Fake-vs-Real Check
app.post('/api/ai/rate-check', async (req, res) => {
  try {
    const { productName, askedPrice, currency = 'Rs.', imageBase64, mimeType } = req.body as {
      productName?: string;
      askedPrice?: string;
      currency?: string;
      imageBase64?: string;
      mimeType?: string;
    };
    if (!productName?.trim() && !imageBase64) {
      res.status(400).json({ error: 'Product ka naam likhein ya us ki photo upload karein.' });
      return;
    }
    const ai = getAiClient();
    const blocks: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];

    if (imageBase64) {
      const clean = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      blocks.push({ type: 'image', mime_type: mimeType || 'image/jpeg', data: clean });
    }
    blocks.push({
      type: 'text',
      text: `Product / Description: "${String(productName || 'Identify from image').slice(0, 200)}"\nSeller Asked Price: ${askedPrice ? `${currency} ${askedPrice}` : 'Not provided'}\n\nHonestly evaluate:\n1) **Ye kya cheez hai** (agar photo saaf na ho to saaf likho ke wazeh nahi).\n2) **Andazatan market rate range (${currency})** — saaf likho ke ye general estimate hai, live store quote nahi, aur agar puchi hui keemat zyada lagti hai to seedha batao.\n3) **Dhoka / Sehat Red Flags** (agar label/ingredients nazar aa rahe hain to sugar, palm oil, hidden additives, fake/copy nishaniyan batao; agar nahi dikh rahe to kya check karna chahiye wo batao).\n4) **Behtar / Sasta Mashwara** (2 honest options).`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: HONEST_CORE_INSTRUCTION,
      input: blocks,
      generation_config: { thinking_level: 'minimal' },
    });

    res.json({ text: interaction.output_text || 'Check mukammal nahi ho saka.' });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Product check fail ho gaya.' });
  }
});

// 3. Life Locker: Honest Q&A strictly over the user's OWN saved records
app.post('/api/ai/locker-ask', async (req, res) => {
  try {
    const { question, items } = req.body as {
      question?: string;
      items?: Array<{ title: string; content: string; tag: string; createdAt: number }>;
    };
    if (!question?.trim()) {
      res.status(400).json({ error: 'Apna sawal likhein.' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Aap ke Life Locker mein abhi kuch save nahi hai.' });
      return;
    }

    const ai = getAiClient();
    const corpus = items
      .slice(0, 60)
      .map((it, idx) => `[#${idx + 1} | ${it.tag}] ${it.title}: ${String(it.content).slice(0, 500)}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: `${HONEST_CORE_INSTRUCTION} STRICT RULE: Answer ONLY using the user's saved locker entries below. If the answer is NOT in the saved entries, honestly reply "Ye maloomat aap ke saved Life Locker mein mojood nahi hai." Never guess or fabricate numbers, IDs, or medicine names.`,
      input: `Saved Life Locker Records:\n${corpus}\n\nUser Question: ${String(question).slice(0, 300)}`,
      generation_config: { thinking_level: 'minimal' },
    });

    res.json({ text: interaction.output_text || 'Ye maloomat locker mein nahi mili.' });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Locker search fail ho gaya.' });
  }
});

// 4. Aaj Ka Khana: Practical dishes ONLY from available home ingredients
app.post('/api/ai/khana-suggest', async (req, res) => {
  try {
    const { ingredients, timeLimit = '20-30 min', imageBase64, mimeType } = req.body as {
      ingredients?: string;
      timeLimit?: string;
      imageBase64?: string;
      mimeType?: string;
    };
    if (!ingredients?.trim() && !imageBase64) {
      res.status(400).json({ error: 'Ghar mein mojood cheezein likhein ya fridge/kitchen ki photo upload karein.' });
      return;
    }

    const ai = getAiClient();
    const blocks: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];
    if (imageBase64) {
      const clean = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      blocks.push({ type: 'image', mime_type: mimeType || 'image/jpeg', data: clean });
    }
    blocks.push({
      type: 'text',
      text: `Available ingredients text: "${String(ingredients || 'Look closely at the photo').slice(0, 400)}"\nPreferred cooking time: ${timeLimit}\n\nHonestly suggest **3 simple, tasty Desi/everyday dishes** using mainly these ingredients:\n- For each dish give: **Naam**, **Kitna waqt lagega**, **Missing cheez (agar koi ho — sirf 1-2 choti cheez)**, aur **Asaan step-by-step tareeqa**.\n- Agar photo se sabzi/items wazeh na hon to pehle saaf batayein ke kya nazar aya aur kya andaza hai.\n- End mein 1 honest saving tip dein taake khana zaya na ho.`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: HONEST_CORE_INSTRUCTION,
      input: blocks,
      generation_config: { thinking_level: 'minimal' },
    });

    res.json({ text: interaction.output_text || 'Recipe nahi mil saki.' });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Khana suggestion fail ho gaya.' });
  }
});

// 5. Samjhao Mujhe: Plain Roman Urdu explainer for reports, bills, notices, contracts
app.post('/api/ai/samjhao', async (req, res) => {
  try {
    const { text, docType = 'Auto-detect', imageBase64, mimeType } = req.body as {
      text?: string;
      docType?: string;
      imageBase64?: string;
      mimeType?: string;
    };
    if (!text?.trim() && !imageBase64) {
      res.status(400).json({ error: 'Kaghaz/report ka text paste karein ya saaf photo upload karein.' });
      return;
    }

    const ai = getAiClient();
    const blocks: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];
    if (imageBase64) {
      const clean = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      blocks.push({ type: 'image', mime_type: mimeType || 'image/jpeg', data: clean });
    }
    blocks.push({
      type: 'text',
      text: `Document Type: ${docType}\nPasted Text:\n${String(text || '(see attached image)').slice(0, 3000)}\n\nIs kaghaz/report/message ko aam insaan ke liye seedhi Roman Urdu mein samjhao:\n1) **Asal Matlab Kya Hai?** (normal hai ya tension ki baat?)\n2) **Chupa Hua Risk / Fine / Trap?** (koi penalty, abnormal value, deadline, ya auto-renewal?)\n3) **Agla Exact Step Kya Lein?**\n4) Agar koi lafz ya number parha na ja sake to seedha likho "ye hissa saaf nahi hai" — bilkul andaza mat lagao. Medical/legal maamlon mein doctor/wakeel se confirm karne ka honest mashwara zaroor do.`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: HONEST_CORE_INSTRUCTION,
      input: blocks,
      generation_config: { thinking_level: 'minimal' },
    });

    res.json({ text: interaction.output_text || 'Document samjha nahi ja saka.' });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Samjhao analysis fail ho gaya.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sacha Saathi server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
