// Testa as folhas XSLT. Executar na pasta api: npm run testar:xslt
// Converte cada exemplo de validos/ e compara o resultado com o JSON esperado, em exemplos/json/.
const fs = require("fs");
const path = require("path");
const { isDeepStrictEqual } = require("util");
const { transformarXML } = require("../lib/xml");

const VALIDOS = path.join(__dirname, "..", "exemplos", "validos");
const ESPERADOS = path.join(__dirname, "..", "exemplos", "json");

const mostrar = valor => valor === undefined ? "(não existe)" : JSON.stringify(valor);

let falhas = 0;
for (const f of fs.readdirSync(VALIDOS).filter(f => f.endsWith(".xml")).sort()) {
  const folha = `${f.split("-")[0]}.xsl`;          // pedido-... -> pedido.xsl
  const problemas = [];
  try {
    const obtido = transformarXML(fs.readFileSync(path.join(VALIDOS, f), "utf8"), folha);
    const esperado = JSON.parse(fs.readFileSync(path.join(ESPERADOS, f.replace(".xml", ".json")), "utf8"));
    for (const campo of new Set([...Object.keys(esperado), ...Object.keys(obtido ?? {})])) {
      if (!isDeepStrictEqual(obtido?.[campo], esperado[campo]))
        problemas.push(`${campo}: esperado ${mostrar(esperado[campo])}, obtido ${mostrar(obtido?.[campo])}`);
    }
  } catch (e) {
    problemas.push(e.message);
  }
  if (problemas.length) falhas++;
  console.log(`${problemas.length ? "FALHA " : "OK    "} ${f}`);
  problemas.forEach(p => console.log(`         ${p}`));
}
console.log(falhas ? `\n${falhas} exemplo(s) com resultado inesperado.` : "\nTodos os exemplos foram convertidos como esperado.");
process.exitCode = falhas ? 1 : 0;
