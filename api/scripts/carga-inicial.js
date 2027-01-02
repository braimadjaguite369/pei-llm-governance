// Carga inicial dos CSV no MongoDB. Executar na pasta api: npm run carga
// Pode ser repetido: uma coleção de entrada que já tenha documentos não é importada outra vez.
require("dotenv").config({ quiet: true });
const { spawnSync } = require("child_process");
const path = require("path");
const { MongoClient } = require("mongodb");

const URI = process.env.MONGODB_URI;
const BD = process.env.DB_NAME || "nortecsoft";
const RAIZ = path.join(__dirname, "..", "..");

// Número de linhas de dados de cada CSV (sem o cabeçalho)
const FICHEIROS = {
  equipas: 6,
  modelos: 5,
  utilizadores: 48,
  projetos: 14,
  templates: 10,
  pedidos: 24235,
  avaliacoes: 14417
};

function executar(programa, argumentos) {
  const { error, status } = spawnSync(programa, argumentos, { stdio: "inherit" });
  if (error?.code === "ENOENT") throw new Error(`o programa ${programa} não foi encontrado no PATH`);
  if (error) throw new Error(`não foi possível executar ${programa} (${error.code})`);
  if (status !== 0) throw new Error(`${programa} terminou com erro (ver a mensagem acima)`);
}

async function importar(bd, nome) {
  const colecao = `landing_${nome}`;
  const existentes = await bd.collection(colecao).countDocuments();
  if (existentes > 0) {
    console.log(`SALTA  ${colecao}: já tem ${existentes} documentos`);
    return;
  }
  executar("mongoimport", [
    "--uri", URI,
    "--db", BD,
    "--collection", colecao,
    "--type", "csv",
    "--headerline",
    "--file", path.join(RAIZ, "dados", `${nome}.csv`)
  ]);
}

async function verificar(bd) {
  let falhas = 0;
  const mostrar = (certo, texto) => {
    if (!certo) falhas++;
    console.log(`${certo ? "OK   " : "FALHA"}  ${texto}`);
  };

  // 1. Contagens: cada linha do CSV é um documento
  for (const [nome, esperado] of Object.entries(FICHEIROS)) {
    const total = await bd.collection(`landing_${nome}`).countDocuments();
    mostrar(total === esperado, `landing_${nome}: ${total} de ${esperado}`);
  }

  // 2. Tipos: todos os documentos de referência têm o campo com o tipo certo
  const tipos = [
    ["equipas", "orcamentoMensalEUR", "double"],
    ["equipas", "modelosAutorizados", "array"],
    ["modelos", "precoInputPor1MTokensEUR", "double"],
    ["modelos", "precoOutputPor1MTokensEUR", "double"],
    ["utilizadores", "dataEntrada", "date"],
    ["projetos", "equipaId", "string"],
    ["templates", "dataInicio", "date"]
  ];
  for (const [nome, campo, tipo] of tipos) {
    const certos = await bd.collection(nome).countDocuments({ $expr: { $eq: [{ $type: `$${campo}` }, tipo] } });
    mostrar(certos === FICHEIROS[nome], `${nome}.${campo} é ${tipo}: ${certos} de ${FICHEIROS[nome]}`);
  }
  return falhas;
}

(async () => {
  if (!URI) throw new Error("falta MONGODB_URI no ficheiro api/.env");
  const cliente = new MongoClient(URI, { serverSelectionTimeoutMS: 8000 });
  try {
    await cliente.connect();
    const bd = cliente.db(BD);

    console.log("1. Importar os CSV");
    for (const nome of Object.keys(FICHEIROS)) await importar(bd, nome);

    console.log("\n2. Converter os dados de referência");
    executar("mongosh", [URI, "--quiet", "--file", path.join(RAIZ, "medallion", "00_referencia.js")]);

    console.log("\n3. Verificar");
    const falhas = await verificar(bd);
    console.log(falhas ? `\n${falhas} verificação(ões) por resolver.` : "\nCarga inicial completa.");
    process.exitCode = falhas ? 1 : 0;
  } finally {
    await cliente.close();
  }
})().catch(erro => {
  console.error(`\nERRO: ${erro.message}`);
  process.exitCode = 1;
});
