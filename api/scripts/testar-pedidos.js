// Testa o POST /pedidos do princípio ao fim. Executar na pasta api: npm run testar:pedidos
// O mock-llm tem de estar a correr. A API não: o teste arranca a sua, na porta 3100.
// Usa uma base de dados à parte (nortecsoft_testes), que é limpa no início e no fim.
require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { MongoClient } = require("mongodb");

const API = path.join(__dirname, "..");
const BD_REAL = process.env.DB_NAME || "nortecsoft";
const BD_TESTES = "nortecsoft_testes";
const REFERENCIA = ["equipas", "modelos", "utilizadores", "projetos", "templates"];
const LLM_DESLIGADO = "http://localhost:9";      // ninguém responde nesta porta

const ler = ficheiro => fs.readFileSync(path.join(API, "exemplos", ficheiro), "utf8");
const trocar = (xml, de, para) => {
  if (!xml.includes(de)) throw new Error(`o exemplo já não contém ${de}`);
  return xml.replace(de, para);
};

let falhas = 0;
function verificar(descricao, obtido, esperado) {
  const certo = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!certo) falhas++;
  console.log(`${certo ? "OK   " : "FALHA"}  ${descricao}${certo ? "" : `: obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

// Arranca a API noutra porta, ligada à base de dados de testes
async function arrancarApi(porta, llmUrl) {
  const processo = spawn(process.execPath, ["app.js"], {
    cwd: API,
    env: { ...process.env, PORT: porta, DB_NAME: BD_TESTES, LLM_URL: llmUrl },
    stdio: ["ignore", "ignore", "inherit"]
  });
  const url = `http://localhost:${porta}`;
  for (let i = 0; i < 60; i++) {
    if (processo.exitCode !== null) break;
    try { await fetch(`${url}/docs/`); return { processo, url }; } catch { await new Promise(r => setTimeout(r, 500)); }
  }
  processo.kill();
  throw new Error(`a API de teste não arrancou na porta ${porta}`);
}

async function enviar(api, xml) {
  const resposta = await fetch(`${api.url}/pedidos`, { method: "POST", headers: { "Content-Type": "application/xml" }, body: xml });
  return { status: resposta.status, corpo: await resposta.json() };
}

async function limpar(bd) {
  for (const nome of [...REFERENCIA, "landing_pedidos", "consumo_mensal"]) await bd.collection(nome).drop();
}

(async () => {
  const llm = process.env.LLM_URL || "http://localhost:4000";
  await fetch(`${llm}/v1/modelos`).catch(() => { throw new Error(`o mock-llm não responde em ${llm}; correr npm start na pasta mock-llm`); });

  const cliente = await new MongoClient(process.env.MONGODB_URI).connect();
  const bd = cliente.db(BD_TESTES);
  const apis = [];
  try {
    await limpar(bd);
    for (const nome of REFERENCIA)
      await bd.collection(nome).insertMany(await cliente.db(BD_REAL).collection(nome).find().toArray());

    const api = await arrancarApi(3100, llm);
    apis.push(api);
    const apiSemModelo = await arrancarApi(3101, LLM_DESLIGADO);
    apis.push(apiSemModelo);

    const pedidos = bd.collection("landing_pedidos");
    const consumo = async equipaId => bd.collection("consumo_mensal").findOne({ equipaId });
    const valido = ler("validos/pedido-1.1-criterios.xml");      // R024216, equipa T03, modelo M2
    const comId = id => trocar(valido, 'id="R024216"', `id="${id}"`);

    // 1. Pedido aceite
    const primeiro = await enviar(api, valido);
    verificar("pedido válido: 201", primeiro.status, 201);
    const { tokensInput, tokensOutput, custoEUR } = primeiro.corpo;
    verificar("custo = tokens x preços do M2 (1 € e 4 €)", custoEUR, Number(((tokensInput * 1 + tokensOutput * 4) / 1e6).toFixed(8)));
    const guardado = await pedidos.findOne({ _id: "R024216" });
    verificar("guardado com o XML original", guardado.xmlOriginal, valido);
    verificar("consumo da T03 igual ao custo", (await consumo("T03")).custoEUR, custoEUR);

    // 2. O consumo soma
    const segundo = await enviar(api, comId("R900001"));
    const soma = await consumo("T03");
    verificar("segundo pedido: o consumo soma os dois", [soma.pedidos, soma.custoEUR], [2, Number((custoEUR + segundo.corpo.custoEUR).toFixed(8))]);

    // 3. Identificador repetido
    verificar("mesmo identificador: 409", (await enviar(api, valido)).status, 409);

    // 4. Aviso do máximo de tokens
    const curto = trocar(comId("R900002"), "<maxTokensResposta>1000<", "<maxTokensResposta>100<");
    const comAviso = await enviar(api, curto);
    verificar("resposta acima do máximo de tokens: 201 com aviso", [comAviso.status, comAviso.corpo.avisos.length], [201, 1]);

    // 5. Recusas: resposta certa, registo com o motivo e consumo sem mudar
    const antes = await consumo("T03");
    const recusas = [
      ["xsd_invalido", 400, ler("invalidos/pedido-sem-equipa.xml")],
      ["xsd_invalido", 400, ler("invalidos/pedido-mal-formado.xml")],
      ["referencia_invalida", 400, ler("politicas/referencia-invalida.xml")],
      ["referencia_invalida", 400, trocar(comId("R900003"), "<templateVersao>2<", "<templateVersao>9<")],
      ["modelo_nao_autorizado", 403, ler("politicas/modelo-nao-autorizado.xml")],
      ["dados_confidenciais", 403, ler("politicas/dados-confidenciais.xml")]
    ];
    for (const [motivo, status, xml] of recusas) {
      const { status: obtido, corpo } = await enviar(api, xml);
      const registos = await pedidos.countDocuments({ xmlOriginal: xml, estado: "rejeitado", motivoRejeicao: motivo });
      verificar(`${motivo}: ${status} e registado`, [obtido, corpo.erro, registos], [status, motivo, 1]);
    }

    // 6. Modelo desligado: fica registado e pode ser repetido com o mesmo identificador
    const semModelo = await enviar(apiSemModelo, comId("R900004"));
    verificar("modelo desligado: 502", [semModelo.status, semModelo.corpo.erro], [502, "modelo_indisponivel"]);
    verificar("modelo desligado: registado como falhou", await pedidos.countDocuments({ pedidoId: "R900004", estado: "falhou" }), 1);
    verificar("recusas e falhas não mudam o consumo", (await consumo("T03")).custoEUR, antes.custoEUR);
    verificar("o mesmo pedido, com o modelo ligado: 201", (await enviar(api, comId("R900004"))).status, 201);

    // 7. Orçamento esgotado pelo consumo registado
    await bd.collection("equipas").updateOne({ _id: "T03" }, { $set: { orcamentoMensalEUR: antes.custoEUR } });
    const esgotado = await enviar(api, comId("R900005"));
    verificar("orçamento gasto: 403", [esgotado.status, esgotado.corpo.erro], [403, "orcamento_esgotado"]);
  } finally {
    for (const { processo } of apis) processo.kill();
    await limpar(bd);
    await cliente.close();
  }
  console.log(falhas ? `\n${falhas} verificação(ões) com resultado inesperado.` : "\nPOST /pedidos a funcionar.");
  process.exitCode = falhas ? 1 : 0;
})().catch(erro => {
  console.error(`\nERRO: ${erro.message}`);
  process.exitCode = 1;
});
