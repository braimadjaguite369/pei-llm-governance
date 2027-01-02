// Testa as políticas com os dados de referência. Executar na pasta api: npm run testar:politicas
// O consumo de teste é escrito dentro de uma transação que é sempre anulada: nada fica gravado.
require("dotenv").config({ quiet: true });
const db = require("../lib/db");
const { aplicarPoliticas } = require("../lib/politicas");

// Pedido de partida, que respeita todas as políticas (a T01 tem 6 € por mês e pode usar M1, M2 e M3)
const BASE = { equipaId: "T01", userId: "U001", projetoId: "P01", modeloId: "M2", classificacaoDados: "interno" };

// [descrição, o que muda em relação à BASE, gasto da equipa neste mês, motivo esperado]
const CASOS = [
  ["pedido que respeita tudo",                 {},                                       0,    null],
  ["dados abaixo do máximo do modelo",         { classificacaoDados: "publico" },        0,    null],
  ["dados confidenciais no M5 (T04)",          { equipaId: "T04", userId: "U004", projetoId: "P07", modeloId: "M5", classificacaoDados: "confidencial" }, 0, null],
  ["equipa que não existe",                    { equipaId: "T99" },                      0,    "referencia_invalida"],
  ["programador de outra equipa",              { userId: "U002" },                       0,    "referencia_invalida"],
  ["projeto de outra equipa",                  { projetoId: "P03" },                     0,    "referencia_invalida"],
  ["modelo fora da lista da equipa",           { modeloId: "M4" },                       0,    "modelo_nao_autorizado"],
  ["modelo que não existe",                    { modeloId: "M9" },                       0,    "modelo_nao_autorizado"],
  ["dados confidenciais num modelo até interno", { classificacaoDados: "confidencial" }, 0,    "dados_confidenciais"],
  ["gasto logo abaixo do orçamento",           {},                                       5.99, null],
  ["gasto igual ao orçamento",                 {},                                       6,    "orcamento_esgotado"],
  ["gasto acima do orçamento",                 {},                                       6.01, "orcamento_esgotado"],
  ["dois motivos: fica o primeiro",            { modeloId: "M4" },                       6,    "modelo_nao_autorizado"]
];

const mesAtual = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit" })
  .formatToParts(new Date()).filter(p => p.type !== "literal").map(p => p.value).join("-");

async function testar(sessao, [descricao, mudancas, gasto, esperado]) {
  const pedido = { ...BASE, ...mudancas };
  sessao.startTransaction();
  try {
    await db.obterBd().collection("consumo_mensal").updateOne(
      { _id: `${pedido.equipaId}_${mesAtual}` },
      { $set: { equipaId: pedido.equipaId, mes: mesAtual, custoEUR: gasto } },
      { upsert: true, session: sessao }
    );
    const decisao = await aplicarPoliticas(pedido, { session: sessao });
    const obtido = decisao.aceite ? null : decisao.motivoRejeicao;
    const certo = obtido === esperado;
    console.log(`${certo ? "OK   " : "FALHA"}  ${descricao}: ${obtido ?? "aceite"}${certo ? "" : ` (esperado: ${esperado ?? "aceite"})`}`);
    return certo;
  } finally {
    await sessao.abortTransaction();
  }
}

(async () => {
  await db.ligar();
  const cliente = db.obterBd().client;
  const sessao = cliente.startSession();
  let falhas = 0;
  try {
    for (const caso of CASOS) if (!await testar(sessao, caso)) falhas++;
  } finally {
    await sessao.endSession();
    await cliente.close();
  }
  console.log(falhas ? `\n${falhas} caso(s) com resultado inesperado.` : "\nPolíticas a funcionar.");
  process.exitCode = falhas ? 1 : 0;
})().catch(erro => {
  console.error(`\nERRO: ${erro.message}`);
  process.exit(1);
});
