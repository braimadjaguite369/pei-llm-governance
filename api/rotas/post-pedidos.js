// POST /pedidos — receção de um pedido de assistência em XML.
const express = require("express");
const { escolherXsd, validarXML, transformarXML } = require("../lib/xml");
const { aplicarPoliticas } = require("../lib/politicas");

const router = express.Router();

router.post("/pedidos", async (req, res) => {
  const xml = req.body;      // texto do documento (Content-Type: application/xml)
  if (typeof xml !== "string" || xml.trim() === "")
    return res.status(400).json({ erro: "xml_em_falta", mensagem: "Enviar o pedido em XML, com Content-Type: application/xml" });

  // 1. Validação com o XSD da versão indicada no documento
  const xsd = escolherXsd(xml, "pedido");
  if (!xsd)
    return res.status(400).json({ erro: "xsd_invalido", mensagem: "XML mal formado ou versão do vocabulário desconhecida" });
  const { valido, erros } = await validarXML(xml, xsd);
  if (!valido)
    return res.status(400).json({ erro: "xsd_invalido", mensagem: "O pedido não respeita o vocabulário", detalhes: erros });

  // 2. Conversão para JSON
  const pedido = transformarXML(xml, "pedido.xsl");

  // 3. Políticas: modelo autorizado, classificação dos dados e orçamento
  const decisao = await aplicarPoliticas(pedido);
  if (!decisao.aceite)
    return res.status(decisao.status).json({ pedidoId: pedido.pedidoId, erro: decisao.motivoRejeicao, mensagem: decisao.mensagem });

  // TODO (T7 e T8): cache, chamada ao modelo, registo e resposta
  res.status(501).json({
    pedidoId: pedido.pedidoId,
    erro: "por_implementar",
    mensagem: "Pedido aceite pelas políticas. Falta chamar o modelo."
  });
});

module.exports = router;
