// Comunicação com o serviço que simula o modelo (mock-llm), através de HTTP.
// Interface do serviço: ../mock-llm/LEIAME.md
const LLM_URL = process.env.LLM_URL || "http://localhost:4000";
const ESPERA_MS = 10000;      // o mock demora até 3 segundos

// Erro com o que a rota precisa para registar o pedido e responder ao programador.
class ErroLLM extends Error {
  constructor(status, estado, motivo, mensagem) {
    super(mensagem);
    Object.assign(this, { status, estado, motivo });
  }
}

const indisponivel = detalhe =>
  new ErroLLM(502, "falhou", "modelo_indisponivel", `O modelo não respondeu (${detalhe}). O pedido pode ser repetido.`);

// Envia { modeloId, tipoTarefa, prompt } ao modelo e devolve
// { modeloId, resposta, tokensInput, tokensOutput, latenciaMs, terminadoEm }.
async function chamarModelo({ modeloId, tipoTarefa, prompt }) {
  let resposta, dados;
  try {
    resposta = await fetch(`${LLM_URL}/v1/respostas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modeloId, tipoTarefa, prompt }),
      signal: AbortSignal.timeout(ESPERA_MS)      // desiste se o serviço ficar preso
    });
    dados = await resposta.json();
  } catch (erro) {
    // Serviço desligado, tempo esgotado ou resposta que não é JSON
    throw indisponivel(erro.name === "TimeoutError" ? "tempo esgotado" : "sem ligação ao serviço");
  }

  if (resposta.ok) return dados;
  // 413: o serviço está bem, o pedido é que é grande demais. Repetir não resolve.
  if (resposta.status === 413) throw new ErroLLM(413, "rejeitado", "contexto_excedido", dados.mensagem);
  throw indisponivel(`erro ${resposta.status}`);
}

module.exports = { chamarModelo, ErroLLM };
