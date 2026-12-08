# Avisos ao responsável pelo WhatsApp — desenho

**Data:** 05/12/2026 · **Pedido e decisões:** André, na conversa Memória central · **Branch:** `feat/avisos-ao-responsavel`

## O problema

Quando a IA trava, hoje o CRM pede atenção a "a equipe" em lugar nenhum específico:

- o caso aberto pela IA (ex.: "Pedido de receita e exames", "Dúvida sobre consulta com foco em endometriose") fica em
  Atendimentos com o selo "Aguardando você", sem dono;
- o lembrete "Um atendimento espera decisão há um dia" vai para a Central;
- o paciente que pede para falar com uma pessoa vira aviso crítico na Central e a conversa vai para a fila;
- o passo "Avisar a equipe" do follow-up põe "Paciente não respondeu ao pós-consulta do dia 7…" na Central.

Ninguém é avisado no celular de forma confiável, e a Central acumula coisa que não é de ninguém.

## O que muda (decisões do André, 05/12)

| Pergunta | Decisão |
|---|---|
| Paciente não respondeu ao follow-up | **Some de vez.** O passo "Avisar a equipe" deixa de existir. |
| De qual número sai o WhatsApp ao responsável | **Do número da clínica** que atende o paciente. Se esse número só manda modelo (o oficial), do primeiro número da clínica que manda texto livre (decisão de 08/12, ver item 5). |
| Como se escolhe o responsável | **Por assunto do caso**, configurado na tela; um **responsável padrão** cobre o resto. |
| Como o responsável responde ao paciente | **Pelo link do CRM** (o fluxo de caso que já existe); a tarefa fecha sozinha. |
| Lembrete se não resolver | **No WhatsApp do responsável**, a cada 24 h, até 3 vezes (os números de hoje). |
| Paciente pede atendente / IA passa para pessoa | **Também WhatsApp + tarefa**, para o responsável padrão. A conversa segue na fila como hoje. |

## Comportamento

### 1. Caso aberto pela IA

1. A IA abre o caso (`open_human_case` ou um dos fail-safes) como hoje.
2. O CRM escolhe o responsável: o dono do **assunto** do caso; sem dono, o **responsável padrão**; sem nenhum, ninguém
   (o caso fica como hoje).
3. Grava o responsável no caso e cria uma **tarefa** para ele: título neutro "Atendimento para você (<assunto>)",
   prazo de 24 h, ligada ao contato, ao negócio (se houver) e ao caso. **Não** o título do caso (revisão final, A1):
   `crm_tasks` é lida por quase todo papel e o caso só por quem vê a conversa (RLS de `agent_cases`, migration 0319);
   o título fica no caso e no WhatsApp do próprio responsável.
4. Manda o WhatsApp pelo número da clínica em que o paciente falou, ou, se esse número só manda modelo, pelo primeiro
   número de texto livre da clínica (item 5):

   ```
   Atendimento para você (Clínico)
   Pedido de receita e exames para avaliação do Dr. André
   Paciente: Vagner
   Abrir: https://crm.<domínio>/app/ai/cases?caso=<id>
   ```

   Só o primeiro nome do paciente e o título do caso; nunca o resumo nem o histórico.
5. O responsável responde no atendimento (Concluí / Preciso de info do cliente / passar para pessoa), a IA repassa ao
   paciente como hoje. Quando o caso fecha, a tarefa fecha junto:

   | Como o caso terminou | Tarefa |
   |---|---|
   | resolvido / escalado | concluída |
   | encerrado sem avisar | cancelada |
   | esperando info do cliente | continua aberta |

   Concluir a tarefa na tela de Tarefas **não** fecha o caso: fechar caso fala com o paciente e só acontece no
   atendimento.

### 2. Paciente pede atendente (handoff)

