<?xml version="1.0" encoding="UTF-8"?>
<!-- Converte uma avaliação em JSON. -->
<xsl:stylesheet version="3.0"
                xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:xs="http://www.w3.org/2001/XMLSchema"
                xmlns:map="http://www.w3.org/2005/xpath-functions/map"
                xmlns:g="http://www.nortecsoft.pt/gateway-ia"
                exclude-result-prefixes="#all">

  <xsl:output method="json"/>

  <xsl:template match="/g:avaliacao">
    <xsl:sequence select="map:merge((
      map {
        'pedidoId': string(@pedido),
        'versaoVocabulario': string(@versao),
        'dataHora': normalize-space(g:dataHora),
        'resultado': string(g:resultado)
      },
      g:testes ! map {
        'testesGerados': xs:integer(g:gerados),
        'testesPassaram': xs:integer(g:passaram)
      },
      g:comentario ! map {
        'comentario': normalize-space(.)
      }
    ))"/>
  </xsl:template>

</xsl:stylesheet>
