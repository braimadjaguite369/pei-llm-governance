// POST /pedidos — receção de um pedido de assistência em XML.
const express = require("express");
const { escolherXsd, validarXML, transformarXML, lerPedidoInvalido } = require("../lib/xml");
const { aplicarPoliticas } = require("../lib/politicas");
const { construirPrompt, templateExiste } = require("../lib/prompt");
const { chamarModelo, ErroLLM } = require("../lib/llm");
const { pedidoExiste, registarPedido } = require("../lib/registo");

const router = express.Router();

// Preços em euros por milhão de tokens. Arredonda a 8 casas para tirar o erro das contas com decimais.
function calcularCusto(tokensInput, tokensOutput, precos) {
  const custo = (tokensInput * precos.precoInputPor1MTokensEUR + tokensOutput * precos.precoOutputPor1MTokensEUR) / 1e6;
  return Number(custo.toFixed(8));
}

router.post("/pedidos", async (req, res) => {
  const recebidoEm = new Date();
  const xml = req.body;      // texto do documento (Content-Type: application/xml)
  if (typeof xml !== "string" || xml.trim() === "")
    return res.status(400).json({ erro: "xml_em_falta", mensagem: "Enviar o pedido em XML, com Content-Type: application/xml" });

  const repetido = pedidoId =>
    res.status(409).json({ pedidoId, erro: "pedido_repetido", mensagem: `Já existe um pedido com o identificador ${pedidoId}` });

  // Regista um pedido sem resposta e diz porquê ao programador
  async function recusar(pedido, { status, motivo, mensagem, detalhes, estado = "rejeitado" }) {
    const registado = await registarPedido({ xml, recebidoEm, pedido, estado, motivoRejeicao: motivo });
    if (!registado) return repetido(pedido.pedidoId);
    res.status(status).json({ pedidoId: pedido.pedidoId, erro: motivo, mensagem, detalhes });
  }

  // 1. Validação com o XSD da versão indicada no documento
  const xsd = escolherXsd(xml, "pedido");
  const { valido, erros } = xsd
    ? await validarXML(xml, xsd)
    : { valido: false, erros: ["XML mal formado ou versão do vocabulário desconhecida"] };
  if (!valido)
    return recusar(lerPedidoInvalido(xml), {
      status: 400, motivo: "xsd_invalido", mensagem: "O pedido não respeita o vocabulário", detalhes: erros
    });

  // 2. Conversão para JSON
  const pedido = transformarXML(xml, "pedido.xsl");
  if (await pedidoExiste(pedido.pedidoId)) return repetido(pedido.pedidoId);

  // 3. Template e políticas: modelo autorizado, classificação dos dados e orçamento
  if (!templateExiste(pedido.tipoTarefa, pedido.templateVersao))
    return recusar(pedido, {
      status: 400, motivo: "referencia_invalida", mensagem: `Não existe a versão ${pedido.templateVersao} do template`
    });
  const decisao = await aplicarPoliticas(pedido);
  if (!decisao.aceite)
    return recusar(pedido, { status: decisao.status, motivo: decisao.motivoRejeicao, mensagem: decisao.mensagem });

  // TODO (T8): procurar na cache antes de chamar o modelo

  // 4. Chamada ao modelo
  let resultado;
  try {
    resultado = await chamarModelo({ ...pedido, prompt: construirPrompt(pedido) });
  } catch (erro) {
    if (!(erro instanceof ErroLLM)) throw erro;
    return recusar(pedido, { status: erro.status, estado: erro.estado, motivo: erro.motivo, mensagem: erro.message });
  }

  // 5. Custo, registo e resposta
  const { resposta, tokensInput, tokensOutput, latenciaMs } = resultado;
  const custoEUR = calcularCusto(tokensInput, tokensOutput, decisao);
  const avisos = tokensOutput > pedido.maxTokensResposta
    ? [`A resposta tem ${tokensOutput} tokens e o limite pedido era ${pedido.maxTokensResposta}`]
    : [];
  const dados = { estado: "respondido", resposta, tokensInput, tokensOutput, custoEUR, latenciaMs, avisos };

  const registado = await registarPedido({ xml, recebidoEm, pedido, mesConsumo: decisao.mes, ...dados });
  if (!registado) return repetido(pedido.pedidoId);
  res.status(201).json({ pedidoId: pedido.pedidoId, modeloId: pedido.modeloId, ...dados });
});

module.exports = router;
