// Guarda os pedidos em landing_pedidos, com os nomes de campos de pedidos.csv e o XML original,
// e corre a pipeline que soma o gasto em consumo_mensal.
const { obterBd } = require("./db");
const pipelineConsumo = require("../pipelines/registar-consumo.json");

// Nestes dois casos o identificador não fica ocupado, e o pedido pode ser reenviado com o mesmo:
// o XML era inválido, ou o modelo falhou sem culpa do programador.
const PODE_REPETIR = ["xsd_invalido", "modelo_indisponivel"];

// Um pedido já decidido tem _id = pedidoId. Os do CSV têm outro _id e não têm o campo origem.
async function pedidoExiste(pedidoId) {
  const existente = await obterBd().collection("landing_pedidos").findOne(
    { $or: [{ _id: pedidoId }, { pedidoId, origem: { $exists: false } }] },
    { projection: { _id: 1 } }
  );
  return existente !== null;
}

// Devolve false se, entretanto, tiver sido guardado outro pedido com o mesmo identificador.
async function registarPedido({ xml, recebidoEm, pedido, ...resultado }) {
  const landing = obterBd().collection("landing_pedidos");
  const documento = {
    ...pedido,
    tokensInput: null, tokensOutput: null, latenciaMs: null, custoEUR: null, motivoRejeicao: null,
    ...resultado,
    origem: "api",
    recebidoEm,
    xmlOriginal: xml
  };
  if (!PODE_REPETIR.includes(documento.motivoRejeicao)) documento._id = pedido.pedidoId;

  try {
    await landing.insertOne(documento);
  } catch (erro) {
    if (erro.code === 11000) return false;      // o _id é único: o MongoDB recusa o segundo
    throw erro;
  }

  if (documento.estado === "respondido")
    await landing.aggregate(pipelineConsumo, { let: { pedidoId: documento._id } }).toArray();
  return true;
}

module.exports = { pedidoExiste, registarPedido };
