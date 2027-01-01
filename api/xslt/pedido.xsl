<?xml version="1.0" encoding="UTF-8"?>
<!-- Converte um pedido (versões 1.0 e 1.1 do vocabulário) em JSON. -->
<xsl:stylesheet version="3.0"
                xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:xs="http://www.w3.org/2001/XMLSchema"
                xmlns:map="http://www.w3.org/2005/xpath-functions/map"
                xmlns:g="http://www.nortecsoft.pt/gateway-ia"
                exclude-result-prefixes="#all">

  <xsl:output method="json"/>

  <xsl:template match="/g:pedido">
    <xsl:variable name="dadosTarefa" as="map(*)">
      <xsl:apply-templates select="g:tarefa/*"/>
    </xsl:variable>
    <xsl:variable name="ficheiros" as="map(*)*">
      <xsl:apply-templates select="g:contexto/g:ficheiro"/>
    </xsl:variable>

    <xsl:sequence select="map {
        'pedidoId':           string(@id),
        'versaoVocabulario':  string(@versao),
        'dataHora':           normalize-space(g:dataHora),
        'userId':             string(g:programador),
        'equipaId':           string(g:equipa),
        'projetoId':          string(g:projeto),
        'resumo':             normalize-space(g:resumo),
        'tipoTarefa':         local-name(g:tarefa/*),
        'dadosTarefa':        $dadosTarefa,
        'linguagem':          string(g:contexto/@linguagem),
        'ficheiros':          array { $ficheiros },
        'modeloId':           string(g:restricoes/g:modelo),
        'maxTokensResposta':  xs:integer(g:restricoes/g:maxTokensResposta),
        'classificacaoDados': string(g:restricoes/g:classificacaoDados),
        'templateVersao':     xs:integer(g:templateVersao),
        'criteriosAceitacao': array { g:criteriosAceitacao/g:criterio ! normalize-space(.) }
      }"/>
  </xsl:template>

  <!-- Um template por tipo de tarefa: o XSLT escolhe pelo nome do elemento. -->
  <xsl:template match="g:correcao" as="map(*)">
    <xsl:sequence select="map {
        'mensagemErro':          normalize-space(g:mensagemErro),
        'comportamentoEsperado': normalize-space(g:comportamentoEsperado)
      }"/>
  </xsl:template>

  <xsl:template match="g:refatorizacao" as="map(*)">
    <xsl:sequence select="map {
        'objetivo':        string(g:objetivo),
        'manterInterface': xs:boolean(g:manterInterface)
      }"/>
  </xsl:template>

  <xsl:template match="g:testes" as="map(*)">
    <xsl:sequence select="map {
        'framework': normalize-space(g:framework),
        'ambito':    string(g:ambito),
        'casos':     array { g:caso ! normalize-space(.) }
      }"/>
  </xsl:template>

  <xsl:template match="g:explicacao" as="map(*)">
    <xsl:sequence select="map {
        'formato':      string(g:formato),
        'destinatario': string(g:destinatario)
      }"/>
  </xsl:template>

  <xsl:template match="g:seguranca" as="map(*)">
    <xsl:sequence select="map { 'categorias': array { g:categoria ! string(.) } }"/>
  </xsl:template>

  <!-- string() e não normalize-space(), para manter a indentação do código. -->
  <xsl:template match="g:ficheiro" as="map(*)">
    <xsl:sequence select="map {
        'caminho':  string(@caminho),
        'excertos': array {
          g:excerto ! map:merge((
            map { 'codigo': string(.) },
            @linhaInicial ! map { 'linhaInicial': xs:integer(.) }
          ))
        }
      }"/>
  </xsl:template>

</xsl:stylesheet>
