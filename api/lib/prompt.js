// Constrói o texto enviado ao modelo, a partir do pedido em JSON e da versão do template.
// As versões são as de templates.csv:
//   1 - template inicial
//   2 - template revisto: contexto mais curto e critérios de aceitação explícitos
// O prompt não leva o identificador, o programador nem a data: pedidos iguais dão prompts iguais.

const INSTRUCOES = {
  1: {
    correcao: "És um programador experiente e vais ajudar um colega a corrigir um erro. Lê com atenção o código apresentado, identifica a causa mais provável do erro e propõe uma correção. Apresenta o código alterado e explica, passo a passo, o que mudou e porque é que a alteração resolve o problema.",
    refatorizacao: "És um programador experiente e vais ajudar um colega a melhorar a estrutura do código, sem alterar o que ele faz. Lê com atenção o código apresentado, identifica o que pode ser melhorado e propõe uma nova versão. Apresenta o código completo e explica, passo a passo, cada alteração e a sua vantagem.",
    testes: "És um programador experiente e vais ajudar um colega a testar o código. Lê com atenção o código apresentado e escreve testes que cubram os casos pedidos, incluindo as situações de sucesso e de erro. Apresenta o código completo dos testes e explica, passo a passo, o que cada um verifica.",
    explicacao: "És um programador experiente e vais ajudar um colega a compreender o código. Lê com atenção o código apresentado e descreve o que faz, como está organizado e que decisões foram tomadas. Adapta a linguagem e o nível de detalhe à pessoa a quem o texto se destina.",
    seguranca: "És um especialista em segurança de software e vais rever o código de um colega. Lê com atenção o código apresentado e procura vulnerabilidades das categorias indicadas. Para cada uma que encontrares, indica onde está, qual é o risco e como deve ser corrigida, com o código alterado."
  },
  2: {
    correcao: "Corrige o erro. Devolve a causa, o código alterado e uma explicação curta.",
    refatorizacao: "Refatoriza o código sem alterar o que ele faz. Devolve o código e a lista de alterações.",
    testes: "Escreve os testes pedidos. Devolve só o código dos testes, com um comentário por caso.",
    explicacao: "Explica o código para o destinatário indicado.",
    seguranca: "Revê a segurança do código nas categorias indicadas. Devolve, por problema: local, risco e correção."
  }
};

// Critérios usados na versão 2 quando o pedido não traz os seus (o vocabulário 1.0 não os tem)
const CRITERIOS_BASE = {
  correcao: "O comportamento esperado é cumprido e o resto do código não muda.",
  refatorizacao: "O comportamento do código fica igual.",
  testes: "Cada caso pedido tem pelo menos um teste.",
  explicacao: "O texto só afirma o que se vê no código.",
  seguranca: "Cada problema indica o ficheiro e a correção."
};

// A informação própria de cada tarefa (dadosTarefa, que vem da XSLT)
const DADOS = {
  correcao: d => [`Mensagem de erro: ${d.mensagemErro}`, `Comportamento esperado: ${d.comportamentoEsperado}`],
  refatorizacao: d => [`Objetivo: ${d.objetivo}`, `Manter a interface pública: ${d.manterInterface ? "sim" : "não"}`],
  testes: d => [`Framework: ${d.framework}`, `Âmbito: ${d.ambito}`, "Casos a cobrir:", ...d.casos.map(c => `- ${c}`)],
  explicacao: d => [`Formato: ${d.formato}`, `Destinatário: ${d.destinatario}`],
  seguranca: d => [`Categorias a verificar: ${d.categorias.join(", ")}`]
};

const templateExiste = (tipoTarefa, versao) => Boolean(INSTRUCOES[versao]?.[tipoTarefa]);

function construirPrompt(pedido) {
  const { tipoTarefa, templateVersao, resumo, linguagem, dadosTarefa, ficheiros } = pedido;

  let criterios = pedido.criteriosAceitacao;
  if (templateVersao === 2 && criterios.length === 0) criterios = [CRITERIOS_BASE[tipoTarefa]];

  const codigo = ficheiros.flatMap(f => f.excertos.map(e =>
    `Ficheiro ${f.caminho}${e.linhaInicial ? `, a partir da linha ${e.linhaInicial}` : ""}:\n${e.codigo}`));

  return [
    INSTRUCOES[templateVersao][tipoTarefa],
    `Pedido: ${resumo}`,
    DADOS[tipoTarefa](dadosTarefa).join("\n"),
    ...(criterios.length ? [["Critérios de aceitação:", ...criterios.map(c => `- ${c}`)].join("\n")] : []),
    `Linguagem: ${linguagem}`,
    ...codigo
  ].join("\n\n");
}

module.exports = { construirPrompt, templateExiste };
