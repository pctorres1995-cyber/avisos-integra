// Robô diário do App Integra (GitHub Actions, 03h de São Paulo):
//  1) BACKUP: copia todas as coleções de dados (sem as fotos) para backup/backup_AAAA-MM-DD.json.gz,
//     que o GitHub guarda como "artifact" por 30 dias (aba Actions → execução → Artifacts).
//  2) USO DO BANCO: conta os documentos de cada coleção (inclusive fotos), estima o espaço ocupado
//     e grava o resultado em sistema/uso, que o admin vê no app (Gerencial → "📦 Uso do banco e backup").
// Credencial: variável FIREBASE_SA (segredo do GitHub). Teste local sem banco: node backup_uso.js --simular
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");

const LIMITE_MB = 1024;                       // plano gratuito (Spark): 1 GiB de armazenamento no Firestore
const AMOSTRA = 25;                           // documentos lidos por coleção para estimar o tamanho médio
const FATOR_INDICE = 1.25;                    // folga para os índices automáticos do Firestore (estimativa)
const ehFoto = c => /^fotos/.test(c);         // fotos ficam fora do backup diário (são grandes); só entram na conta do espaço

function hojeSP() { return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); }
function tamanhoDoc(id, dados) { return Buffer.byteLength(String(id)) + Buffer.byteLength(JSON.stringify(dados || {})) + 32; }

async function executar(db, opc = {}) {
  const hoje = opc.hoje || hojeSP(), cols = (await db.listCollections()).map(c => c.id).sort();
  const uso = [], backup = {}; let docsBackup = 0;
  for (const nome of cols) {
    const col = db.collection(nome);
    const n = (await col.count().get()).data().count;
    let media = 0;
    if (ehFoto(nome)) {
      const am = await col.limit(AMOSTRA).get(); let soma = 0; am.forEach(d => soma += tamanhoDoc(d.id, d.data()));
      media = am.size ? soma / am.size : 0;
    } else {
      const tudo = await col.get(); let soma = 0; backup[nome] = [];
      tudo.forEach(d => { const o = d.data(); soma += tamanhoDoc(d.id, o); backup[nome].push({ _id: d.id, ...o }); });
      docsBackup += tudo.size; media = tudo.size ? soma / tudo.size : 0;
    }
    uso.push({ nome, n, mb: +(n * media * FATOR_INDICE / 1048576).toFixed(2), fotos: ehFoto(nome) });
  }
  uso.sort((a, b) => b.mb - a.mb);
  const totalMB = +uso.reduce((s, c) => s + c.mb, 0).toFixed(1), pct = +(totalMB / LIMITE_MB * 100).toFixed(1);
  // arquivo de backup (compactado)
  const pasta = opc.pasta || path.join(__dirname, "backup"); fs.mkdirSync(pasta, { recursive: true });
  const arquivo = path.join(pasta, `backup_${hoje}.json.gz`);
  const conteudo = JSON.stringify({ app: "Apontamento Integra", geradoEm: new Date().toISOString(), dia: hoje, semFotos: true, colecoes: backup });
  fs.writeFileSync(arquivo, zlib.gzipSync(conteudo));
  const kb = Math.round(fs.statSync(arquivo).size / 1024);
  const resumo = { id: "uso", dia: hoje, em: new Date().toISOString(), totalMB, limiteMB: LIMITE_MB, pct, colecoes: uso,
    backup: { dia: hoje, docs: docsBackup, colecoes: Object.keys(backup).length, kb, arquivo: path.basename(arquivo) } };
  if (!opc.semGravar) await db.collection("sistema").doc("uso").set(resumo);
  return resumo;
}

// banco de mentira para testar sem credencial
function bancoSimulado() {
  const dados = { lancamentos: 120, trechos: 40, escavacao: 60, historico: 300, fotos: 400, fotos_lig: 250, sistema: 1 };
  const docs = c => Array.from({ length: dados[c] }, (_, i) => ({ id: c + i, data: () => ({ id: c + i, d: ehFoto(c) ? "x".repeat(90000) : "registro de teste " + i }) }));
  const snap = arr => ({ size: arr.length, forEach: f => arr.forEach(f) });
  const col = c => ({ count: () => ({ get: async () => ({ data: () => ({ count: dados[c] || 0 }) }) }),
    limit: n => ({ get: async () => snap(docs(c).slice(0, n)) }), get: async () => snap(docs(c)),
    doc: () => ({ set: async () => {} }) });
  return { listCollections: async () => Object.keys(dados).map(id => ({ id })), collection: col };
}

async function main() {
  const simular = process.argv.includes("--simular");
  let db;
  if (simular) db = bancoSimulado();
  else {
    if (!process.env.FIREBASE_SA) { console.error("Falta a variável FIREBASE_SA (segredo do GitHub com a chave da conta de serviço)."); process.exit(2); }
    const admin = require("firebase-admin");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
    db = admin.firestore();
  }
  const r = await executar(db, { semGravar: simular });
  console.log(`Uso do banco (estimativa): ${r.totalMB} MB de ${r.limiteMB} MB (${r.pct}%)`);
  r.colecoes.forEach(c => console.log(`  ${c.nome.padEnd(18)} ${String(c.n).padStart(6)} docs  ${String(c.mb).padStart(8)} MB${c.fotos ? "  (fotos)" : ""}`));
  console.log(`Backup: ${r.backup.docs} documentos de ${r.backup.colecoes} coleções → ${r.backup.arquivo} (${r.backup.kb} KB)`);
  if (r.pct >= 70) console.log("⚠ ATENÇÃO: uso acima de 70% do limite gratuito.");
}

if (require.main === module) main().catch(e => { console.error("Falha:", e.message || e); process.exit(1); });
module.exports = { executar, bancoSimulado };
