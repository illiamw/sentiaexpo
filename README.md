# SentIA

O SentIA é uma aplicação para registrar sessões por áudio e acompanhar a
preparação de um relatório. O aplicativo permite gravar uma sessão ou selecionar
um arquivo existente, envia o áudio para uma API de processamento e exibe o
progresso da transcrição, da análise de sentimento e da sumarização.

> **Importante:** este repositório contém o aplicativo Expo/React Native. A API
> que processa os áudios, executa os modelos de IA e gera os relatórios é um
> serviço separado e não está implementada aqui.

## Como funciona

1. Informe o nome do paciente. O aplicativo exige pelo menos quatro caracteres
   e aceita letras e espaços.
2. Grave o áudio da sessão pelo microfone ou selecione um arquivo de áudio
   (`mp3`, `wav`, `m4a`, `mp4`, `ogg`, `webm` ou `mpeg`).
3. O aplicativo envia o arquivo como `multipart/form-data` para a API e recebe
   um identificador da sessão.
4. A API processa o áudio. O fluxo apresentado pelo aplicativo inclui
   transcrição, classificação de sentimento e geração do relatório.
5. A tela de relatório consulta o status do processamento a cada três segundos.
   Quando o PDF estiver disponível, é possível baixá-lo ou compartilhá-lo.
6. Opcionalmente, o usuário pode revisar os trechos classificados e enviar sua
   própria classificação emocional.

## Inteligência artificial

### Análise de sentimento com BERT

A análise de sentimento é realizada no backend por um modelo BERT ajustado
(*fine-tuning*) para a tarefa de classificação emocional. O modelo analisa os
trechos transcritos e associa cada trecho a uma emoção. A interface de revisão
do aplicativo apresenta estas opções:

- alegria
- tristeza
- medo
- raiva
- surpresa
- nojo

Na revisão, as classificações enviadas pelo usuário são encaminhadas à API para
contribuir com a melhoria do modelo. O aplicativo não realiza o treinamento:
como e quando esses exemplos são incorporados a novos ciclos de fine-tuning é
responsabilidade do backend..

### Sumarização com engenharia de prompt

Depois da transcrição e da análise, o backend usa engenharia de prompt para
orientar a sumarização das informações relevantes da sessão e produzir o
relatório em PDF. A aplicação acompanha a geração e disponibiliza o arquivo,
mas não contém os prompts, o modelo generativo ou as regras internas de
sumarização. Esses detalhes são definidos no serviço de backend.

## Tecnologias

- [Expo](https://expo.dev/) e React Native para Android, iOS e web.
- TypeScript e [Expo Router](https://docs.expo.dev/router/introduction/) para a
  navegação.
- `expo-audio` para gravação, `expo-document-picker`/`expo-file-system` para
  seleção e envio de arquivos e `expo-sharing` para compartilhar o PDF.
- API HTTP externa para transcrição, classificação, sumarização e geração do
  relatório.

## Pré-requisitos

- Node.js e npm.
- A API do SentIA em execução e acessível pelo dispositivo ou navegador em que
  o aplicativo será executado.

## Configuração e execução

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Configure a URL base da API em um arquivo `.env` na raiz do projeto:

   ```env
   EXPO_PUBLIC_API_URL=http://localhost:8000
   ```

   Substitua o exemplo pelo endereço correto do backend. Em um dispositivo
   físico, `localhost` aponta para o próprio dispositivo; use o endereço de
   rede da máquina que executa a API. Para ambientes publicados, prefira HTTPS.

   `EXPO_PUBLIC_API_URL` é incluída no aplicativo cliente durante a execução ou
   compilação e não deve conter chaves privadas, tokens ou outros segredos.
   Não versione arquivos `.env` com configurações locais ou credenciais.

3. Inicie o projeto:

   ```bash
   npm run start
   ```

   Também é possível iniciar diretamente em uma plataforma:

   ```bash
   npm run android
   npm run ios
   npm run web
   ```

   Para gravação de áudio, permita o acesso ao microfone quando solicitado.
   No iOS, o projeto usa a mensagem de permissão definida em `app.json`.

## Integração com a API

O aplicativo usa `EXPO_PUBLIC_API_URL` como base e espera que o backend ofereça
as seguintes operações:

| Método | Caminho | Uso |
| --- | --- | --- |
| `POST` | `/relatorio/{nome_paciente}` | Recebe o áudio em multipart no campo `audio` e inicia o processamento. A resposta deve incluir o identificador da sessão (`id_sessao`, `id` ou `session_id`). |
| `GET` | `/relatorio/{id_sessao}/status` | Retorna o status, o progresso e a disponibilidade dos arquivos da sessão. |
| `GET` | `/relatorios/{id_sessao}` | Retorna o PDF da sumarização. |
| `POST` | `/sentimentos` | Recebe uma classificação revisada no formato `{"texto":"...","sentimento":"alegria"}`. |

O status da sessão contém, entre outros dados, `status`, `progresso`,
`arquivos`, `erro` e `resultado`. Os arquivos reportados pela interface são a
transcrição, a classificação e o PDF do relatório. A API pode responder com
`status` igual a `concluido` ou `erro` quando o processamento terminar.

## Estrutura do projeto

```text
src/
  app/
    index.tsx             # Gravação/seleção e envio de áudio
    relatorio.tsx         # Progresso, arquivos e download do PDF
    _layout.tsx           # Navegação principal
  component/
    PopupTreinamento.tsx  # Revisão e envio das classificações emocionais
assets/                   # Recursos visuais e conteúdo estático
```

## Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run start` | Inicia o servidor de desenvolvimento do Expo. |
| `npm run android` | Inicia o Expo direcionado ao Android. |
| `npm run ios` | Inicia o Expo direcionado ao iOS. |
| `npm run web` | Inicia a versão web. |
| `npm run lint` | Executa o lint do Expo. |
| `npx tsc --noEmit` | Verifica os tipos TypeScript. |

## Privacidade e uso responsável

Áudios e transcrições de sessões podem conter informações pessoais e sensíveis.
Use uma API autorizada, proteja o acesso e o armazenamento desses dados e
defina políticas de retenção adequadas no backend. As classificações emocionais
e sumarizações são resultados automatizados e devem ser revisados por uma
pessoa; não substituem avaliação profissional nem devem ser tratadas como
diagnóstico.
