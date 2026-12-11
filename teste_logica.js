// Teste da regra de envio sem banco e sem enviar nada: node teste_logica.js
const { mensagens, trabalhaNoDia, ehDoFiscal, hojeSP, feriado } = require("./enviar_avisos");
const assert = require("assert");
const eq = [
  { email: "a@x", nome: "Allan Silas Campioni Soares", escala: "seg-sex", resumo: false },
  { email: "k@x", nome: "Kauan Santos de Andrade Lima", escala: "ter-sab", resumo: false },
  { email: "t@x", nome: "Thiago Caetano Ferreira", escala: "seg-sex", resumo: false },
  { email: "p@x", nome: "Paulo Freitas", escala: "", resumo: true },
];
assert.equal(trabalhaNoDia("seg-sex", "2026-12-14"), true);   // segunda
assert.equal(trabalhaNoDia("ter-sab", "2026-12-14"), false);  // segunda, folga do ter–sáb
assert.equal(trabalhaNoDia("ter-sab", "2026-12-12"), true);   // sábado
assert.equal(trabalhaNoDia("seg-sex", "2026-12-12"), false);
assert.equal(ehDoFiscal("Allan", "Allan Silas Campioni Soares"), true);
assert.equal(ehDoFiscal("Allan Soares", "Allan Silas Campioni Soares"), true);
assert.equal(ehDoFiscal("Allan Pereira", "Allan Silas Campioni Soares"), false);
// segunda: Allan lançou; Thiago não; Kauan de folga
let r = mensagens("fiscais", eq, [{ fiscal: "Allan Soares" }], "2026-12-14");
assert.deepEqual(r.out.map(m => m.email), ["t@x"]);
// quinta: Kauan e Thiago pendentes → resumo só para o Paulo
r = mensagens("resumo", eq, [{ fiscal: "Allan" }], "2026-12-10");
assert.deepEqual(r.pend.map(u => u.email), ["k@x", "t@x"]);
assert.deepEqual(r.out.map(m => m.email), ["p@x"]); assert.ok(r.out[0].body.startsWith("Kauan, Thiago"));
// todos lançaram → nada
assert.equal(mensagens("resumo", eq, [{ fiscal: "Allan" }, { fiscal: "Thiago Ferreira" }, { fiscal: "Kauan Lima" }], "2026-12-10").out.length, 0);
assert.match(hojeSP(new Date("2026-12-12T02:00:00Z")), /^2026-12-11$/); // 23h de 11/12 em SP
// feriados
assert.equal(feriado("2026-12-25"), true); assert.equal(feriado("2026-04-03"), true);   // Sexta Santa 2026
assert.equal(feriado("2026-06-04"), true); assert.equal(feriado("2027-02-09"), true);   // Corpus Christi 2026, Carnaval 2027
assert.equal(feriado("2026-12-14"), false); assert.equal(trabalhaNoDia("seg-sex", "2026-11-20"), false);
assert.equal(mensagens("fiscais", eq, [], "2026-12-25").out.length, 0);
console.log("OK — regra de envio conferida (15 casos, com feriados)");
