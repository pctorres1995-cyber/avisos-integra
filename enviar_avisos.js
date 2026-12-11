// Robô de avisos do App Integra (roda no GitHub Actions, de seg a sáb).
//   14h → cada fiscal escalado que ainda não lançou nada no dia recebe um aviso no celular.
//   16h → coordenação (admin/monitor/leitura) recebe o resumo de quem está pendente.
// Uso:  node enviar_avisos.js fiscais|resumo [--teste]     (--teste: só mostra, não envia)
// Credencial: variável de ambiente FIREBASE_SA com o JSON da conta de serviço (segredo do GitHub).
// A regra de "lançou" é a mesma do app (aba Pendências): qualquer lançamento do dia em
// lancamentos, escavacao, transf, arrebentamentos, cavas ou asfalto, pelo nome do fiscal.
"use strict";
const path = require("path");
const APP = "https://integra-1a1-1b1.web.app/";
const COLS = ["lancamentos", "escavacao", "transf", "arrebentamentos", "cavas", "asfalto"];

// ---- mesmas regras do app ----
function hojeSP(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p; // AAAA-MM-DD
}
function trabalhaNoDia(escala, iso) {
  if (!escala) return false; const d = new Date(iso + "T12:00:00Z").getUTCDay();
  return escala === "seg-sex" ? d >= 1 && d <= 5 : d >= 2 && d <= 6;
}
function tokNome(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(x => x.length > 1); }
function ehDoFiscal(nomeRec, nome) {
  const a = tokNome(nomeRec); if (!a.length) return false; const b = tokNome(nome);
  if (!b.length || !a.includes(b[0])) return false; return a.length === 1 || b.slice(1).some(x => a.includes(x));
}
// equipe: [{email,nome,escala,resumo}] · lancs: registros do dia (qualquer coleção, com .fiscal)
function pendentes(equipe, lancs, hoje) {
  return equipe.filter(u => trabalhaNoDia(u.escala, hoje) && !lancs.some(r => ehDoFiscal(r.fiscal, u.nome)));
}
function mensagens(modo, equipe, lancs, hoje) {
  const br = hoje.split("-").reverse().join("/"), pend = pendentes(equipe, lancs, hoje), out = [];
  if (modo === "fiscais") {
    pend.forEach(u => out.push({ email: u.email, title: "⏰ Lançamento pendente — " + br,
      body: u.nome.split(" ")[0] + ", você ainda não lançou o avanço de hoje. Abra o app e lance (se não houve atividade, registre 0 m com o motivo).", url: APP }));
  } else if (modo === "resumo" && pend.length) {
    const nomes = pend.map(u => u.nome.split(" ")[0]).join(", ");
    equipe.filter(u => u.resumo).forEach(u => out.push({ email: u.email, title: "📋 " + pend.length + " fiscal(is) sem lançamento — " + br,
      body: nomes + ". Toque para ver a aba Pendências.", url: APP + "#pend" }));
  }
  return { pend, out };
}

async function main() {
  const modo = process.argv[2], teste = process.argv.includes("--teste");
  if (!["fiscais", "resumo"].includes(modo)) { console.error("Uso: node enviar_avisos.js fiscais|resumo [--teste]"); process.exit(2); }
  const equipe = require(path.join(__dirname, "equipe.json")), hoje = hojeSP();
  const admin = require("firebase-admin");
  if (!process.env.FIREBASE_SA) { console.error("Falta a variável FIREBASE_SA (segredo do GitHub com a chave da conta de serviço)."); process.exit(2); }
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const db = admin.firestore();
  const lancs = [];
  for (const c of COLS) (await db.collection(c).where("data", "==", hoje).get()).forEach(d => lancs.push(d.data()));
  const { pend, out } = mensagens(modo, equipe, lancs, hoje);
  console.log(`${hoje} · modo ${modo} · ${lancs.length} lançamentos no dia · ${pend.length} pendente(s): ${pend.map(u => u.nome).join(", ") || "nenhum"}`);
  if (!out.length) { console.log("Nada a enviar."); return; }
  const tokSnap = await db.collection("push_tokens").get(), toks = tokSnap.docs.map(d => ({ ref: d.ref, ...d.data() }));
  const envios = [];
  out.forEach(m => toks.filter(t => t.email === m.email).forEach(t => envios.push({ t, m })));
  const semAparelho = out.filter(m => !toks.some(t => t.email === m.email)).map(m => m.email);
  if (semAparelho.length) console.log("Sem aviso ativado no celular: " + semAparelho.join(", "));
  if (teste) { envios.forEach(e => console.log("[teste] → " + e.m.email + ": " + e.m.title)); return; }
  if (!envios.length) { console.log("Ninguém com aviso ativado para receber."); return; }
  const res = await admin.messaging().sendEach(envios.map(({ t, m }) => ({
    token: t.token, data: { title: m.title, body: m.body, url: m.url },
    webpush: { headers: { Urgency: "high", TTL: "14400" }, fcmOptions: { link: m.url } } })));
  let ok = 0;
  for (let i = 0; i < res.responses.length; i++) {
    const r = res.responses[i];
    if (r.success) { ok++; continue; }
    const cod = r.error && r.error.code;
    console.log("Falhou para " + envios[i].m.email + ": " + cod);
    if (cod === "messaging/registration-token-not-registered" || cod === "messaging/invalid-registration-token") await envios[i].t.ref.delete();
  }
  console.log(`Enviados: ${ok}/${envios.length}`);
}

module.exports = { hojeSP, trabalhaNoDia, ehDoFiscal, pendentes, mensagens };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
