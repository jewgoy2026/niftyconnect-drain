// Notificador de drain_hits: roda no GitHub Actions (passo "Notify hits").
// Compara drain_hits no Supabase com monitor/seen_hits.json (commitado) e,
// pra cada hit novo, dispara um webhook no Codex (thread wake) e tenta criar
// uma issue no repo via API (se GITHUB_TOKEN do Actions disponível).
// Saída: imprime resumo pra aparecer no log do Actions.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEEN_FILE = path.join(__dirname, "seen_hits.json");
const sbUrl = process.env.SUPABASE_URL;
const sbKey = process.env.SUPABASE_SERVICE_KEY;
const webhookUrl = process.env.CODEX_WEBHOOK_URL || "";
const ghRepo = process.env.GITHUB_REPOSITORY || "";
const ghToken = process.env.GH_PAT || process.env.GITHUB_TOKEN || "";

let seen = {};
try { seen = JSON.parse(fs.readFileSync(SEEN_FILE, "utf8")); } catch { seen = {}; }

async function sbGet(table, query = "") {
  const r = await fetch(`${sbUrl}/rest/v1/${table}?select=*&${query}`, {
    headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
  });
  if (!r.ok) throw new Error(`${table} ${r.status}: ${(await r.text()).slice(0, 120)}`);
  return r.json();
}

const hits = await sbGet("drain_hits", "order=matched_at.asc");
console.log(`drain_hits total no Supabase: ${hits.length}`);

const newHits = hits.filter((h) => !seen[String(h.id)]);
if (newHits.length === 0) {
  console.log("nenhum hit novo — nada a notificar.");
  fs.writeFileSync(SEEN_FILE, JSON.stringify(seen, null, 2) + "\n");
  process.exit(0);
}

const lines = [];
for (const h of newHits) {
  seen[String(h.id)] = true;
  lines.push(`HIT ${h.id}: victim=${h.victim} nft=${h.nft_contract} token=${h.token_id} tx=${h.tx_hash} blk=${h.block_num}`);
}
console.log(lines.join("\n"));

// 1) Webhook Codex (se configurado)
if (webhookUrl) {
  try {
    const r = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "drain_hit",
        count: newHits.length,
        hits: newHits.map((h) => ({ id: h.id, victim: h.victim, nft: h.nft_contract, token: h.token_id, tx: h.tx_hash })),
      }),
    });
    console.log("codex webhook:", r.status);
  } catch (e) { console.log("codex webhook err", String(e).slice(0, 100)); }
}

// 2) Issue no GitHub (se token disponível)
if (ghRepo && ghToken) {
  try {
    const body = [
      `## 🎯 Dreno(s) novo(s) — ${newHits.length}`,
      "",
      ...newHits.map((h) => `- victim \`${h.victim}\` | NFT \`${h.nft_contract}\` #${h.token_id} | tx [\`${h.tx_hash.slice(0, 12)}…\`](https://etherscan.io/tx/${h.tx_hash}) | bloco ${h.block_num}`),
      "",
      "_detectado pelo monitor (Actions + Supabase)_",
    ].join("\n");
    const r = await fetch(`https://api.github.com/repos/${ghRepo}/issues`, {
      method: "POST",
      headers: { authorization: `Bearer ${ghToken}`, acceptance: "application/vnd.github+json", "content-type": "application/json" },
      body: JSON.stringify({ title: `🎯 Dreno: ${newHits.length} hit(s)`, body, labels: ["drain"] }),
    });
    console.log("github issue:", r.status, r.ok ? (await r.json()).html_url : (await r.text()).slice(0, 120));
  } catch (e) { console.log("github issue err", String(e).slice(0, 100)); }
} else {
  console.log("github issue: sem repo/token (ok — webhook basta)");
}

fs.writeFileSync(SEEN_FILE, JSON.stringify(seen, null, 2) + "\n");