Tudo o que acontece hoje continua (conversa na fila, aviso do handoff ao cliente). Além disso, o responsável padrão
recebe tarefa + WhatsApp — ou, se a conversa já está atribuída a alguém que atende, essa pessoa (revisão final, A5).
Quando quem passou para pessoa foi alguém da EQUIPE (o "passar para pessoa" do atendimento, que grava o título fixo
`TITULO_DO_PEDIDO_DA_EQUIPE`), não há tarefa nem WhatsApp: a pessoa já sabe, e o pedido fica só na Central. O contato
e a conversa vêm do próprio item da Central, nunca do payload do evento:

```
Uma conversa precisa de uma pessoa
Paciente: Vagner
Abrir: <link da conversa no Inbox>
```

A tarefa fecha quando alguém da equipe envia a primeira mensagem nessa conversa ou quando a conversa volta para a IA.

### 3. Lembrete de caso parado

O ritmo continua o de hoje (Configurações › Distribuição de atendimento: intervalo 24 h, teto 3). O lembrete vai ao
WhatsApp do responsável do caso:

```
Lembrete (2 de 3): o atendimento "Pedido de receita e exames…" espera sua decisão há 2 dias.
Abrir: https://crm.<domínio>/app/ai/cases?caso=<id>
```

### 4. A Central vira só a rede de segurança

Regra única: **o que foi entregue no WhatsApp sai da Central; o que não foi, fica nela como hoje.**

- Lembrete de caso parado e aviso de handoff: o aviso continua nascendo na Central (é o que dispara o envio). Quando o
  WhatsApp é entregue, o aviso é resolvido sozinho, com o registro de que foi entregue a quem.
- Sem responsável, responsável sem WhatsApp cadastrado, número da clínica desconectado, clínica sem nenhum número de
  texto livre (conversa no oficial) ou envio que falhou nas tentativas: nada é resolvido e tudo aparece na Central como
  hoje.
- Caso novo não tem aviso na Central hoje e continua não tendo; ele aparece em Atendimentos com "Responsável: Erick".

### 5. Janela e ritmo do WhatsApp

O envio passa pelas mesmas portas de ritmo do canal (1 mensagem a cada 1,2 s + variação; janela do canal, hoje 7h–22h).
Fora da janela, o aviso espera e sai na abertura da janela. A tarefa é criada na hora, sempre.

**De qual número sai (André, 08/12/2026).** O aviso só sai por número que manda texto livre sem modelo. A conversa num
número assim usa o próprio número; se ele estiver caído, o aviso espera e tenta de novo. A conversa num número que só
manda modelo (o oficial da Meta) usa o primeiro número da clínica que manda texto livre, não arquivado: o de pé antes do
caído, depois o mais antigo — o mesmo critério do "Enviar teste". Sem essa regra, na clínica que atende pelo número
oficial nenhum aviso chegava ao celular. O ritmo, a janela e a trava passam a ser os do número que envia; quem recebe
continua decidido pelo número da conversa (inclusive a restrição de quem enxerga cada número). Se a clínica só tem
número de texto livre caído, o aviso espera e tenta de novo; se não tem nenhum, `canal_sem_suporte`, e Casos diz "não
avisado: este canal não envia avisos".

O texto do aviso (o título do caso, o primeiro nome do paciente e o link, conforme o tipo) fica também no histórico do
número que envia: no celular e no WhatsApp Web desse número, que em geral são os da recepção. Quando o aviso sai pelo
próprio número da conversa, quem tem esse aparelho já via a conversa do paciente. No caminho de reserva, o texto de uma
conversa do oficial passa a ficar no aparelho do número por QR. A restrição de quem enxerga cada número decide quem
RECEBE, não o aparelho que envia.

Como todo aviso, o do caminho de reserva sai como resposta (`resposta: true`): respeita a janela de resposta, o
intervalo e a trava do número por QR, mas fica fora do teto de aquecimento e do teto diário dele, e não entra na conta
desses tetos. Os destinatários são da equipe, e o intervalo e a trava continuam valendo.

### 6. Mensagem que chega do número de alguém da equipe

