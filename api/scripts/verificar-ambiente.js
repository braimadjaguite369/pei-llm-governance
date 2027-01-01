// Verifica se o ambiente está pronto. Executar na pasta api: npm run verificar
// Só lê: não cria nem altera dados. O mock-llm e a API têm de estar a correr.
require("dotenv").config({ quiet: true });
const { MongoClient } = require("mongodb");

const LLM_URL = process.env.LLM_URL || "http://localhost:4000";
const API_URL = `http://localhost:${process.env.PORT || 3000}`;
const ESPERA_MS = 8000;

function verificarNode() {
  const [maior, menor] = process.versions.node.split(".").map(Number);
  if (maior < 20 || (maior === 20 && menor < 19)) throw new Error(`versão ${process.versions.node}; instalar a versão LTS atual`);
  return process.versions.node;
}

function verificarEnv() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("falta MONGODB_URI; copiar .env.example para .env e preencher");
  if (/[<>]/.test(uri)) throw new Error("MONGODB_URI ainda tem os marcadores < > do exemplo");
  return "MONGODB_URI preenchido";
}

async function verificarMongo() {
  verificarEnv();
  const cliente = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: ESPERA_MS });
  try {
    await cliente.connect();
    const bd = cliente.db(process.env.DB_NAME || "nortecsoft");
    await bd.command({ ping: 1 });
    const { version } = await bd.admin().serverInfo();
    return `MongoDB ${version}, base de dados "${bd.databaseName}"`;
  } finally {
    await cliente.close();
  }
}

async function verificarHttp(url, descricao) {
  let resposta;
  try {
    resposta = await fetch(url, { signal: AbortSignal.timeout(ESPERA_MS) });
  } catch {
    throw new Error(`${url} não respondeu; confirmar que está a correr`);
  }
  if (!resposta.ok) throw new Error(`${url} respondeu ${resposta.status}`);
  return descricao(resposta);
}

const verificacoes = [
  ["Node.js", verificarNode],
  ["Ficheiro .env", verificarEnv],
  ["MongoDB", verificarMongo],
  ["mock-llm", () => verificarHttp(`${LLM_URL}/v1/modelos`, async r => `${(await r.json()).length} modelos disponíveis`)],
  ["API /docs", () => verificarHttp(`${API_URL}/docs/`, () => `${API_URL}/docs`)]
];

(async () => {
  let falhas = 0;
  for (const [nome, verificar] of verificacoes) {
    try {
      console.log(`OK     ${nome}: ${await verificar()}`);
    } catch (erro) {
      falhas++;
      console.log(`FALHA  ${nome}: ${erro.message}`);
    }
  }
  console.log(falhas ? `\n${falhas} verificação(ões) por resolver.` : "\nAmbiente pronto.");
  process.exitCode = falhas ? 1 : 0;
})();
