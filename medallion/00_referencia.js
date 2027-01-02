// Converte os cinco ficheiros de referência: landing_* -> coleções usadas pelo gateway.
// $out substitui a coleção de destino, por isso o script pode ser repetido.
db = db.getSiblingDB(process.env.DB_NAME || "nortecsoft");

// modelos: o identificador passa a _id e os preços a double
db.landing_modelos.aggregate([
  { $set: {
      _id: "$modeloId",
      precoInputPor1MTokensEUR: { $toDouble: "$precoInputPor1MTokensEUR" },
      precoOutputPor1MTokensEUR: { $toDouble: "$precoOutputPor1MTokensEUR" }
    } },
  { $unset: "modeloId" },
  { $out: "modelos" }
]);

// projetos: só muda o identificador
db.landing_projetos.aggregate([
  { $set: { _id: "$projetoId" } },
  { $unset: "projetoId" },
  { $out: "projetos" }
]);

// templates: a data passa de texto a Date
db.landing_templates.aggregate([
  { $set: {
      _id: "$templateId",
      dataInicio: { $toDate: "$dataInicio" }
    } },
  { $unset: "templateId" },
  { $out: "templates" }
]);

// equipas: o orçamento passa a double e a lista "M1|M2" passa a array
db.landing_equipas.aggregate([
  { $set: {
      _id: "$equipaId",
      modelosAutorizados: { $split: ["$modelosAutorizados", "|"] },
      orcamentoMensalEUR: { $toDouble: "$orcamentoMensalEUR" }
    } },
  { $unset: "equipaId" },
  { $out: "equipas" }
]);

// utilizadores: a data de entrada passa de texto a Date
db.landing_utilizadores.aggregate([
  { $set: { _id: "$userId", dataEntrada: { $toDate: "$dataEntrada" } } },
  { $unset: "userId" },
  { $out: "utilizadores" }
]);


for (const nome of ["equipas", "modelos", "utilizadores", "projetos", "templates"]) {
  print(`${nome}: ${db.getCollection(nome).countDocuments()}`);
}