Ao receber o WhatsApp, o Erick pode responder "ok". Essa mensagem chega ao número da clínica e **não pode** virar
paciente, conversa nem acionar a IA. Também a mensagem que o próprio CRM envia ao Erick (que o WhatsApp devolve como
"enviada por mim") não pode criar conversa. Os dois caminhos da ingestão ignoram os números de WhatsApp de aviso da
equipe da organização.

Consequência a dizer na tela: quem cadastrar o próprio número para avisos não consegue mais testar a clínica como
paciente com esse número.

### 7. O passo "Avisar a equipe" some

- Sai da paleta do editor de follow-up.
- Fluxos já publicados que têm o passo **não quebram**: o tipo continua aceito pelo leitor do grafo e passa a só
  avançar, sem criar nada. No editor ele aparece como "Avisar a equipe (desativado)".
- Os avisos desse tipo ainda abertos na Central são resolvidos uma vez, na atualização.

## Telas

- **Configurações › Equipe:** campo "WhatsApp para avisos" em cada pessoa (admin e gestor editam). Texto de ajuda com
  a consequência do item 6. Botão **"Enviar teste"** (revisão final, A2): manda uma frase fixa, sem dado de paciente,
  ao número JÁ salvo (`POST /api/v1/team/{user_id}/whatsapp-avisos/teste`, corpo vazio, 3 por hora por membro,
  auditado sem o número), pelo mesmo caminho do motor. Para papel que não atende, o diálogo diz que ali só dá para
  apagar o número.
- **Configurações › Distribuição de atendimento**, ao lado do lembrete de caso parado: bloco **"Quem resolve cada
  assunto"**, uma linha por assunto com o seletor de pessoa, mais a linha "Pedido de atendente e o que não tiver dono"
  (responsável padrão). Ao lado de cada pessoa sem WhatsApp cadastrado: "sem WhatsApp: não recebe aviso no celular".
