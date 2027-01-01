// Testa os XSD com os documentos de exemplo. Executar na pasta api: npm run testar:xsd
// Um exemplo de validos/ tem de passar. Um de invalidos/ tem de falhar com um só problema,
// o que está escrito no seu comentário <!-- esperado: ... -->.
const fs = require("fs");
const path = require("path");
const { escolherXsd, validarXML } = require("../lib/xml");

const PASTA = path.join(__dirname, "..", "exemplos");

async function validar(ficheiro, xml) {
  const documento = path.basename(ficheiro).split("-")[0];   // pedido-... ou avaliacao-...
  const xsd = escolherXsd(xml, documento);
  if (!xsd) return { valido: false, erros: ["XML mal formado ou versão do vocabulário desconhecida"] };
  return validarXML(xml, xsd);
}

(async () => {
  let falhas = 0;
  for (const tipo of ["validos", "invalidos"]) {
    console.log(`\n${tipo}/`);
    for (const f of fs.readdirSync(path.join(PASTA, tipo)).filter(f => f.endsWith(".xml")).sort()) {
      const xml = fs.readFileSync(path.join(PASTA, tipo, f), "utf8");
      const { valido, erros } = await validar(f, xml);
      const esperado = xml.match(/<!-- esperado: (.*?) -->/)?.[1];
      const certo = tipo === "validos"
        ? valido
        : !valido && erros.length === 1 && Boolean(esperado) && erros[0].includes(esperado);
      if (!certo) falhas++;
      console.log(`${certo ? "OK    " : "FALHA "} ${f}`);
      if (tipo === "invalidos" || !certo) erros.forEach(e => console.log(`         ${e}`));
    }
  }
  console.log(falhas ? `\n${falhas} exemplo(s) com resultado inesperado.` : "\nTodos os exemplos deram o resultado esperado.");
  process.exitCode = falhas ? 1 : 0;
})();
