Documentos XML de teste. Cada ficheiro de `invalidos/` tem um só erro, e o comentário `<!-- esperado: ... -->` diz que mensagem deve aparecer.

O nome começa por `pedido-` ou `avaliacao-`, porque é assim que o teste sabe que XSD usar. Executar na pasta `api`: `npm run testar:xsd`.