- **Atendimentos:** a linha do caso mostra o responsável e se o WhatsApp foi entregue ("avisado às 14h02" / "não avisado:
  sem WhatsApp").
- **Tarefas:** a tarefa gerada tem o link "Abrir atendimento" (ou "Abrir conversa", no handoff).

## Assunto novo: Clínico

Os assuntos hoje são Horário, Dúvida, Algo deu errado, Pagamento, Acesso ou cadastro e Outro. Entra **Clínico** —
para a IA: "receita, pedido ou resultado de exame, dúvida sobre sintoma, doença ou tratamento". O fail-safe de
afirmação clínica abre o caso já como Clínico.

O desenho falava em "Médico"; o nome ficou **Clínico** porque as mesmas versões vão para a Ilha Odonto (dentistas).
Trocar o rótulo é uma linha, se o André preferir.

## Dados (tripla de migration: `migrations/` + apêndice do `baseline.sql` + MANIFEST)

| Mudança | Para quê |
|---|---|
| `user_organizations.whatsapp_avisos text null` | o celular de aviso da pessoa **nesta** organização (só dígitos, validado com Zod) |
| tabela `responsaveis_por_assunto (organization_id, assunto text, user_id → auth.users)`, única por `(organization_id, assunto)`, RLS `tenant_isolation_…_all` | quem resolve cada assunto; `assunto = 'padrao'` é o responsável padrão. `assunto` sem CHECK, como `agent_cases.kind` (vocabulário aberto, constante compartilhada no TypeScript) |
| `agent_cases.responsavel_user_id uuid null → auth.users on delete set null` | quem ficou com o caso |
| `crm_tasks.case_id uuid null → agent_cases on delete set null` e `crm_tasks.aviso_id uuid null → agent_inbox_items on delete set null`, cada um com índice único parcial | ligar tarefa ao caso ou ao handoff; a unicidade é a idempotência (o evento pode chegar duas vezes) |
| tabela `avisos_ao_responsavel` (organization_id, origem `caso`/`handoff`/`lembrete`, origem_id, responsável, tarefa, status `pendente`/`enviado`/`sem_whatsapp`/`falhou`, tentativas, enviado_em, erro) com RLS | a fila de saída: guarda o que falta enviar fora da janela, conta tentativas e é o registro do que foi entregue a quem |

Toda função nova em `public` revoga `execute` de `public` e de `anon` (as duas origens).

## Onde encaixa no código (para o plano)

- **Evento, não turno.** Um consumidor novo do `event_log`, registrado por último em
  `lib/event-log/register-handlers.ts` (consumidor de rede externa), ouve:
  - `ai.case_opened`, emitido pelo trigger que já existe em `agent_cases`, o que cobre os 4 caminhos que abrem caso;
  - `central.aviso_criado` com `kind` `handoff` ou `case_stale`;
  - `ai.case_closed` (fecha a tarefa; cobre os 5 caminhos que fecham caso);
  - a primeira mensagem enviada por pessoa da equipe na conversa, ou a volta da conversa para a IA (fecha a tarefa do
    handoff — o plano confere qual evento já existe para isso).
- **Envio:** `WahaClient.sendMessage` com as portas de ritmo (`loadChannelKnobs` → `loadPacingState` →
  `decidePacing({resposta:true})` → envio → `recordSend`), como faz `aviso-fora-do-horario.ts`. **Nunca**
  `sendMessageHandler`, que cria conversa e mensagem.
- **Pendentes fora da janela e novas tentativas:** o cron de caso parado (de hora em hora) também esvazia
  `avisos_ao_responsavel` pendentes dentro da janela. Depois de 3 falhas: `falhou`, e o aviso fica na Central.
- **Ingestão:** `lib/waha/ingest.ts`, em `handleInbound` antes de `upsertContact` e em `handleOutboundFromUserPhone`,
  comparando com os números de aviso da equipe pelas variantes de `lib/channels/phone-variants.ts` (o mesmo jeito do
  `ehNumeroInterno`).
- **Tarefa por service role:** o handler grava `api_audit_log` (`crm_task.created`, ator sistema) e a atividade da
  tarefa à mão, porque o service role não passa pela rota.
- **Responsável que não enxerga a conversa** (restrição por número de canal): não recebe; o caso cai no padrão e, se
  também não puder, na Central.

## Fora do escopo

- Responder ao paciente pelo próprio WhatsApp (resposta é pelo link).
- Levar em conta folga ou horário do responsável.
- A IA escolher a pessoa por descrição.
- Mudar a fila e o rodízio de conversas.

## Como provar (Definition of Done)

- **Unidade:** escolha do responsável (assunto → padrão → ninguém), texto das três mensagens, fechamento da tarefa por
  desfecho do caso, ingestão ignorando número da equipe nos dois sentidos, passo antigo de follow-up só avança.
- **Banco (`pnpm test:db`):** isolamento entre 2 organizações nas tabelas novas; idempotência (o mesmo evento duas vezes
  gera uma tarefa e um envio); `baseline.sql` em install e update.
- **Pela tela, em ambiente fresco:** cadastrar o WhatsApp de uma pessoa, escolher responsáveis, simular um caso aberto
  e ver a tarefa, a linha "avisado" e a mensagem chegando num receptor HTTP de verdade no lugar do WAHA; com o
  WhatsApp vazio, ver o aviso ficar na Central.
- **Fragmento em `.changes/`:** `exige_acao` (o passo "Avisar a equipe" deixa de avisar), com o bloco "Requer atenção".
  Fora isso, nas clínicas nada muda até alguém preencher os campos.

## Sistema vivo

- **Entrada:** caso aberto, handoff, lembrete. **Saída:** tarefa + WhatsApp, ou Central.
- **Registro:** `avisos_ao_responsavel` e a linha "avisado às…" em Atendimentos.
- **Porta na navegação:** as telas já existem (Equipe, Distribuição de atendimento, Atendimentos, Tarefas).
- **Laço de retorno:** WhatsApp que não sai cai na Central, que é onde a equipe já olha.
