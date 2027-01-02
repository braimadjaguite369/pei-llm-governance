// Aplica as políticas da empresa a um pedido já validado e convertido em JSON.
// A decisão é tomada na pipeline; aqui só se passam os valores e se escreve a mensagem.
const { obterBd } = require("./db");
const pipelinePoliticas = require("../pipelines/politicas.json");

// Estado HTTP e texto de cada motivo. Os motivos das políticas são os mesmos do pedidos.csv.
const RECUSAS = {
  referencia_invalida: {
    status: 400,
    mensagem: p => `A equipa ${p.equipaId} não existe, ou o programador ${p.userId} ou o projeto ${p.projetoId} não lhe pertence`
  },
  modelo_nao_autorizado: {
    status: 403,
    mensagem: p => `A equipa ${p.equipaId} não está autorizada a usar o modelo ${p.modeloId}`
  },
  dados_confidenciais: {
    status: 403,
    mensagem: p => `O modelo ${p.modeloId} não aceita dados com a classificação "${p.classificacaoDados}"`
  },
  orcamento_esgotado: {
    status: 403,
    mensagem: p => `O orçamento deste mês da equipa ${p.equipaId} está esgotado`
  }
};

// Devolve { aceite: true, precos... } ou { aceite: false, motivoRejeicao, status, mensagem }.
// opcoes: opções do aggregate (o teste usa a sessão de uma transação).
async function aplicarPoliticas(pedido, opcoes = {}) {
  const { equipaId, userId, projetoId, modeloId, classificacaoDados } = pedido;

  const [decisao] = await obterBd().collection("equipas")
    .aggregate(pipelinePoliticas, {
      ...opcoes,
      let: { equipaId, userId, projetoId, modeloId, classificacaoDados }   // no JSON: $$equipaId, $$userId...
    })
    .toArray();

  // Se a equipa não existir, a pipeline não devolve nenhum documento
  const motivoRejeicao = decisao ? decisao.motivoRejeicao : "referencia_invalida";
  if (!motivoRejeicao) return { ...decisao, aceite: true };

  const { status, mensagem } = RECUSAS[motivoRejeicao];
  return { ...decisao, aceite: false, motivoRejeicao, status, mensagem: mensagem(pedido) };
}

module.exports = { aplicarPoliticas };
