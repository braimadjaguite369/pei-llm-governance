// Funções de tratamento de XML. Exemplos de utilização das bibliotecas em docs/LEIAME-projeto-base.md.
const fs = require("fs");
const path = require("path");
const { validateXML } = require("xmllint-wasm");   // validação XSD
const SaxonJS = require("saxon-js");               // transformações XSLT 3.0

const PASTA_XSD = path.join(__dirname, "..", "xsd");
const PASTA_XSLT = path.join(__dirname, "..", "xslt");

// Os XSD são lidos uma única vez, no arranque, para não ir ao disco em cada pedido.
const ESQUEMAS = fs.readdirSync(PASTA_XSD)
  .filter(f => f.endsWith(".xsd"))
  .map(f => ({ fileName: f, contents: fs.readFileSync(path.join(PASTA_XSD, f), "utf8") }));

const FOLHAS = Object.fromEntries(fs.readdirSync(PASTA_XSLT)
  .filter(f => f.endsWith(".xsl"))
  .map(f => [f, fs.readFileSync(path.join(PASTA_XSLT, f), "utf8")]));

// Escolhe o XSD pela versão escrita no documento: "pedido" com versao="1.1" -> "pedido-1.1.xsd".
// Devolve null se o XML estiver mal formado ou se a versão não existir.
function escolherXsd(xml, documento) {
  let versao;
  try {
    versao = SaxonJS.XPath.evaluate("string(parse-xml($xml)/*/@versao)", [], { params: { xml } });
  } catch {
    return null;
  }
  const nome = `${documento}-${versao}.xsd`;
  return ESQUEMAS.some(e => e.fileName === nome) ? nome : null;
}

// Valida o documento xml (texto) com o XSD indicado (nome do ficheiro na pasta xsd).
// Devolve { valido: true|false, erros: [mensagens] }.
async function validarXML(xml, ficheiroXsd) {
  const esquema = ESQUEMAS.find(e => e.fileName === ficheiroXsd);
  if (!esquema) throw new Error(`XSD inexistente: ${ficheiroXsd}`);
  const resultado = await validateXML({
    xml: [{ fileName: "documento.xml", contents: xml }],
    schema: [esquema],
    preload: ESQUEMAS.filter(e => e !== esquema)   // ficheiros que o XSD pode incluir com xs:include
  });
  return { valido: resultado.valid, erros: resultado.errors.map(e => e.message) };
}

// Converte o documento xml (texto) num objeto JavaScript com a folha XSLT indicada
// (nome do ficheiro na pasta xslt; a folha produz JSON com <xsl:output method="json"/>).
function transformarXML(xml, ficheiroXsl) {
  const xsl = FOLHAS[ficheiroXsl];
  if (!xsl) throw new Error(`XSLT inexistente: ${ficheiroXsl}`);
  const json = SaxonJS.XPath.evaluate(
    "transform(map { 'stylesheet-text': $xsl, 'source-node': parse-xml($xml), 'delivery-format': 'serialized' })?output",
    [],
    { params: { xsl, xml } }
  );
  return JSON.parse(json);
}

// Lê o que for possível de um pedido inválido, para se saber de quem era ao registar a recusa.
// Não usa a XSLT, que conta com um documento já validado. XML mal formado devolve {}.
function lerPedidoInvalido(xml) {
  try {
    const json = SaxonJS.XPath.evaluate(`
      parse-xml($xml)/*/serialize(map {
        'pedidoId':   string(@id),
        'dataHora':   normalize-space(*:dataHora[1]),
        'userId':     string(*:programador[1]),
        'equipaId':   string(*:equipa[1]),
        'projetoId':  string(*:projeto[1]),
        'tipoTarefa': string(*:tarefa[1]/*[1]/local-name()),
        'linguagem':  string(*:contexto[1]/@linguagem),
        'modeloId':   string(*:restricoes[1]/*:modelo[1])
      }, map { 'method': 'json' })`, [], { params: { xml } });
    return Object.fromEntries(Object.entries(JSON.parse(json)).filter(([, valor]) => valor !== ""));
  } catch {
    return {};
  }
}

module.exports = { escolherXsd, validarXML, transformarXML, lerPedidoInvalido };
