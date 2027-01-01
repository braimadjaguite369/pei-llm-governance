# Vocabulário XML

Namespace: `http://www.nortecsoft.pt/gateway-ia`

| Ficheiro | O que define |
|---|---|
| `comum.xsd` | Tipos usados pelo pedido e pela avaliação: identificador do pedido, data e hora, texto |
| `pedido-base.xsd` | Conteúdo do pedido igual em todas as versões. Não se usa sozinho |
| `pedido-1.0.xsd` | Pedido 1.0: o conteúdo base |
| `pedido-1.1.xsd` | Pedido 1.1: o conteúdo base e `criteriosAceitacao`, opcional |
| `avaliacao-1.0.xsd` | Avaliação de uma resposta |

Testar na pasta `api`: `npm run testar:xsd`. Os documentos de teste estão em `../exemplos/`.

## Acrescentar uma versão

1. Copiar `pedido-1.1.xsd` para `pedido-1.2.xsd` e mudar o valor `fixed` de `versao`.
2. Acrescentar os elementos novos no fim da sequência, com `minOccurs="0"`.
3. Juntar um exemplo válido e um inválido. A API encontra o XSD novo quando reinicia.

Não alterar os XSD de versões já em uso: um documento antigo tem de continuar válido.
