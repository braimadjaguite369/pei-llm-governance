# Gateway de IA da NortecSoft

Trabalho prático de PEI (LEI/LSIRC, ESTG), 2026/2027. Um gateway recebe pedidos de assistência em XML, valida-os, aplica as regras da empresa, chama o modelo simulado e guarda tudo em MongoDB para análise.

## Estrutura

| Pasta | O que contém | Etapa |
|---|---|---|
| `api/` | API em Node.js e Express | |
| `api/xsd/`, `api/xslt/` | Vocabulário XML e conversão para JSON | B |
| `api/exemplos/` | Documentos XML em `validos/` e `invalidos/` | B |
| `api/rotas/` | Um ficheiro por endpoint, carregado automaticamente | D, E |
| `api/pipelines/` | Uma pipeline MongoDB por ficheiro JSON | D, E |
| `api/lib/` | Ligação ao MongoDB, XML e chamada ao modelo | B, D |
| `api/scripts/` | Verificação do ambiente | A |
| `mock-llm/` | Modelo simulado, fornecido pelo docente. **Não alterar** | |
| `dados/` | CSV e metadados da carga inicial. **Não alterar** | C |
| `medallion/` | Scripts `mongosh` de bronze, silver e gold | C, E |
| `semantica/` | Scripts de proveniência, qualidade e catálogo | E |
| `dashboard/` | Exportação do Atlas Charts | E |
| `docs/` | Notas para o relatório e LEIAME do projeto base | todas |
| `.run/` | Configurações de execução do IntelliJ, partilhadas pelo grupo | A |

## Preparar o ambiente

### 1. Instalar as ferramentas (Windows, PowerShell)

É preciso o Node.js 20.19 ou superior (`node -v`); recomenda-se a versão LTS, em <https://nodejs.org>.

```powershell
winget install -e --id MongoDB.Compass.Full
winget install -e --id MongoDB.Shell
winget install -e --id MongoDB.DatabaseTools
```

Abrir um terminal novo e confirmar com `mongosh --version` e `mongoimport --version`. Se o Windows não encontrar o `mongoimport`, juntar a pasta `bin` da instalação à variável `Path`.

| Ferramenta | Para que a usamos |
|---|---|
| Compass | Ver os dados e desenhar as pipelines, que se exportam para `api/pipelines/` |
| `mongosh` | Correr os scripts de `medallion/` e `semantica/` |
| `mongoimport` | Carregar os CSV uma única vez |

### 2. Criar a base de dados no Atlas

Só uma pessoa do grupo faz este passo. Os restantes recebem um utilizador próprio.

1. Em <https://cloud.mongodb.com>, abrir o projeto e escolher **Create**, opção **M0** (gratuita). Cada projeto Atlas só pode ter um cluster M0; se já existir um das aulas, pode ser usado, porque o trabalho fica numa base de dados própria, `nortecsoft`.
2. Criar um utilizador da base de dados para cada elemento, com palavra-passe só de letras e números.
3. Em **Network Access**, cada elemento adiciona o seu IP. Quando a rede muda (casa, escola), é preciso adicionar o novo.
4. Em **Connect > Drivers**, copiar a cadeia de ligação.

### 3. Configurar e instalar

```powershell
cd api
copy .env.example .env
npm install
cd ..\mock-llm
npm install
```

Abrir `api/.env` e preencher `MONGODB_URI`. O `.env` tem a palavra-passe e nunca vai para o GitHub.

### 4. Arrancar

**No IntelliJ:** abrir a pasta do repositório, indicar o Node.js em *Settings > Languages & Frameworks > JavaScript Runtime* e correr **Tudo (mock-llm + API)**.

**No terminal**, se preferirem, um para cada serviço:

```powershell
cd mock-llm; npm start     # http://localhost:4000
cd api; npm run dev        # http://localhost:3000/docs
```

### 5. Verificar

Com os dois serviços a correr, correr **Verificar ambiente** no IntelliJ, ou:

```powershell
cd api; npm run verificar
```

O ambiente está pronto quando as cinco linhas dizem `OK`.

| Falha | Causa provável |
|---|---|
| MongoDB não responde, `timed out` | O IP não está em Network Access |
| `bad auth` | Utilizador ou palavra-passe errados no `.env` |
| `EADDRINUSE` | A porta 3000 ou 4000 já está ocupada por outro programa |

## Trabalhar em grupo

- O `main` tem sempre código que arranca. Cada tarefa faz-se num ramo próprio, por exemplo `t3-vocabulario-xsd`.
- O `package-lock.json` vai para o repositório, para todos terem as mesmas versões.
- Cada tarefa deixa a sua justificação em `docs/notas-relatorio.md`.
