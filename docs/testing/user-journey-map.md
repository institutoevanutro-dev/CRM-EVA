# Mapa de Jornadas & Testes E2E — Experiência do usuário em VPS fresca

> Fonte da verdade do QA de produto do DeskcommCRM open-source. Cada caso aqui é
> exercitado **pelo frontend real** (Playwright), com contas de teste reais e
> recursos reais (banco fresco do `baseline.sql`, WAHA local, receiver de webhook
> real). Curl/API só como diagnóstico, nunca como prova de UX.
>
> Persona: **usuário leigo** que rodou o `install.sh` numa VPS e abriu o navegador.
> Ambiente de referência: banco 100% zerado + `bootstrap-owner.ts` (o que o kit faz).

## Convenções

A apresentação pública do aplicativo (`/legal/about`) é coberta em
`tests/e2e/error-pages.spec.ts`: visitante sem sessão recebe a apresentação,
descrição da integração opcional e links para login, privacidade e termos. A
liberação exata do caminho e a proteção dos subcaminhos são cobertas em
`lib/auth/public-paths.test.ts`. A prova de publicação deve conferir esses
mesmos links no navegador; imagem construída não substitui essa conferência.

- `[P0]` primeira impressão — bug aqui é vergonha pública; prioridade máxima.
- `[P1]` rotina diária do operador/atendente.
- `[P2]` exploração/edge.
- Resultado: `PASS` / `FAIL(bug#)` / `WARN` (funciona mas UX ruim).
- Evidência: screenshot/trace em `.superpowers/evidence/vps-qa/`.

---

## J1 — Onboarding do primeiro usuário `[P0]`

Contexto do código: primeiro usuário nasce do `scripts/bootstrap-owner.ts`
(install.sh); quem é convidado e ainda não tem conta entra por `/signup?invite=`.
Wizard: welcome → whatsapp → (nuvemshop se `NUVEMSHOP_ENABLED`) → setup-ai →
**testar** → invite-team → done. A ordem, os rótulos e o resumo final saem de uma
fonte só (`lib/onboarding/passos.ts`) — eram três listas que discordavam. Gate:
`organizations.onboarded_at`. MFA obrigatório pra admin logo após o wizard.

| # | Caso | Expectativa |
|---|------|-------------|
| J1.1 | Login com credenciais do bootstrap | entra e é redirecionado pro `/onboarding` (org sem `onboarded_at`) |
| J1.2 | Login com senha errada | mensagem clara "Email ou senha incorretos", sem stack |
| J1.3 | Welcome: termos não aceitos | botão avança desabilitado |
| J1.4 | Welcome: nome da org + timezone salvos | grava `display_name`/`timezone`, avança pro WhatsApp |
| J1.5 | Connect WhatsApp: WAHA ativo → QR aparece | sessão criada, QR renderiza via proxy, poll de status roda |
| J1.6 | Connect WhatsApp: "Pular por enquanto" | avança pro step correto (setup-ai quando Nuvemshop off) |
| J1.7 | Setup IA: criar agente default | `ai_agents` criado **e a versão publicada aponta para o provedor que a instalação escolheu**, com o modelo curado DAQUELE provedor; avança |
| J1.8 | Invite team: enviar convite SEM Resend configurado (realidade da VPS fresca) | UI **não mente**: mostra que email não saiu + oferece `accept_url` copiável |
| J1.9 | Done: "Ir para o Inbox" | seta `onboarded_at`, cai no `/app/inbox` |
| J1.10 | Gate MFA pós-onboarding | blocker aparece; enrolar TOTP + ver/salvar recovery codes funciona de ponta a ponta |
| J1.11 | Abandonar no meio e voltar (fecha browser no step 3) | retoma exatamente no step pendente |
| J1.12 | Tentar `/app/inbox` antes de concluir | redirect pro onboarding, sem loop |
| J1.13 | Reabrir `/onboarding` depois de concluído | redirect pro app (wizard não reabre) |
| J1.14 | Stepper com Nuvemshop desabilitado | numeração/etapas não quebram visualmente |
| J1.15 | Setup IA: erro de banco ao listar os números (a publicação não pode ser decidida) | UI **não mente**: agente criado como rascunho, causa técnica na tela e saída pro próximo passo; clicar de novo NÃO cria um 2º agente · **PASS** (`tests/unit/onboarding-agente-nao-publicado.test.ts`, `tests/unit/onboarding-setup-ai-aviso.test.tsx`) |
| J1.16 | Instalação escolheu OpenRouter (opção [1] do instalador) | o agente publicado usa `openrouter`, nunca `anthropic` — o provider da versão vence o da organização em runtime, então publicar o provedor errado entrega um "Publicado" que morre em toda mensagem · **PASS** (`tests/unit/onboarding-agente-nao-publicado.test.ts`) |
| J1.17 | Instalação em provedor cujo catálogo ainda não sincronizou (estado real de uma VPS nova: o baseline semeia ZERO modelos OpenRouter) | não publica e **diz a causa certa**: rascunho por falta de modelo, sem acusar o WhatsApp; oferece saída pro próximo passo · **PASS** (`tests/unit/onboarding-agente-nao-publicado.test.ts`, `tests/unit/onboarding-setup-ai-aviso.test.tsx`) |
| J1.18 | Não dá para ler qual provedor a instalação escolheu (erro no `select` de `organizations`) | não publica com chute — publicar "anthropic" quando não se sabe é o defeito de origem em roupa nova · **PASS** (`tests/unit/onboarding-agente-nao-publicado.test.ts`) |
| J1.19 | O agente entregue consegue mexer no CRM | nasce com as capacidades do pacote "Vender e mover o funil" ligadas e o funil de entrada no escopo — antes vinha com `tool_ids` e `pipeline_ids` vazios, isto é: conversava e não criava lead nem movia card · **PASS** (`tests/unit/onboarding-agente-nao-publicado.test.ts`, `tests/unit/capacidades-padrao-do-onboarding.test.ts`) |
| J1.20 | O escopo de funil chega ao turno REAL (agent-engine) | a ponte que monta as ferramentas do turno passa `pipeline_ids`; sem isso o campo era decorativo e toda escrita de lead era recusada, com a capacidade ligada na tela · **PASS** (`tests/unit/ponte-do-agente-passa-o-escopo.test.ts`) |

| J1.22 | Convidado que **ainda não tem conta** | a tela de aceite oferece "Ainda não tenho conta", o signup recebe o convite, não pede nome de empresa e trava o e-mail; ao confirmar, a pessoa vai para o aceite em vez de ganhar uma organização própria — antes ela virava **admin de uma empresa fantasma**, com wizard alheio e MFA de administrador · **PASS** (`lib/auth/convite-no-signup.test.ts`, `tests/e2e/invite-lifecycle.spec.ts` casos 10–12) |
| J1.23 | Convite expirado ou emitido para outro e-mail, no signup | falha FECHADA: não provisiona organização nenhuma e explica no login. Cair no provisionamento aqui devolveria o defeito de J1.22 para quem demorasse entre criar a conta e confirmar o e-mail · **PASS** (`lib/auth/convite-no-signup.test.ts`) |

| J1.24 | Ver o funcionário atender antes de terminar | passo novo entre treinar e chamar o time: ensaio com o runtime real (`is_dry_run`), nada enviado pelo WhatsApp. Trata os três estados — sem agente, agente em rascunho, e o caso normal — e o erro aparece aqui, não com o primeiro cliente de verdade · **PASS** (`tests/e2e/vps-fresh-onboarding.spec.ts`, `lib/onboarding/passos.test.ts`) |
| J1.25 | O passo 1 mostra o que a instalação já trouxe | provedor contratado, WhatsApp pronto, funil criado — cada linha MEDIDA. E o campo de nome vem vazio quando a organização ainda está com o "Minha Empresa" do instalador, em vez de obrigar a pessoa a apagá-lo · **PASS** (`lib/instalacao/ambiente.test.ts`) |
| J1.26 | O quadro de clientes deixa de nascer de e-commerce | passo novo entre treinar e ver ele atender. `trg_seed_default_pipeline_for_org` semeia "Carrinho abandonado / Em separação / Enviado" em TODA organização, e a clínica abria o quadro dela e lia isso. A sugestão sai do MESMO modelo que vai atender — se ela falha, o dono descobre agora e não com o primeiro cliente · **PASS** (`tests/e2e/wizard-do-funcionario.spec.ts`, `lib/onboarding/proposta-de-funil.test.ts`) |
| J1.27 | O quadro **ensina o funcionário a percorrê-lo** | MEDIDO em 2026-08-13: **312 etapas em 43 funis, 4 com `agent_stage_hint`** — e as 4 de organizações de teste. Toda instalação real nascia com `coberturaDoFunil()` devolvendo `mudo: true`: o assistente tinha o funil no escopo (J1.20) e não sabia o que significava nenhuma coluna. Aqui uma coluna é NOME + DESTINO indissociáveis · **PASS** (`tests/invariants/quadro-do-onboarding.test.ts`, 7 casos contra o Postgres do baseline) |
| J1.28 | Sem chave de IA, o passo ainda entrega quadro | falha ABERTA na informação, FECHADA na ação: seis quadros prontos por ramo, escolhidos pelo que o dono escreveu no passo 1, e a tela DIZ que a sugestão não veio. Devolver erro deixaria a pessoa com o funil de e-commerce, que é o defeito que o passo existe para consertar · **PASS** (`lib/onboarding/sugerir-funil.test.ts`, `tests/e2e/wizard-do-funcionario.spec.ts`) |
| J1.29 | O passo 1 pergunta **o que o negócio faz** | era o dado que faltava no produto inteiro: sem ele os três modelos de prompt diziam "loja online" e o quadro nascia de e-commerce — os dois defeitos vinham da mesma origem, uma instalação que nunca pergunta em que ramo entrou · **PASS** (`tests/e2e/wizard-do-funcionario.spec.ts`) |
| J1.30 | Sem chave da IA, o passo de treinar PEDE a chave | o passo 1 media e escrevia "Falta a chave da inteligência artificial" — diagnóstico certo, saída nenhuma: a pessoa teria de descobrir sozinha que existe uma tela de credenciais, e onde. Agora ela cola a chave no passo em que a chave passa a importar, um clique antes de o funcionário nascer com ela · **PASS** (`tests/e2e/wizard-do-funcionario.spec.ts`) |
| J1.31 | A chave é testada com uma GERAÇÃO, não com uma listagem | "Validada" nunca significou "funciona": o validador bate em `GET /v1/models`, que responde 200 com a conta zerada. `provarSaldo` existia e **nenhuma tela a chamava** (evento sem consumer, anti-pattern nº 3 do CLAUDE.md). Agora o passo de treinar confere e diz o resultado — e distingue "sem crédito" de "não consegui conferir", que pedem conselhos opostos · **PASS** (`lib/instalacao/prova-de-credito.test.ts`, `tests/e2e/wizard-do-funcionario.spec.ts`) |
| J1.32 | A janela entre cadastrar a chave e ela ser confirmada | MEDIDO percorrendo o wizard: quem colava a chave lia "Não consegui testar o crédito" e "Falta a chave da inteligência artificial" no mesmo segundo — as duas frases mandam cadastrar de novo o que já está lá. A validação roda em SEGUNDO PLANO, então a janela existe sempre; o retrato passou a distinguir confirmada de em-verificação, e a tela espera em vez de acusar · **PASS** (`lib/instalacao/retrato.test.ts` — o arquivo não tinha teste nenhum antes) |
| J1.33 | A verificação em duas etapas deixa de ser imposta | MEDIDO percorrendo o wizard: "Começar a usar" entregava o dono num bloqueador de tela cheia pedindo um aplicativo autenticador — um sétimo passo que a barra de progresso nunca anunciou, e que TODA instalação self-host recebia, porque o `install.sh` cria o dono como platform admin. Agora é escolha: `platform_admins.mfa_required` (que existia e **nunca era lido** — controle decorativo) e `organizations.settings.security.mfa_required`, ambos com padrão não-exigir · **PASS** (`tests/e2e/mfa-opcional.spec.ts`, `lib/auth/politica-mfa.test.ts`) |
| J1.34 | Ligar e desligar a verificação, pela tela | o único ponto de cadastro do produto era o próprio bloqueador — sem um botão em Configurações › Segurança, tornar o cadastro opcional deixaria a proteção INALCANÇÁVEL. E desligar não existia em lugar nenhum: `enrollMfa` só apaga fator não verificado. Desligar o próprio fator exige sessão `aal2`, senão uma sessão roubada desliga a proteção com um clique · **PASS** (`tests/e2e/mfa-opcional.spec.ts`) |
| J1.35 | Cadastrar e PROVAR são perguntas diferentes | `mfaEmDivida()` começava consultando a política, então quem ativasse a verificação por vontade própria teria o fator ignorado na sessão — o mesmo que não ter. Com o cadastro opcional isso viraria o buraco central da mudança. Agora quem TEM fator prova, sempre, qualquer que seja o papel · **PASS** (`tests/unit/require-role-mfa.test.ts` — o caso do manager INVERTEU, e a inversão aperta) |
| J1.36 `[P0]` | Instalação com `ORG_NAME` e `ORG_NICHO=clinica` no `.env` | a organização nasce com o nome do cliente e com o onboarding feito: a primeira tela do dono pula o assistente e abre no funil "Agendamentos" do pacote de clínica, sem o funil de pedidos · **a provar pela instalação da Clínica Aurora (Plano 3)** (hoje medido sem tela: `hostgator-setup-kit/test-validators.sh` e `tests/invariants/install-organizacao.test.ts`) |

> **Cobertura em camadas (J1.22/J1.23):** a decisão de *não provisionar* é provada por unitário, porque é uma função pura e roda no gate obrigatório. O caso de tela cobre o caminho visível (CTA → signup com o token → campos certos). O que **não** está coberto ponta a ponta é a volta do link de confirmação de e-mail: exigiria caixa de e-mail no e2e, e a spec que faria isso é a de instalação fresca, que está fora do CI.

> **A jornada J1 passou a ter GATE.** `tests/e2e/wizard-do-funcionario.spec.ts` roda no CI (SPECS_PARTE_1) e cobre o wizard inteiro pela tela — do login ao "Começar a usar" — criando a PRÓPRIA organização, porque o seed compartilhado entrega uma já onboardada e zerá-la mandaria as specs seguintes para dentro do onboarding. Fica de fora só o ensaio com resposta real, que exige chave de IA com saldo. `vps-fresh-onboarding.spec.ts` continua fora do gate (depende de WAHA, Redis, Resend e Nuvemshop) e segue sendo a prova mais completa, para rodar à mão.

> **Achado ABERTO (não é regressão, é primeira impressão):** percorrendo o wizard inteiro num tenant fresco, o botão "Começar a usar" entrega o dono no Inbox e a PRIMEIRA coisa que ele vê é um modal bloqueante de verificação em duas etapas — um sétimo passo que a barra de progresso do wizard nunca anunciou. O MFA obrigatório para `admin` é decisão de produto e está correto; o que está errado é ele aparecer como surpresa depois de seis passos que se apresentaram como o caminho completo. Conserto natural: virar passo do wizard, ou ao menos ser anunciado na tela final. Fora do escopo da frente do quadro de clientes.

> **J1.21 — FECHADA.** O agente do onboarding nascia `kind='rag_bot'` (o default do banco, de quando o produto só tinha o formato antigo), abria no editor legado — Temperature, Top K, Similarity threshold — e as capacidades que ele recebia ligadas ficavam **invisíveis** para o dono: funcionavam no runtime e não tinham superfície de configuração, que é o invariante 6 do Sistema Vivo quebrado.
>
> O que travava a virada era o editor novo exigir `credential_id`, enquanto instalação pelo kit funciona com a chave de plataforma do `.env` e não tem nenhuma linha em `ai_provider_credentials` — o dono cairia numa tela onde não consegue salvar nada. Resolvido nas duas pontas: `versionShapeSchema` aceita `credential_id: null` (= a chave da instalação), o seletor oferece essa opção, e a rota de versões **recusa** o nulo quando o ambiente não tem chave daquele provedor (falha fechada — senão publicaria um agente que morre em toda mensagem).
>
> MEDIDO na tela, num tenant fresco: o funcionário criado no wizard abre no editor atual, com "Chave de acesso: A chave desta instalação (anthropic)", o pacote "Vender e mover o funil" ativo, e a contagem de capacidades que ele traz. (O número saiu daqui: já dizia 12 quando eram 16, e o teto foi de 20 para 25. Para o valor de hoje: `pnpm exec tsx -e 'import("@/lib/ai/agents/capacidades-padrao").then(m => console.log(m.capacidadesPadraoDoOnboarding().length))'`.)

## J1b — Primeira tela: painel Início `[P0]`

- `[P0]` Depois do login, a primeira tela é o **Início**: gerente vê "Meu dia" + "Visão da clínica" (três blocos com o período no título: a clínica hoje, atendimento dos últimos 30 dias, vendas do mês) + "Gestão" (Sistema, Gasto com IA, Para arrumar); colaborador só "Meu dia" — `tests/e2e/painel-inicio.spec.ts`.
- `[P0]` Tipo de atendimento sem responsável aparece em **Para arrumar** (contado no quadro e nomeado na lista por tipo) e a linha leva à Agenda (o caso real: "Acupuntura — Dra. Lúcia Prado", 2026-09-21) — mesma spec. Evidência em `.superpowers/evidence/painel-inicio-*.png`.
- `[P0]` **Meu dia é por pessoa, mais a fila de ninguém** (Início claro, 2026-11-11): cada atendente vê a própria conversa esperando **e a que está sem responsável** (quem espera há mais tempo primeiro), com a espera de mais de 3 dias numa linha à parte; o próprio compromisso de hoje; e os avisos **por assunto**, só os ligados ao que é dela — nunca os da colega nem os da clínica. Sem tarefa, o quadro de tarefas vira uma linha. O gerente vê a fila, o aviso da clínica e a **Visão da clínica** (esperando agora na clínica toda, consultas de hoje, agenda por profissional), que a atendente não vê nem pela rota (403). Sem estouro horizontal em 1280/1440/375 e, em 375, todo alvo de toque do Início com 44 px — `tests/e2e/inicio-por-pessoa.spec.ts`. Evidência em `.superpowers/evidence/inicio/`.

## J2 — Conectar WhatsApp e Central de Conexões `[P0]`

| # | Caso | Expectativa |
|---|------|-------------|
| J2.1 | Central lista a sessão criada no onboarding | card com status coerente |
| J2.2 | Conectar novo WhatsApp (admin) | sessão STARTING → SCAN_QR, QR visível no dialog |
| J2.3 | QR escaneado com celular real (**precisa do Rafael**) | status WORKING, card "Conectado" |
| J2.4 | Reconectar sessão | volta a SCAN_QR/WORKING sem duplicar sessão |
| J2.5 | WAHA derrubado (docker stop) | banner claro, botões desabilitados, 503 amigável |
| J2.6 | Atendente (role agent) não vê botão de conectar | gate admin respeitado na UI |
| J2.7 | AntiBanSheet: editar ritmo/janela/teto | salva, persiste em `channel_knobs`, validação de janela |

## J3 — Agentes de IA `[P0]` (criação) / `[P1]` (rotina)

| # | Caso | Expectativa |
|---|------|-------------|
| J3.1 | Agente default do onboarding aparece em `/app/ai/agents` | lista consistente |
| J3.2 | Criar agente novo pelo builder: draft → publicar | bloqueios de publish EXPLICADOS (credencial, número) |
| J3.3 | Knowledge sources: 4 slots visíveis, status honesto | sem "Em breve" enganoso no caminho principal |
| J3.4 | Mensagem inbound → bot responde (WAHA + AI key real) | resposta chega na conversa, `sent_via='bot'` |
| J3.5 | Bot NÃO responde quando humano assumiu (claim) | guard `assignee_kind='user'` |
| J3.6 | Handoff G1 ("quero falar com humano") | conversa vai pra fila humana, aviso visível |
| J3.7 | AI Gateway key ausente | feedback visível (hoje: skip silencioso — candidato a bug de UX) |
| J3.8 | Central de avisos do agente (sino) | eventos aparecem com copy leiga |
| J3.9 | Propostas do flywheel: aplicar bullet | nova versão publicada, badge atualiza |
| J3.10 | Escolher o que o agente pode fazer, por jornada de trabalho | 6 pacotes em português, com explicação e contagem — não uma lista de `crm_*` monoespaçado · **PASS** (`tests/e2e/capacidades-do-agente.spec.ts`) |
| J3.11 | Ligar "Atender e responder" NÃO dá direito de mandar WhatsApp | a capacidade de risco crítico fica destacada, exigindo marcação individual; desligar a jornada leva ela junto · **PASS** |
| J3.12 | Modo avançado: ficha por capacidade + nome técnico | o `name` técnico só aparece aqui; fora dele o leigo lê rótulo, o que toca e risco · **PASS** |
| J3.13 | A escolha sobrevive ao salvar e recarregar | o servidor aceita a lista (o mesmo teto da tela, `TETO_TOOLS_POR_AGENTE`, fonte única) e o estado volta igual · **PASS** |
| J3.14 | Ver se o que está ligado está funcionando (aba Capacidades) | usos, falhas, quantos vieram de teste, última vez — e o que fazer com cada número · **PASS** (números escritos pelo emissor real de audit) |
| J3.15 | O teto recusa a passagem, explicando em português | **PASS** — exercitável desde que o catálogo cresceu (57 capacidades). `capacidades-do-agente.spec.ts` liga "Atender" sobre as 8 do seed e prova a recusa por 1 vaga. A afirmação "não exercitável hoje, com 16 capacidades no catálogo" VENCEU |
| J3.16 | Escrever o prompt, abrir o Teste e voltar (auditoria 17/11, lote 1, P0) | o texto não salvo continua; o Teste avisa "Há mudanças não salvas" e não roda a versão velha · **PASS** pela tela (Chromium e WebKit, `.superpowers/evidence/a1/`) + `tests/unit/editor-do-agente-nao-perde-o-que-foi-escrito.test.tsx` |
| J3.17 | Sair da tela com mudança não salva | link do menu e recarregar perguntam "Sair sem salvar?"; o "voltar" do navegador NÃO é interceptado (App Router não deixa cancelar `popstate`) · **PASS** |
| J3.18 | Aplicar proposta, reverter, pausar, trocar Automático/Assistido | cada um pergunta antes e diz o que muda para o paciente; aplicar e reverter esperam quem tem texto por salvar; o rascunho que o reverter tira do editor reabre pelo Histórico · **PASS** |
| J3.19 | Ações do menu "⋯" da lista de agentes | o cartão muda sem F5, e fechar Renomear/Pausar/Arquivar não deixa a página sem clique (era `pointer-events: none` no body com o menu modal) · **PASS** |
| J3.20 | Gestor abre o agente; "Novo agente" com acervo; agente legado | faixa "Só administradores editam e testam agentes"; materiais e funis aparecem na criação; o legado conclui no editor, com o prompt dele · **PASS** |

## Chaves de acesso à IA `[P0]`

- `[P0]` Colar chave inválida e entender o motivo — `tests/e2e/credenciais-de-ia.spec.ts`. Achados corrigidos em 2026-09-02: lista de modelos colada por vírgula no card; "Validando…" eterno após restart; erro em código (`auth_failed_401`, no card e no toast); diálogo sem dizer quando usar cada provedor nem onde pegar a chave; contagem "em uso" divergente do DELETE. **PASS** — executada de verdade contra browser real (Supabase local pg17 + baseline + Chromium) em 2026-09-02, depois que o Docker da máquina (antes indisponível) voltou. A própria execução achou um SEXTO defeito que a leitura de código não tinha achado: `descreverErroDeValidacao` não classificava `TypeError` (o nome que o `fetch()` do Node usa para falha de rede/DNS) como erro de rede, e o card mostrava "Falha na validação (TypeError)." cru em vez da frase amigável — corrigido em `lib/ai/credenciais/erro-de-validacao.ts`, com caso de teste. Evidência em `.superpowers/evidence/credenciais-de-ia.png`.

## J4 — CRM e Pipelines `[P1]`

| # | Caso | Expectativa |
|---|------|-------------|
| J4.1 | Pipeline default existe pra org nova | Kanban abre com 8 colunas |
| J4.2 | Criar lead manual pelo dialog | card aparece na coluna certa |
| J4.3 | Drag-and-drop entre colunas | posição persiste após reload |
| J4.4 | Ganhar lead (mover pra "Pago") | status won + `closed_at` |
| J4.5 | Perder lead exige motivo | sem motivo → validação clara |
| J4.6 | Filtro por owner | leads coerentes com filtro |
| J4.7 | Bulk: mover/taguear 2+ leads | funciona; automações disparam por lead |
| J4.8 | Timeline do contato mostra atividades do lead | merge contato+leads correto |
| J4.9 | Vocabulário customizado (Pedido/Pago/Cancelado) | UI reflete em todo o kanban |
| J4.10 | Editar config de pipeline como agent | 403 amigável |
| J4.11 | Painel de Evolução → CTA da lacuna de funil | leva a Configurações › Funis, não ao quadro (executado 2026-07-27, manager) |
| J4.12 | Mapear passo do agente → etapa e salvar | persiste no reload e em `crm_stages.agent_stage_hint` (executado 2026-07-27) |
| J4.13 | Etapa já usada por outro passo | some das demais listas; volta ao desfazer (executado 2026-07-27) |
| J4.14 | «Ganho»/«Perdido» num funil sem etapa de fechamento | explica o motivo, não mostra lista vazia (executado 2026-07-27) |
| J4.15 | Lista de funis com o usuário em DUAS organizações | mostra só a org ativa — nunca funis homônimos de outra (executado 2026-08-03; **defeito encontrado e corrigido**) |
| J4.16 | Criar funil pela tela do Kanban | nasce com Novo · Em andamento · Ganho · Perdido, e o quadro abre com as 4 colunas (executado 2026-08-03) |
| J4.17 | Renomear, reordenar (↑↓) e eleger padrão | persiste; o padrão anterior é liberado antes do novo (executado 2026-08-03) |
| J4.18 | Arquivar o funil PADRÃO | recusa explicada: "marque OUTRO funil como padrão antes" (executado 2026-08-03) |
| J4.19 | Arquivar o ÚLTIMO funil ativo | recusa explicada: sem funil não há quadro (executado 2026-08-03) |
| J4.20 | Arquivar funil que é destino de formulário/automação | recusa NOMEANDO a fonte ou a regra (coberto por unit; `webhook_sources` cascateia) |
| J4.21 | Lista de funis como `agent` | vê a lista e abre o quadro, sem nenhum controle de escrita (executado 2026-08-03) |
| J4.22 | **Mensagem de contato desconhecido chega pelo webhook do WAHA** | card nasce no funil de entrada (`is_default`), na primeira etapa aberta, com o NOME de quem escreveu — nunca `@c.us`/`@lid` (executado 2026-08-06 · `conversa-vira-lead.spec.ts`) |
| J4.23 | Timeline do card recém-nascido | diz **"Entrou pelo WhatsApp"** — card que aparece sem explicação destrói a confiança no automatismo (executado 2026-08-06) |
| J4.24 | Segunda mensagem do MESMO contato | **não** abre um segundo card: um lead por demanda, não um por mensagem (executado 2026-08-06) |
| J4.31 | **Marcar em que funis o assistente pode mexer** | nasce FECHADO (a tela explica: "conversa normalmente, mas não mexe em negócio"); a marcação sobrevive ao salvar E RECARREGAR — o defeito do campo que "se desmarca sozinho" (`escopo-de-funil-do-agente.spec.ts`, 2026-08-07) |
| J4.32 | Funil marcado que o assistente não sabe percorrer | a lacuna de tradução aparece AO LADO da marcação, e só no funil marcado — fora do escopo ela não custa nada |
| J4.33 | Funil de ENTRADA fora da marcação | avisa que as conversas novas viram negócio ali e vão se acumular sem que o assistente possa organizá-los |
| J4.34 | O assistente tenta mover card de funil que não é dele | não move, e abre aviso PRÓPRIO na Central ("quis organizar um negócio de um funil que não é dele") — não o aviso de falha, porque nada falhou |
| J4.35 | Uma pessoa desfaz uma movimentação do assistente | vira atividade na timeline com a etapa que a IA escolheu; agregado por etapa responde "onde ele mais erra" |
| J4.28 | **A IA ouve um dado na conversa e o propõe** | a pendência aparece na ficha do contato COM o trecho que a pessoa escreveu; nada é gravado até alguém decidir (`confirmar-dado-do-contato.spec.ts`, executado 2026-08-07) |
| J4.29 | Confirmar a sugestão | o dado entra na ficha, sobrevive ao reload, e a pendência some — não fica botão para o que já foi decidido |
| J4.30 | Descartar a sugestão | some da tela **sem gravar**; a recusa é auditada, porque "vi e decidi não gravar" é sinal de onde a IA erra |
| J4.26 | **Salvar o e-mail de um contato pela tela** | fica salvo, aparece na ficha e sobrevive ao reload. Era **500** até 2026-08-06: o handler escrevia em `email_normalized`, coluna GERADA, e o Postgres abortava o UPDATE inteiro (`contato-salva-email.spec.ts`) |
| J4.27 | Anonimizar um contato (LGPD) | mesma causa da J4.26 na rota `/api/v1/lgpd/anonymize` — **a anonimização não acontecia**. Corrigido; guardado pelo invariante de colunas geradas, ainda **sem prova de tela**. Desde a migration 0317 o botão chama a mesma rotina do pedido formal (antes deixava etiquetas, consentimento, dados de origem, foto e a identidade do Instagram); provado no banco, com a função real do botão, em `tests/invariants/lgpd-botao-limpa-o-que-o-pedido-limpa.test.ts` — segue **sem prova de tela** |
| J4.25 | ⚠️ O funil de entrada de uma org nova é de **e-commerce** | `fn_seed_default_pipeline_for_org` semeia "Pedidos" com *Carrinho abandonado · Pago · Em separação…*. Numa clínica ou imobiliária, o lead nasce em **"Carrinho abandonado"**. Achado em 2026-08-06 ao provar J4.22; conserto é decisão de produto (spec 17 passo 4) |
| J4.36 | **Editar campos do funil pela barra da conversa** | só os customizados (`settings.fields`) aparecem como inputs; título/valor ficam no dossiê. Salvar grava `custom_fields` no mesmo PATCH do quadro e a seção relê · `tests/unit/inbox-campos-lead.test.tsx` |
| J4.37 | **Marcar como perdido oferece os motivos do FUNIL** (#918) | a janela lista `settings.lost_reasons` do funil do card, recusa em "Outro" o texto que o trigger negaria (22023) e diz onde se cadastra um motivo novo; confirmar grava o motivo com o texto do operador · `tests/e2e/motivos-de-perda-do-funil.spec.ts` (SPECS_PARTE_1) + `tests/unit/kanban-motivos-de-perda-do-funil.test.tsx` (9 casos). Evidência: `evidence/motivos-de-perda-do-funil/` |
| J4.40 | ⚠️ **"Motivos de perda extras" da ORGANIZAÇÃO não tem consumidor** | `organizations.settings.lost_reasons_extra` (o campo "Motivos de perda extras (separados por vírgula)" em Configurações › Organização, `app/app/settings/tenant/_form.tsx`) não é lido pelo trigger `fn_validate_lost_reason_required` — que só olha `crm_pipelines.settings.lost_reasons` — nem pela janela de perder. Medido: `grep lost_reasons_extra` só devolve as telas de configuração e os schemas; no `baseline.sql` ele aparece apenas dentro de um `comment on function`. Defeito PRÉ-EXISTENTE, não introduzido pelo #938 — mas depois dele o produto tem dois campos quase homônimos, um que funciona (funil) e um que não (organização). Saídas possíveis: o trigger unir organização ∪ funil, ou o campo sair da aba Organização. Decisão do dono |
| J4.39 | **Tag em lote oferece as tags que já existem** (#852, item 3) | o menu "Tag…" lista até 10 tags dos leads do quadro e digitar filtra. ⚠️ Defeito achado NA TRIAGEM e medido em jsdom: o typeahead do menu do Radix roubava o foco do campo na primeira tecla (digitar "goo" deixava "g" no campo) e o Enter aplicava a tag do MENU a todos os selecionados · `tests/unit/tag-em-lote-mostra-existentes.test.tsx` (4 casos, um deles no ponto de uso). **Falta prova de tela**: abrir o quadro com ≥12 tags distintas, selecionar 2 cards, digitar uma tag nova que comece como uma existente e conferir o texto inteiro no campo |
| J4.42 | **O funil arquivado tem porta de volta** (DeskcommCRM #979) | a gaveta "Funis arquivados (N)" nasce FECHADA na tela de Funis, abre com um clique, e de lá o funil volta para a lista viva (sobrevivendo ao reload) ou é excluído de vez com painel de confirmação. As duas asserções que impedem a regressão: o arquivado **não** aparece na lista de trabalho **nem no seletor de destino da importação** (o vazamento que os PRs #941/#944 tiraram de outras telas), e quem é `agent` não vê a gaveta nem o nome do funil arquivado. `tests/e2e/funil-arquivado-volta-pela-tela.spec.ts` (SPECS_PARTE_4) + `tests/unit/funil-arquivado-caminho-de-volta.test.ts` (4 casos, a regra da rota). A spec grava medidas (`getBoundingClientRect`) e capturas em `.superpowers/evidence/funil-arquivado-volta/`. ⚠️ **ESCRITA NESTA ENTREGA E AINDA NÃO EXECUTADA** — nenhum job a invocou até aqui, e verde local também não existe; quem decide é a primeira rodada do `e2e`. Se reprovar por ambiente, o lugar dela é o `FORA_DO_CI` COM o motivo medido, nunca uma exclusão preventiva |
| J4.43 | **Parecidos — confira e "Juntar com outra ficha"** (porte do DeskcommCRM #3640) | o gestor abre Contatos › Duplicados e vê, depois dos grupos fortes, a seção "Parecidos — confira" com o par sugerido pelo nome; "Comparar" abre as duas fichas lado a lado (nascimento, CPF cadastrado sem o número, endereço, prontuário, pedido de parar, IA, origem, conversas, negócios), e só então aparecem "Juntar" e "Não são a mesma pessoa". Dispensar some com o par e ele não volta ao reabrir (1 linha `discarded` em `merge_queue`). Na ficha, "Juntar com outra ficha" busca, compara e junta: a ficha ligada ao prontuário começa como "Este fica", escolher a outra desabilita "Juntar" com o motivo, e depois da junção as duas conversas ficam com quem ficou, o vínculo com o prontuário continua e a tela vai para a ficha que ficou. O atendente (`agent`) não vê a seção. `tests/e2e/juntar-contatos-duplicados.spec.ts` (capturas `.superpowers/evidence/juntar-contatos/07` a `11`) + `tests/unit/contatos-duplicados-rota.test.ts`, `tests/unit/juncao-avisos.test.ts`, `app/api/v1/contacts/merge/route.test.ts`. ⚠️ **ESCRITA E AINDA NÃO EXECUTADA** — quem decide é a primeira rodada do `e2e` no CI. **Safari: pendente** — não rodou nesta entrega (sem servidor local); roteiro para conferir à mão, desktop e 390 px: abrir uma ficha, "Juntar com outra ficha", buscar, "Comparar", "Juntar" e conferir que a confirmação aparece por cima do diálogo, com altura, e que nada rola na horizontal |
| J4.38 | **Excluir um card pelo menu do próprio card, inclusive no toque** (#910) | o botão de ações é visível sem hover em aparelho de toque (opacidade COMPUTADA, não a string do `className`) e o menu traz "Excluir", que abre o `AlertDialog` da doutrina destrutiva · `tests/e2e/lote-no-quadro-do-funil.spec.ts` (bloco de toque) + `tests/unit/kanban-card-excluir.test.tsx` (5 casos). Evidência: `evidence/excluir-card-no-toque/` |
| J4.41 | **Arrastar o mesmo card duas vezes seguidas** (#916, PR #919) | o segundo arrasto, feito logo depois do primeiro e com o refetch do quadro segurado (a rede lenta de uma VPS distante), responde `200` e o card chega à terceira etapa, sem o aviso "modificado por outro usuário" e sem recarregar a página; o banco guarda a etapa final. `tests/e2e/kanban-owner-filter.spec.ts`, funil próprio, arrasto pelo teclado do `@hello-pangea/dnd` (executado 2026-09-16, ambiente fresco do `baseline.sql`). Evidência: `evidence/arrastar-duas-vezes/01-depois-do-primeiro.png` (o card na segunda etapa, depois do primeiro arrasto) e `evidence/arrastar-duas-vezes/02-depois-do-segundo.png` (na terceira, depois do segundo) |
| J4.44 | **Quem só visualiza não recebe escrita em lote** (porte do DeskcommCRM #5235) | com 2 cards marcados, o `viewer` vê só "2 selecionados" e Cancelar (e Cancelar limpa a seleção); o `agent` vê Mover para…, Etiqueta…, Marcar como perdido… e Excluir, sem Responsável… · **PASS pela tela** (`tests/e2e/lote-no-quadro-do-funil.spec.ts`, bloco "o papel decide o que a barra oferece", executado 2026-12-01 em banco do baseline) + `components/kanban/bulk-sem-escrita-para-viewer.test.tsx`. Evidência: `.superpowers/evidence/lote-no-funil/08-…` e `09-…` |
| J4.45 | **Novo contato com número sem WhatsApp não abre conversa vazia** (porte do DeskcommCRM #5438) | Contatos › Novo contato com um celular que o canal responde não ter conta: a ficha é salva ("Contato criado") e nenhuma conversa nasce (contagem de `conversations` = 0 no banco) · `tests/e2e/numero-sem-whatsapp.spec.ts`, bloco "#5438" (spec escrita em 2026-12-01, **ainda não executada localmente** (sem Supabase local do CRM de pé) — a primeira execução é a do job `e2e`, parte 4) + `tests/unit/contato-novo-sem-whatsapp-sem-conversa.test.ts`. Evidência: `.superpowers/evidence/numero-sem-whatsapp/novo-contato-sem-conversa.png` |
| J4.46 | **Editar contato oferece o nome do WhatsApp** (porte do DeskcommCRM #5314) | contato sem nome no cadastro abre o Editar com o campo Nome vazio e o aviso "Este contato ainda não tem nome no cadastro." + "Usar este nome"; nada é preenchido nem gravado sem o clique, e o Salvar grava o nome · `tests/e2e/numero-sem-whatsapp.spec.ts`, bloco "#5314" (spec escrita em 2026-12-01, **ainda não executada localmente** (sem Supabase local do CRM de pé) — a primeira execução é a do job `e2e`, parte 4) + `components/contacts/EditContactDialog.nome-do-canal.test.tsx`. Evidência: `.superpowers/evidence/numero-sem-whatsapp/editar-oferece-nome.png` |

## J5 — Time: convites e atuação de atendentes `[P0]` (convite) / `[P1]` (rotina)

| # | Caso | Expectativa |
|---|------|-------------|
| J5.1 | Admin convida atendente pela UI (sem Resend) | UI diz a verdade + accept_url copiável |
| J5.2 | Convidado abre link, cria sessão, aceita | vira membro agent, cai no inbox |
| J5.3 | Atendente vê APENAS fila + suas conversas | escopo RLS na prática |
| J5.4 | Atendente dá claim numa conversa da fila | claim ok; 2º atendente levando 409 amigável |
| J5.5 | Transferir conversa pra colega | imediata; transferir NÃO zera o contador de não-lidas (só ler ou responder como pessoa zera); a Central não tem aba Fila (Todas, Minhas, Mais) |
| J5.6 | Atendente tenta ver billing/api-tokens | 403 página amigável |
| J5.7 | Revogar atendente | perde acesso na hora (próxima navegação) |
| J5.8 | Revogar último admin | bloqueado com explicação |
| J5.9 | Link de convite expirado/adulterado | tela clara, sem stack |
| J5.10 `[P0]` | Convite pendente aparece na aba **Membros** | seção "Convites" lista e-mail, papel, interface, status (Pendente/Aceito/Expirado/Revogado), data de envio e de expiração, quem convidou · antes só existia numa lista efêmera dentro do modal "Convidar membros" · `lib/team/convite-status.test.ts` + `tests/e2e/invite-lifecycle.spec.ts` casos 13–16 |
| J5.11 `[P0]` | E-mail do convite **não saiu** (VPS sem Resend) | a linha mostra "Não saiu" + botão **Copiar link** ali mesmo (usa `team_invites.email_dispatched`, antes só legível no `api_audit_log`) — o admin não fica achando que enviou |
| J5.12 | Admin **revoga** um convite pendente | `POST /api/v1/team/invites/[id]/revoke` marca `revoked_at`; o aceite passa a recusar o token mesmo dentro da validade; audita `member.invite_revoked` |
| J5.13 | Admin **reenvia** um convite | `POST /api/v1/team/invites/[id]/resend` re-assina o mesmo `invite_id`, renova o prazo (7 dias, `INVITE_TTL_SECONDS`), audita `member.invited`; reconvidar o mesmo e-mail pendente pela tela de convite RENOVA a linha (índice único parcial) |
| J5.14 | Manager vê a lista, mas não as ações | leitura é `team_invites_select` (manager+); reenviar/revogar são admin-only (403) |
| J5.15 | Atendente **não mexe na nota interna de um colega** por fora da tela | a tela já escondia o botão; desde a migration 0319 o banco também recusa: criar nota em nome de outro, editar, apagar ou trocar o anexo da nota alheia. Autor e gestor continuam podendo · `tests/invariants/nota-interna-somente-autor-ou-gestor.test.ts` (JWT de somente leitura, dois atendentes, gestor, administrador e outra organização). O nome que assina a nota e a data dela vêm do banco (`nota-interna-autoria-vem-do-banco.test.ts`), o anexo é sempre um arquivo da conversa da própria nota (`nota-interna-anexo-da-propria-conversa.test.ts`), e apagar a CONVERSA por fora, que levava a nota junto, é só de gestor (`conversa-apagar-so-o-gestor.test.ts`). **Falta prova de tela** (Playwright): o autor apaga a própria nota, o gestor apaga a de um atendente, o colega não vê o botão; a nota criada pela tela aparece com o nome de quem escreveu |
| J5.16 | Atendente vê em **IA › Casos** só os casos das conversas que pode abrir, e só o sistema escreve neles | lista, detalhe e resposta ao caso leem com a sessão; a RLS de `agent_cases` herda a visibilidade da conversa (0319). Escrita direta nas três tabelas do caso devolve 403 · `tests/invariants/casos-so-o-servidor-escreve.test.ts` + `tests/unit/ai-cases-routes.test.ts`. O RPC de atribuir só aceita quem vê a conversa (`atribuir-conversa-exige-ver-a-conversa.test.ts`); o aviso de caso parado, `demandas.assunto` e a carga da fila não carregam mais o texto do caso para quem não o vê (`caso-nao-vaza-por-copia.test.ts` + `tests/unit/case-stale-watcher-sem-titulo.test.ts`); a leitura do caso pergunta a visibilidade por organização, não por caso, e a aba Concluídos vem em páginas de 200 com "Carregar mais" (`casos-concluidos-leitura-limitada.test.ts`, com oráculo papel × modo, + `tests/unit/ai-cases-routes.test.ts`). **Falta prova de tela**: com "Só os seus" em Configurações › Atendimento, entrar como atendente e conferir que IA › Casos não lista caso de conversa alheia, e como gestor que lista todos; abrir Concluídos com mais de 200 casos e usar "Carregar mais"; assumir, transferir e soltar uma conversa pela Inbox |
| J5.17 | Atendente **não desbloqueia nem bloqueia contato** por fora da tela | só o pedido de parar (ingestão) e o botão Desbloquear do administrador mudam o bloqueio; a sessão que tenta recebe 403 `bloqueio_do_contato_so_o_servidor` e editar o resto da ficha segue normal · `tests/invariants/bloqueio-do-contato-so-o-servidor.test.ts`. O telefone de um contato BLOQUEADO também não muda pela sessão (a ficha responde 409 "Este contato pediu para não receber mensagens…"), e juntar contatos leva o bloqueio para o que sobra · `tests/invariants/bloqueio-acompanha-o-telefone.test.ts` + `tests/unit/contato-bloqueado-telefone.test.ts`. **Falta prova de tela**: na ficha de um contato bloqueado, editar o nome (salva) e trocar o telefone (aviso, não salva); juntar um bloqueado a uma duplicata livre e conferir que o resultado fica bloqueado; desbloquear como administrador |
| J5.18 | Atendente **baixa a conversa em PDF** pelo cabeçalho da conversa | um clique no ícone de PDF ao lado da lupa desce o histórico em ordem, com quem falou (contato, pessoa da equipe pelo nome, assistente virtual, mensagem automática), hora no fuso da organização, documento citado pelo nome e envio que falhou dito como não enviado. A nota interna aparece na tela e NÃO aparece no arquivo. Somente leitura não vê o botão e a rota recusa (403); conversa de outra organização e conversa do colega (modo `own_and_unassigned`) dão 404 pela RLS; cada exportação deixa uma linha `conversation.exported` na auditoria, com contagem e sem texto · **PASS** (`tests/e2e/inbox-conversa-em-pdf.spec.ts`, executado 2026-10-13 em banco do baseline, lendo o texto de dentro do PDF baixado). **Não provado pela tela**: conversa acima do limite (500 mensagens ou 150 mil caracteres), coberta só em `app/api/v1/conversations/[id]/export/route.test.ts`; Safari |
| J5.19 | Atendente **marca várias conversas e fecha todas de uma vez** pelo Inbox | caixa em cada linha (marcar não abre a conversa), barra só com seleção: Fechar, Marcar como lida, Arquivar, Pausar IA, Transferir. Uma rota (`POST /api/v1/conversations/bulk`), cada conversa pelo handler individual, uma auditoria `conversation.closed` por conversa, teto de 100. Sem "Devolver ao automático" em lote · **PASS** (`tests/e2e/inbox-em-lote-e-iniciar-conversa.spec.ts`, executado 2026-10-15 em banco do baseline: duas marcadas fecham, a terceira fica aberta, duas linhas de auditoria). **Não provado pela tela**: transferir e arquivar em lote (cobertos em `app/api/v1/conversations/bulk/route.test.ts`); Safari |
| J5.20 | Atendente **inicia uma conversa pelo Inbox** com um telefone novo | botão "Iniciar conversa" no topo da lista; telefone vira E.164, conversa abre ASSUMIDA por quem iniciou e a primeira mensagem sai como UMA linha de saída pelo envio de sempre · **PASS** (mesma spec, 2026-10-15). **Não provado pela tela**: contato existente achado pela busca, conversa reaberta com outro dono (cobertos em `tests/unit/painel-iniciar-conversa-no-inbox.test.tsx`); entrega real pelo WAHA |
| J5.21 | Admin cria pela tela a chave só do Financeiro | em Chaves de integração escolhe `financeiro:contatos` por 365 dias; a chave passa da régua de escopo da rota do Financeiro, recebe 403 em `/api/v1/contacts` e 401 depois de revogada pela tela · `tests/e2e/rbac-roles.spec.ts`. O e2e não liga a integração, então a rota para na organização (`forbidden`); a régua completa está em `app/api/v1/integrations/financeiro/contacts/[id]/route.test.ts` e a prova de que a chave não abre MCP nem outra rota em `tests/unit/escopo-financeiro-contatos-nao-abre-outra-porta.test.ts` |
| J5.22 | Atendente **arrasta um arquivo para a caixa de mensagem** (porte do original #3713, 2026-11-03) | abre a MESMA prévia do "+", com a linha "Para: …" (ou "Nota interna · só o time vê"); em Nota interna o anexo fica na nota e nenhuma mensagem vai ao paciente; vários arquivos, arquivo ilegível ou de 0 byte e áudio na resposta são recusados com aviso; conversa encerrada recusa (sem realce, sem prévia, `dropEffect: "none"`); arquivo solto fora da caixa (fio, fundo da prévia aberta) não navega, medido como `prevented` + `dropEffect: "none"`; trocar de conversa descarta a prévia · `tests/unit/composer-arrastar-arquivo.test.tsx` (20 casos; sabotagens da guarda da janela, da troca de conversa, da paridade com a trava do "+" e do contador do realce ficaram vermelhas) + `tests/unit/composer-resposta-rapida-com-imagens.test.tsx` (a prévia de imagens também é descartada na troca) + `tests/e2e/etiquetas-e-composer-pela-tela.spec.ts`, 4º teste, com eventos sintéticos no Chromium: **spec escrita, ainda não rodada** (roda no `e2e` do CI). **Não provado pela tela**: o gesto real do sistema (Finder → Safari), o cursor "proibido" de verdade, Esc no meio do arraste, a navegação real num drop perdido, drop no iPad (Fotos/Arquivos → Safari) e foto HEIC original — ficam para a conferência do André |
| J5.23 | Recepção **envia ao Prontuário o PDF ou a foto que o paciente mandou** (2026-11-04) | botão "Enviar ao prontuário" embaixo da mídia, selo "No prontuário" com quem e quando, erro escrito no balão · ver **J42** |
| J5.24 | Atendente **inicia conversa com um número sem WhatsApp** (porte do DeskcommCRM #5298) | Inbox › Iniciar conversa com um celular que o canal responde não ter conta: aviso "Este número não tem WhatsApp.", o painel fica aberto e a conversa não nasce; numa conversa antiga o envio fica `failed`/`numero_sem_whatsapp` com o mesmo motivo embaixo da bolha e nada sai ao transporte; consulta que falha (503) não bloqueia: a conversa abre e a primeira mensagem sai · `tests/e2e/numero-sem-whatsapp.spec.ts`, bloco "#5298" (spec escrita em 2026-12-01, **ainda não executada localmente** (sem Supabase local do CRM de pé) — a primeira execução é a do job `e2e`, parte 4) + `lib/messaging/numero-sem-whatsapp-ao-abrir.test.ts` e `tests/unit/numero-sem-whatsapp-envio.test.ts`. Evidência: `.superpowers/evidence/numero-sem-whatsapp/aviso-antes-de-abrir.png` e `.superpowers/evidence/numero-sem-whatsapp/falha-visivel-no-envio.png` |

## J6 — Webhooks: receber, automatizar, provar `[P0]`

| # | Caso | Expectativa |
|---|------|-------------|
| J6.1 | Criar fonte de dados pela UI | URL pública + snippets exibidos |
| J6.2 | "Enviar lead de teste" | toast de sucesso + lead visível no Kanban + feed atualiza |
| J6.3 | POST externo real (curl de "Zapier") | lead entra; feed mostra recebimento; idempotência por external_id |
| J6.4 | HMAC: fonte com secret + assinatura errada | 401; feed marca inválido |
| J6.5 | Criar regra: lead com utm instagram → tag | regra nasce pausada; ativar pelo switch |
| J6.6 | Drain roda → regra executa | tag aplicada; aba Atividade mostra run Sucesso |
| J6.7 | Ação call_webhook → receiver local REAL | payload chega no receiver; envelope sem org_id/cpf |
| J6.8 | call_webhook com URL interna (SSRF) | bloqueado com erro claro |
| J6.9 | Run falho → botão Reenviar | novo run; sucesso após receiver voltar |
| J6.10 | Automação SEM cron configurado | hoje: morre em silêncio — **candidato a bug de produto** |
| J6.11 | **Automação com envio que FALHA** (WhatsApp fora do ar) | aba Atividade diz **Falhou**, com a frase que explica o que conferir — nunca "Sucesso". Achado do relato de 2026-08-24: dizia Sucesso com a mensagem em `failed` (`automacao-diz-a-verdade.spec.ts`) |
| J6.12 | Automação adiada pela janela de envio do número | aba Atividade mostra **Aguardando horário** com o instante da nova tentativa — antes não gravava linha nenhuma e a tela ficava vazia |
| J6.13 | Formulário preenchido entra | aba **Leads recebidos** mostra a linha com quem/contato/fonte/quando/origem; o painel traz TODOS os campos, IP, página e UTM (`historico-de-captacao.spec.ts`) |
| J6.14 | **Formulário com campos que o mapeamento não reconhece** | a captação aparece como **Não entrou**, com o motivo em português e os campos crus — antes o site recebia 400 e não sobrava rastro nenhum na tela |
| J6.15 | `viewer` tenta abrir o histórico | redirecionado; a RLS de `webhook_lead_captures` exige `manager` (o formulário é PII) |
| J6.16 | Ação **"Mensagem escrita pela IA"** no ENTÃO | pede agente publicado + número + o contexto do que fazer com os dados; o agente sabe que é abordagem pós-formulário |

## J8 — O cliente não morre por falta de resposta `[P1]`

Contexto do código: pacote `reter` do catálogo (IA 360 · wave 2). A demanda esfria, o
agente marca o retorno pela capacidade que o dono ligou na tela, o humano vê e pode
desmarcar, e o agente descobre que desmarcaram. Spec: `tests/e2e/retorno-anti-morte.spec.ts`
(seed pela capacidade REAL — `scripts/seed-e2e-retorno.ts`, nunca INSERT à mão).

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J8.1 | Negócio 5 dias sem movimento com retorno marcado pelo agente | Radar mostra **"Em voo"** e "Assistente retorna em 2d" — não "crítico" | PASS |
| J8.2 | Linha do tempo do negócio após o agendamento | entrada `Retorno agendado — <motivo>`, com o agente nomeado | PASS |
| J8.3 | Fila de acompanhamento mostra a promessa | linha "Promessa" com status **Agendada** e botão Cancelar | PASS |
| J8.4 | Humano desmarca pela fila | diálogo diz o que acontece; status vira **Cancelada** (não "Concluída") | PASS |
| J8.5 | O agente consulta os retornos depois do cancelamento | vê `situacao: cancelado` **com o motivo** — é o que o impede de reagendar | PASS |
| J8.6 | Repetir a jornada | seed reseta o retorno; o teste roda de novo sem intervenção | PASS |

Evidência: `.superpowers/evidence/w2-retorno-{no-radar,na-fila-agendada,dialogo-de-cancelamento,na-fila-cancelada}.png`.

**Sabotagem que confirma que o caso não passa por acaso:** devolvendo `podeCancelar` ao
estado anterior à wave (promessa não cancelável), J8.4 reprova com timeout no clique —
1 failed / 1 passed. Restaurado, 2 passed.
## J8 — Passar o atendimento para uma pessoa, e receber de volta `[P1]`

Contexto do código: o agente abre um chamado (`agent_cases`) quando esbarra num
bloqueio; a passagem em si (`performHumanHandoff` / `triggerHandoff`) liga **três**
travas — `contacts.force_human`, `conversations.bot_silenced_until` e
`assignee_kind='user'`. A volta é `POST /conversations/[id]/reactivate-bot`, hoje
atrás do botão "Devolver ao automático" no cabeçalho da conversa.

Spec: `tests/e2e/escalacao-ciclo.spec.ts`. Seed: `scripts/seed-e2e-escalacao.ts`
(chama as funções REAIS `openCase` e `performHumanHandoff` — um seed que ligasse
as travas com `UPDATE` próprio provaria o teste contra uma cópia da regra).
Evidência: `.superpowers/evidence/ia-360-w3/`.

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J8.1 | O chamado aberto pelo agente aparece em `/app/ai/cases` | linha na fila com o título e o bloqueio | PASS |
| J8.2 | A pessoa escolhe "Concluí" e escreve o que combinou | o chamado fecha (`resolved`) e o texto fica registrado | PASS |
| J8.3 | A conversa DIZ que o automático está pausado | aviso visível no cabeçalho — conversa com o robô calado não pode ter a cara de uma conversa normal | FAIL(BUG-04) → PASS |
| J8.4 | Existe caminho de volta pela tela | botão "Devolver ao automático" | FAIL(BUG-04) → PASS |
| J8.5 | Devolver solta as **três** travas | `force_human=false`, silêncio nulo, dono nulo, `assignee_kind='ai'` | FAIL(BUG-01) → PASS |
| J8.6 | A volta aparece na linha do tempo do negócio | atividade "Voltou para o atendimento automático" | FAIL(BUG-02) → PASS |
| J8.7 | A **ida** aparece na linha do tempo | atividade "Passou para humano" também pelo caminho do harness/casos | FAIL(BUG-05) → PASS |
| J8.8 | O agente retoma **sabendo** o que a pessoa fez | a abertura do turno (`ritualBlocks`) cita a decisão dela, sem apagar o acumulado anterior | PASS |
| J8.9 | Status da conversa escalada em português | o cabeçalho mostrava `pending` cru | FAIL → PASS |
| J8.10 | **O cliente é AVISADO antes de a IA sair de campo** | mensagem ao lead dizendo que uma pessoa vai assumir, ANTES do silêncio | FAIL(BUG-06) → PASS |
| J8.11 | O aviso respeita o motivo | quem pediu para PARAR recebe confirmação da parada, não oferta de atendente | FAIL(BUG-06) → PASS |
| J8.12 | O aviso respeita a equipe real | conta sem ninguém configurado não recebe promessa de contato | FAIL(BUG-06) → PASS |
| J8.13 | A passagem por SENTIMENTO abre item na Central | `triggerHandoff` não abria nenhum — cliente sem resposta E time sem sinal | FAIL(BUG-07) → PASS |
| J8.14 | A opção "Continuar a conversa assim que a equipe devolver ao automático" aparece no editor do agente, desligada, e sobrevive a salvar e recarregar | `trigger_config.resume_on_handback` lido de volta na tela | ⚠️ **ESCRITA E AINDA NÃO EXECUTADA neste fork** — `tests/e2e/retomar-ao-devolver.spec.ts`, portada do upstream #5105 (lá 3/3 verdes); quem decide é a primeira rodada do `e2e` |
| J8.15 | Com a opção ligada e a última fala da equipe, "Devolver ao automático" põe UM turno de retomada na fila do agente | `job_queue` `followup_turn` `mode='retomada'` com `source_event_id` = o `ai.handoff_resolved` da devolução | ⚠️ **ESCRITA E AINDA NÃO EXECUTADA neste fork** — `tests/e2e/retomar-ao-devolver.spec.ts`, portada do upstream #5105 (lá 3/3 verdes); quem decide é a primeira rodada do `e2e` |
| J8.16 | Com o cliente tendo escrito por último, a mesma devolução NÃO põe turno de retomada (o turno de resposta cuida) | nenhum `followup_turn` de retomada para a conversa; motivo `pulado:ultima_fala_nao_e_da_equipe` no evento | ⚠️ **ESCRITA E AINDA NÃO EXECUTADA neste fork** — `tests/e2e/retomar-ao-devolver.spec.ts`, portada do upstream #5105 (lá 3/3 verdes); quem decide é a primeira rodada do `e2e` |

Bugs desta jornada estão detalhados em `HANDOFF-ia-360.md` (BUG-01 a BUG-05) e em
`HANDOFF-handoff-avisa-o-lead.md` (BUG-06, BUG-07).

### BUG-06 — a passagem para humano era MUDA (2026-08-26)

Achado pelo dono do produto, em duas conversas reais na mesma hora, e a medição
no banco de produção mostrou que **são dois motores, não um**:

```
status  | bot_silenced_until | last_handoff_reason | force_human
open    | infinity           | requested_human     | t     <- performHumanHandoff (motor, pg)
pending | infinity           | low_sentiment       | f     <- triggerHandoff (CRM, supabase-js)
```

O pior caso não foi o pedido explícito: foi o do sentimento. Às 14:50:32 o agente
PERGUNTOU o e-mail do cliente; às 14:51:01 o worker de sentimento disparou o
handoff; às 14:51:27 o e-mail chegou e o turno foi pulado. Ele respondeu uma
pergunta da própria IA para o vazio.

**A ordem é obrigatória:** `performHumanHandoff` grava `force_human`, e o gate 1
da cadeia de envio o relê a cada tentativa — avisar depois é avisar ninguém.
Provado por sabotagem em `evidence/handoff-avisa-antes/sabotagem-ordem-invertida.txt`.

Guardas: `tests/invariants/handoff-avisa-o-lead.test.ts` (turno real contra
Postgres do baseline), `tests/unit/handoff-avisa-o-lead.test.ts` (varredura AST
dos dois motores) e `tests/unit/aviso-ao-lead.test.ts` (o texto).

---

## J11 — Saber quem está no comando da conversa `[P0]`

**Por que P0:** é a leitura que o atendente faz ANTES de qualquer ação, em toda
conversa que abre. J5.5 cobre transferir e J8 cobre a passagem IA↔humano; nenhuma
das duas cobria *ler o estado* — e foi exatamente aí que o dono do produto
relatou as quatro confusões.

**A causa não era de tela.** Medido no HEAD 927dfa51: `lib/agent-engine/` nunca
lê `assignee_kind` nem `assigned_to_user_id` (`grep -rn` → rc=1) e
`fn_conversation_assign` nunca tocava `bot_silenced_until`. Um atendente clicava
"Assumir" e o atendimento automático continuava respondendo o MESMO cliente — ele
só calava por 5 minutos deslizantes quando a pessoa ENVIAVA (`extendBotSilence`).
Nenhum selo de "você está no comando" podia ser verdade enquanto isso valesse.

Spec: `tests/e2e/inbox-quem-manda.spec.ts` (seed próprio, conversa nova a cada
execução). Evidência: `.superpowers/evidence/inbox-quem-manda/`.
Regra na tela: `lib/inbox/comando-da-conversa.ts` (+ 17 casos unitários).
Regra no banco: `tests/invariants/comando-cala-o-automatico.test.ts` (6 casos).

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J11.1 | Conversa normal diz quem manda | selo de comando mostra o automático — não a mesma cara de uma conversa largada na fila | PASS |
| J11.2 | Assumir muda o selo para a PESSOA, com nome | `OwnerBadge` com as iniciais e o nome do atendente | PASS |
| J11.3 | Assumir **para** o automático de verdade | `bot_silenced_until='infinity'` no banco — a tela mudar de cor não prova que o motor parou | PASS |
| J11.4 | O selo diz o PORQUÊ, não só que está pausado | "alguém assumiu" / "pausado para este cliente" / "volta em instantes" pedem ações diferentes e tinham a mesma frase | PASS |
| J11.5 | Existe caminho para DESLIGAR pela tela | botão "Pausar o automático" — antes só existia o de ligar | PASS |
| J11.6 | A volta existe e limpa o silêncio | "Devolver ao automático" → `bot_silenced_until` nulo | PASS |
| J11.7 | A troca de comando aparece na linha do tempo | "Assumiu a conversa" com o NOME de quem agiu, não "Você/time" | PASS |
| J11.8 | O rodízio NÃO cala o automático | `reason='routing'` não mexe no silêncio — senão uma org em round_robin perde a IA inteira | PASS (invariante) |
| J11.9 | Fechar devolve o comando | o silêncio é limpo ao fechar, senão vaza para o próximo episódio (a ingestão reusa a MESMA linha de conversa) | PASS (invariante) |

| J11.10 | A conversa que o automático ESCALOU aparece na Fila | `status='pending'` sem dono entra na aba e é contada pelo badge. Desde 04/12/2026 a aba Fila saiu: a escalada aparece em **Todas** (aba de abertura), sem responsável, e o link antigo `?filter=unassigned` cai ali (`tests/e2e/inbox-quem-manda.spec.ts`) | FAIL → PASS |
| J11.11 | O número da fila é o MESMO para o cliente e para a equipe | `getQueuePosition` (o "você é o 5º" que o cliente ouve) e `getQueuePositions` (o "3º" da tela) contam os mesmos estados | FAIL → PASS |
| J11.12 | O balão da IA diz QUAL agente respondeu | "IA · <agente>" com o nome gravado no envio; linha antiga diz só "IA"; resposta pronta continua "Resposta pronta", sem nome — `tests/e2e/inbox-rotulo-de-origem.spec.ts` | spec escrita, ainda não rodada |
| J11.13 | [P0] A faixa de abas é Todas, Minhas, Mais — sem Fila; a tela abre em Todas; o link antigo da Fila abre em Todas (pedido do dono, 04/12/2026) | `tests/unit/inbox-filters-scope.test.tsx`, `tests/unit/inbox-aba-minhas-sem-fechadas.test.ts` (`parseFilterParam`); pela tela `tests/e2e/inbox-abas-espelham-o-comando.spec.ts` (3º caso) e `inbox-scope.spec.ts`. Prova visual em página de prova com os componentes reais e dados fictícios (1440 e 390 px), evidência em `.superpowers/evidence/inbox-abas/` | PASS (unidade + página de prova); specs e2e escritas, ainda não rodadas |
| J11.14 | A conversa entregue pelo rodízio (ou handoff, transferência, assumir, soltar, revogação) chega com as não lidas — entregar não é ler (migration 0453) | `tests/invariants/entregar-a-conversa-nao-zera-nao-lidas.test.ts` (vermelho no baseline anterior, verde no novo); pela tela `tests/e2e/queue-assign.spec.ts` (badge "3 não lidas" em Minhas depois do rodízio) | PASS (invariante); spec e2e escrita, ainda não rodada |

**O achado que esta jornada abriu, e como ele cresceu.** A primeira rodada
registrou aqui "a conversa escalada não aparece em aba nenhuma" como pendência de
PR próprio. Ao medir, o defeito era maior e mais barato: a definição de "está na
fila" estava copiada em SEIS sítios que **não concordavam entre si** — o trigger
de roteamento do banco e a função que responde ao cliente contavam `open+pending`;
a aba, o badge, o painel do gerente e a posição mostrada na tela contavam só
`open`. Daí as duas consequências: a conversa que mais precisa de uma pessoa era a
única invisível, e o número de fila prometido ao cliente pelo WhatsApp não batia
com o que a equipe via.

Conserto: `CONVERSATION_QUEUE_STATUSES` (uma definição, quatro consumidores) +
separação entre o vocabulário de LEITURA (7 valores, o do banco) e o de ESCRITA
(5 — quem grava `pending` é o motor, e um cliente REST não pode fingir uma
escalação). Guardado por `tests/unit/fila-tem-uma-definicao-so.test.ts`, que varre
o fonte dos quatro sítios e compara o CONJUNTO do trigger com o da constante.

---

## J9 — Ver o que o follow-up já fez, e intervir sem matá-lo `[P1]`

Contexto do código: o dossiê do enrollment (`/app/ai/followups/enrollments/[id]`,
wave FV-W1-FILA). `followup_enrollment_events` gravava cada passo do motor desde a
0054 e **nenhuma tela lia a tabela**; a única intervenção possível era cancelar.
Spec: `tests/e2e/followup-dossie.spec.ts` — os eventos da timeline são REAIS (o
setup publica um fluxo, cria o enrollment pela API e chama o cron
`followup-flow-worker`, o mesmo caminho de produção; nada de `INSERT` à mão).

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J9.1 | Clicar no contato na aba Fila | abre o dossiê daquele follow-up (rota própria, sobrevive ao F5) | PASS |
| J9.2 | Ler a história depois de dois ticks do motor | "Seguiu em frente" e "Começou a esperar"; **nenhum** `node_advanced` nem `wait-1` na tela | PASS |
| J9.3 | Onde está agora | "Deixa esfriar (Espera — espera 4 horas)" + quando volta a andar | PASS |
| J9.4 | Pausar | status vira "Pausado por uma pessoa"; próximo passo vira "Parado até alguém retomar" | PASS |
| J9.5 | Pausado não oferece adiar/pular | botão que só sabe recusar não aparece | PASS |
| J9.6 | Retomar | volta a andar pelo tempo que FALTAVA (não dispara na hora) | PASS |
| J9.7 | Adiar para uma data escolhida | o próximo disparo passa a ser a data do diálogo | PASS |
| J9.8 | Pular o passo | o follow-up anda para o passo seguinte; com mais de um caminho, a tela PERGUNTA por onde | PASS |
| J9.9 | A intervenção aparece na timeline do NEGÓCIO | as **quatro** linhas no card, com autor humano nomeado ("E2E Manager") e sem colapsar apesar de terem acontecido no mesmo minuto | PASS |
| J9.10 | Viewer | lê o dossiê inteiro, sem coluna de ações; as 4 rotas devolvem 403 `forbidden_role` | PASS |
| J9.11 | O tempo que a IA escolheu, com plano REAL | "esperar 12 horas" + "bateu no seu limite" + **"a IA pediu 3 dias"** + o motivo e a faixa configurada | PASS |
| J9.12 | A história do planejamento em português | "O agente decidiu quanto esperar em cada passo" e "Pediu ao agente para planejar os tempos de espera" — sem `timing_plan_decidido` na tela | FAIL → PASS |

Evidência (uma por passo, na ordem da jornada):
`evidence/followup-dossie/01-dossie-timeline.png` ·
`evidence/followup-dossie/02-pausado.png` ·
`evidence/followup-dossie/03-adiado.png` ·
`evidence/followup-dossie/04-pulado.png` ·
`evidence/followup-dossie/05-timeline-do-negocio.png` ·
`evidence/followup-dossie/06-viewer-so-leitura.png` ·
`evidence/followup-dossie/07-plano-de-tempo.png`.

**J9.11/J9.12 usam plano REAL, não `INSERT` à mão:** o modelo "responde" pelo
seam `completeTurnForEnrollment` — a mesma função que o worker chama depois da
chamada de LLM —, então o clamp, a gravação e o `proposto_ms` são os de
produção. Um jsonb escrito na mão provaria que a tela desenha o que eu inventei.

**O J9.12 nasceu FAIL e é por isso que ele existe:** abrindo o dossiê, a
história mostrava `código: timing_plan_decidido` e anunciava o turno de
planejamento como "escrever a mensagem". Nenhum unitário pegaria — os dois
eventos são do motor novo, e a tela foi o único instrumento que os viu.

**O que o J9.9 mediu e quase passou batido:** as quatro intervenções acontecem
no mesmo minuto e pelo mesmo ator, e a timeline do negócio COLAPSA blocos assim
(`agrupaTimeline`, janela de 60s). Escondidas atrás de um "+", o próximo
atendente abriria o card e não veria que uma pessoa segurou o fluxo — que é a
única razão de a linha existir. Os quatro tipos entraram em `NUNCA_COLAPSA`
pelo critério que já estava escrito lá: decisão humana não colapsa.

---

## J9d — O primeiro follow-up de silêncio lê a conversa antes de sair `[P1]` (2026-12-08)

Contexto do código: `lib/agent-engine/agent/followup-porteiro.ts` (o porteiro) e
`porteiroDoPrimeiroEnvio` em `lib/agent-engine/agent/followup-turn.ts`. Achado
medido numa clínica em 07/12/2026: o antirresfriamento mandou a primeira mensagem
a quem a equipe tinha acabado de agendar pelo celular e a quem pagava a taxa. A
revisão de 08/12/2026 separou o fechado da promessa: recusar encerra a inscrição,
e promessa é o lead que o follow-up existe para retomar.

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J9d.1 | A equipe confirmou data e hora, ou o contato aceitou um horário | nada sai; a inscrição encerra com "O agente leu a conversa e não enviou: …" na fila e no histórico | PASS (unit, modelo simulado) |
| J9d.2 | O contato já pagou ou mandou o comprovante | nada sai; encerra com o motivo | PASS (unit, modelo simulado) |
| J9d.3 | Promessa no prazo: o contato ficou de pagar ou de dar retorno, pediu outro dia; a equipe ficou de ligar | nada sai agora; o envio é adiado e o agente lê de novo na hora combinada (sem data, 24 h depois da promessa); cada espera de 1 h a 7 dias, no máximo 5 esperas e nunca além de 30 dias desde a inscrição (depois sai, e o histórico diz que a promessa esperou o limite); mensagens do contato durante a espera não encerram a inscrição nem abrem aviso (com "Cancelar se o lead responder" desligado, o padrão) | PASS (unit, modelo simulado) |
| J9d.3a | Enquanto o passo espera (porteiro ou janela), o agente agenda um retorno; a lista e o cancelamento de retornos (MCP) | o agente agenda; a lista mostra só o retorno; cancelar o passo como retorno é "não encontrado", e ele segue esperando | PASS (`tests/invariants/retorno-anti-morte.test.ts`, Postgres; `tests/unit/retorno-crm-passo-de-fluxo-nao-e-retorno.test.ts`) |
| J9d.3b | Passo escrito pela IA com a janela de envio do número fechada | fecha como adiado, com a hora da abertura no histórico, e volta nela; a inscrição não morre na espera | PASS (`tests/invariants/followup-ia-janela-do-canal.test.ts`, Postgres, handler real) |
| J9d.3c | Passo escrito pela IA com o número no limite de mensagens do dia (aquecimento ou teto diário) | fecha como adiado (`warmup_cap`/`daily_cap`), "Segurou o envio: o número atingiu o limite de mensagens de hoje" no histórico, e volta na abertura do dia seguinte; nada sai e a inscrição não morre | PASS (`tests/invariants/followup-ia-teto-do-numero.test.ts`, Postgres, ponte real) |
| J9d.3d | Fluxo de silêncio: o passo adiado volta e o agente tem um retorno marcado com o contato (vivo, ou disparado há menos que a folga) | não sai; adia até o retorno mais a folga (o limiar do fluxo, no mínimo 4 h), "Segurou o fluxo por causa de um retorno agendado" no histórico; sem retorno, ou depois da folga, sai | PASS (`tests/invariants/followup-passo-segurado-pelo-retorno.test.ts`, Postgres, inclusive o caminho de produção) |
| J9d.3e | A inscrição termina com o passo esperando (a equipe cancela, conclui, o sistema encerra, outro gatilho a cancela porque a reserva foi excluída, ou o fluxo é excluído e a inscrição é apagada) | a volta agendada do passo é desligada, com o motivo; o retorno do agente e a volta de outra inscrição ficam; pausar não desliga | PASS (`tests/invariants/followup-volta-morre-com-a-inscricao.test.ts`, Postgres, sessão do gestor, apagada pela sessão e em cascata pelo ponteiro; gatilhos da migration 0459) |
| J9d.3f | "Retomar" no card de um negócio parado, com o passo esperando, ou com a conferência dos envios falhando | com o passo (e com retorno + passo) a decisão é gravada e a retomada não sai por cima; a conferência falhou: erro na tela, a sugestão continua aberta e nada é agendado | PASS (`tests/api/reativacao-le-antes-de-decidir.test.ts`, rota real com banco em memória); a tela não foi dirigida |
| J9d.4 | Promessa vencida, ou o contato só parou de responder | sai como antes | PASS (unit, modelo simulado) |
| J9d.5 | A leitura falha (provedor fora do ar ou sem crédito, orçamento esgotado, resposta ilegível) | tenta de novo enquanto há tentativa; sem crédito, orçamento ou na última tentativa, sai como antes e o histórico diz "sem ler a conversa antes" | PASS (unit) |
| J9d.6 | Pela tela: o motivo na coluna "Nó atual / Motivo" e a espera no histórico | aparecem | NÃO RODADO (sem Playwright; rota e histórico por unit) |
| J9d.7 | Com "Público deste fluxo", a conversa mostra que o contato não é desse público | nada sai (vale mais que uma promessa, e mesmo sem `enviar` na resposta do modelo); o contato recebe a etiqueta configurada, com `contact.tag_added`; a inscrição encerra com o motivo | PASS (unit, modelo simulado; etiqueta contra o baseline) |
| J9d.8 | Nenhum outro fluxo de silêncio ativo, escolhido num agente publicado com follow-up habilitado, tem a etiqueta nos segmentos | o motivo diz que a etiqueta não leva o contato a lugar nenhum | PASS (unit; a régua da consulta contra o baseline) |
| J9d.9 | Outro fluxo tem a etiqueta nos segmentos | ele pega o contato quando o silêncio está entre o tempo dele e 24 h a mais, só se o contato calou depois de ele entrar no ar e se um agente publicado com follow-up habilitado o escolheu; a dica do campo diz isso | PASS (dica e regra por leitura do código; a passagem de ponta a ponta não rodada) |
| J9d.10 | Segmento do gatilho de silêncio escrito com maiúscula ("VIP") | casa com a etiqueta "vip", também nos fluxos já salvos | PASS (unit da leitura do ponteiro) |

**Limite declarado:** o julgamento de um modelo de verdade (fechado × promessa ×
silêncio) não foi medido: os testes simulam a resposta do modelo. Os nós antes do
primeiro envio (mover etapa, etiqueta) rodam também para quem o porteiro recusa, e
uma inscrição criada por regra de automação ou pela API num fluxo de silêncio
também passa pela leitura. A passagem pela etiqueta não inscreve direto no outro
fluxo: depende da janela dele (J9d.9).

---

## J9c — A sequência por silêncio não recomeça sozinha `[P1]` (2026-10-06)

Contexto do código: `lib/followup/silence-sweep.ts` (varredura a cada minuto) e a
migration 0324 (`followup_flow_pointers.active_since`). Spec:
`docs/superpowers/specs/2026-10-06-followup-nao-recomeca-design.md`. Achado ao
desenhar o funil do Dr. Otávio: depois que a sequência terminava sem resposta, o
contato calado era inscrito de novo no minuto seguinte, para sempre.

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J9c.1 | Sequência termina (End), contato segue calado | nenhuma reinscrição nas varreduras seguintes | PASS (invariante, laço real) |
| J9c.2 | Inscrição `completed`/`dead`/`cancelled` no mesmo silêncio | não reinscreve | PASS (invariante) |
| J9c.3 | Contato responde e cala de novo | sequência nova do primeiro toque (exceto J9c.9) | PASS (invariante) |
| J9c.4 | Ativar o fluxo com conversas caladas há meses | ninguém que calou antes da ativação entra | PASS (invariante + unit) |
| J9c.5 | Desativar e publicar de novo | vigência zera; republicar versão num fluxo ativo não zera | PASS (invariante) |
| J9c.6 | Contato anonimizado calado | não entra | PASS (unit da consulta de produção) |
| J9c.7 | Mais de 1000 conversas abertas | todas consideradas (keyset até a página vazia) | PASS (unit) |
| J9c.8 | Pela tela, ponta a ponta | `followup-journey` e `j20-elegibilidade-followup` recuam a vigência que semeiam | NÃO RODADO localmente — prova no `e2e` do CI |
| J9c.9 | Contato só responde com emoji (sem letra nem dígito) a mensagem automática — regra de automação, lembrete da Agenda, campanha ou texto fixo de fluxo (pós-consulta) — em até 48 h, sem nada com conteúdo nas 48 h antes dela | não entra no fluxo de silêncio; com conteúdo no período, entra | PASS (unit) |
| J9c.10 | Fluxo de silêncio com «Só quando a última mensagem foi de alguém da equipe»; a nossa última mensagem depois da última do contato foi da IA, de outro fluxo, de lembrete, campanha ou regra, resposta automática do WhatsApp Business ou eco do nosso envio | não entra; entra só quando foi de uma pessoa, pelo Inbox ou pelo celular; leitura que falha = ninguém do fluxo entra naquele minuto (falha fechada). O teto do silêncio mede da fala da equipe: escreveu no sábado 18h, a equipe respondeu na segunda 9h, entra na quarta depois das 9h (limiar 48 h); fala da equipe mais de 7 dias depois da entrada é mensagem nova e não conta; o limiar também mede da fala da equipe (respondida há 10 minutos não entra). Com «Pausar» ou «Cancelar quando a equipe assume», o botão do gatilho vira «Salvar e passar a «Seguir mesmo com a equipe atendendo»» e grava gatilho e regra num PATCH só; a API recusa (422) a combinação vinda por outro caminho, e a barra avisa ao lado do seletor | PASS por partes, nenhuma pela tela de verdade: a régua, o teto, o limiar e a falha fechada em unit (varredura com dublê, `lib/followup/silencio-depois-da-equipe.test.ts`); o 422 no estado final em teste de rota com Supabase de mentira (`tests/api/followup-flows.test.ts`); o botão que leva a regra, o PATCH com os dois campos, nada perdido e a regra nova no cache que a barra lê em jsdom (`TriggerConfigControl-depois-da-equipe.test.tsx`); o aviso da barra em jsdom (`PublishBar.test.tsx`); o 422 como aviso laranja só no mapa de toasts (`ApiErrorToast.test.tsx`). Nenhum teste de tela recebe o 422. Playwright NÃO RODADO; Postgres real NÃO RODADO |

**Limite declarado:** "qualquer resposta encerra a sequência" só vale com
"cancelar ao responder" ligado no gatilho (vem desligado).

**Limite declarado (J9c.9, sem tela):** o contato excluído não ganha inscrição,
e o motivo só aparece como `skipped_resposta_a_automacao` no metadata de
`followup.silence_sweep_run` quando o tick já audita por outro efeito. Não há
inscrição manual pela tela; a conversa segue no Inbox para a recepção.

**Limite declarado (J9c.10):** com «Pausar» ou «Cancelar quando a equipe assume»,
a mesma fala da equipe que inscreve o contato barra o primeiro envio. O botão do
gatilho leva a regra junto («Salvar e passar a…»), o servidor recusa a combinação
vinda por outro caminho (422, mude o patch o gatilho ou a regra) e a barra avisa ao
lado do seletor. Ainda sobram dois caminhos para a combinação gravada: a linha
editada por fora da tela (banco, versão antiga) e dois PATCH simultâneos, cada um
conferindo o estado lido antes de o outro gravar; nos dois, o aviso da barra é o
que sobra. Quem a equipe respondeu e o filtro recusa volta a ser lido a cada minuto
enquanto estiver na janela (até 7 dias além do teto); a falha de leitura só vai ao log.

---

## J9b — Limitar o horário em que os follow-ups mandam mensagem `[P1]`

Contexto do código: `settings.followups.bloqueios.janela` é respeitada pelo executor
desde a 0265 (`lib/followup/bloqueios-obrigatorios.ts` — fora do horário, adia para a
próxima abertura) e **não tinha tela**: sem ela, lead que parava de responder às 20h
recebia a primeira cobrança às 23h. O quadro "Horário de envio" mora na página de
Follow-ups e grava por `PATCH /api/v1/settings/followups/horario`.
Spec: `tests/e2e/followup-horario-de-envio.spec.ts`.

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J9b.1 | Entrar em Follow-ups pelo menu | quadro diz "Sem limite", chave desligada | PASS |
| J9b.2 | Ligar | já vem 08:00–21:00, os sete dias marcados | PASS |
| J9b.3 | Fim antes do início | aviso "O fim precisa ser depois do início." e Salvar desabilitado | PASS |
| J9b.4 | Salvar e recarregar | 08:00–20:30 sem domingo, voltando do banco; sem botão Salvar (nada sujo) | PASS |
| J9b.5 | Agent | vê o quadro travado; a rota devolve 403 | PASS |

Evidência: `evidence/horario-de-envio/01-antes-de-salvar.png`, `evidence/horario-de-envio/02-depois-do-reload.png`.

## J10 — Marca própria: o revendedor põe a cara dele no sistema `[P0]`

Contexto do código: o épico de marca própria (PR #248 e a continuação). São
**duas camadas** que nunca se misturam — a da INSTALAÇÃO, que o dono do servidor
define e vale para todo mundo, inclusive nas telas de acesso de quem ainda não
entrou; e a da ORGANIZAÇÃO, que o admin do tenant define e vale só dentro dela.
Specs: `tests/e2e/marca-logo.spec.ts`; invariantes de banco em
`tests/invariants/marca-{logo,da-instalacao,da-organizacao}.test.ts`.

`[P0]` porque é primeira impressão em dois sentidos: é o que o revendedor mostra
ao cliente dele, e a tela de acesso é a primeira coisa que qualquer usuário vê.

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J10.1 | O dono do servidor sobe o logo da instalação | aparece na barra lateral dele, e a prévia mostra sobre fundo claro E escuro | **NÃO EXECUTADO** |
| J10.2 | Quem NÃO entrou vê o logo do dono na tela de acesso | as 6 telas públicas mostram a marca da instalação, sem sessão | **NÃO EXECUTADO** |
| J10.3 | O logo da EMPRESA troca a barra dela e não vaza | a camada da organização não alcança a tela de acesso, que é da instalação | **NÃO EXECUTADO** |
| J10.4 | SVG renomeado com extensão de imagem comum | recusado **pelos bytes**, não pela extensão, com a razão dita em português — SVG executa código quando aberto direto pelo endereço | **NÃO EXECUTADO** |
| J10.5 | Remover o logo da empresa | devolve o da camada de baixo (a instalação), não "nenhum" | **NÃO EXECUTADO** |
| J10.6 | O instalador pergunta a cor da marca | `APP_ACCENT_HEX` no `install.sh`, com validação — o revendedor não recebe o verde do produto | PASS (`tests/shell/`) |
| J10.7 | Nome com apóstrofo (`Sant'Ana Odontologia`) | o `.env` sobrevive: 18/18 nos três consumidores de compose | PASS |
| J10.8 | Cor escura de marca não quebra o contraste | o anel de foco respeita o piso de 3:1 em ambos os temas | PASS (unit) |

**Bug de produto achado ao executar (2026-08-14), e é o que justifica esta jornada
existir.** O caso J10.1 reprovou no CI, e não por defeito do teste: quem sobe o
logo lia `"Logo atualizado."` e **a tela não mudava**, por até 30 segundos.

A causa não era a que qualquer um chutaria. `lib/branding/instalacao.ts` é
instanciado **duas vezes dentro do mesmo processo** — o Turbopack emite um runtime
de servidor para as 206 rotas de API e outro para as 98 páginas, cada um com o
próprio cache de módulos. A rota de upload invalidava um memo que **nenhuma tela
lê**; a troca só aparecia quando o TTL expirasse sozinho.

O que fecha o diagnóstico é o controle: a server action que troca nome e cor
chama a MESMA função e sempre funcionou, porque é compilada no runtime das
páginas. Mesma função, mesmo processo, resultados opostos — a variável era o
runtime.

Isto é exatamente o que a doutrina de QA Visual existe para pegar: nenhum teste
unitário veria, porque a lógica está certa; o defeito mora em como o bundler
divide o servidor. Só aparece exercitando o produto pela tela.

> ⚠️ **Os cinco `NÃO EXECUTADO` são honestos, não pendências esquecidas.** A spec
> existe, tem 6 casos e está na `SPECS_PARTE_2` do CI — mas nunca rodou: o Docker
> da máquina de desenvolvimento está com o disco da VM corrompido, e o `e2e` do
> CI é a primeira execução dela na vida. Um revisor cético mediu a spec na fonte
> do Playwright e achou 3 defeitos que a reprovariam (testes sem login, e a
> restauração feita como `test` num `describe` serial — que é justamente o que
> não roda quando um caso falha). Corrigidos antes da primeira execução; o
> resultado real entra aqui quando o CI disser.

## J12 — A tela diz o que ESTA instalação consegue fazer `[P0]`

**Por que P0:** é primeira impressão pura. **Nenhuma instalação nasce com o par
VAPID** — o `.env.hostgator.example` grava as duas linhas vazias e gerar o par é
um passo opcional que ninguém é obrigado a dar. Ou seja, o estado testado aqui é
o estado em que 100% das instalações começam, e a tela de Notificações tem porta
na navegação (`lib/navigation/registry.ts:470`), então qualquer pessoa chega nela
no primeiro dia.

**O defeito era de tela, e o backend estava certo o tempo todo.**
`GET /api/v1/notifications/push` já devolvia `enabled:false` sem as chaves, e o
`PUT` já recusava com 503 «Web Push não configurado nesta instalação». Quem nunca
perguntou foi `app/app/settings/notifications/page.tsx`, que afirmava «In-app
(toast) e Push (Chrome) já funcionam para as cinco categorias» de forma
incondicional. A sequência que a pessoa vivia:

1. a tela promete Push;
2. ela liga o interruptor e o navegador pede permissão — incômodo real, cobrado dela;
3. ela concede, e `syncPushSubscription()` faz `return` em silêncio
   (`if (!cfg?.data?.enabled || !publicKey) return`);
4. o interruptor fica ligado prometendo o que a instalação não entrega, e **nada
   no produto** conta que faltam duas variáveis no `.env`, nem como consegui-las.

Informação que existe no servidor e não chega a quem decide é o mesmo que
informação ausente.

**O conserto exagerado, recusado de propósito:** desabilitar o interruptor sem
VAPID. Sem as chaves o aviso na bandeja **ainda funciona com a aba aberta** —
é `new Notification()` em `lib/notifications/emit.ts`, que não depende de
inscrição nenhuma. Desabilitar trocaria prometer demais por entregar de menos, e
o segundo não deixa rastro. **J12.5** existe para impedir esse conserto (era
J12.3, no `e2e`, até a medição mostrar que ali ela não era observável — ver
abaixo).

Spec: `tests/e2e/notificacoes-diz-o-que-falta.spec.ts` (estado SEM as chaves —
o do `.env.e2e` e o do primeiro deploy).
Evidência: `.superpowers/evidence/notificacoes-sem-chaves/`.
Os DOIS estados: `tests/unit/notificacoes-tela-diz-o-que-falta.test.tsx` — o
servidor lê `vapidPronto()` uma vez por processo, então provar o estado COM as
chaves pela tela exigiria um segundo `next start` só para trocar duas variáveis,
num job que já leva meia hora.

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J12.1 | Sem VAPID, a tela não fica muda | aviso `push-status-faltando-chaves` visível, e o de «pronto» ausente | PASS |
| J12.2 | Ela diz o que FAZER, não só o que falta | o comando `npx web-push generate-vapid-keys` e as duas chaves, nominalmente | PASS |
| J12.3 | O controle de Push não some, e a tela diz por que está travado | interruptor visível + «o navegador bloqueou as notificações» | PASS |
| J12.5 | VAPID ausente NÃO desabilita o Push | com `granted` e sem chaves, nasce habilitado | PASS (unit) |
| J12.4 | Com VAPID, anuncia a aba fechada | e para de mandar gerar o par que já existe | PASS (unit) |

**Por que J12.5 não é `e2e`, medido e não suposto.** Ela nasceu como asserção
`toBeEnabled()` na spec, e não podia viver lá. Medido no Chromium do Playwright,
contra um servidor HTTP local:

    baseline headless                              -> denied
    grantPermissions(["notifications"]) sem origin -> denied
    grant com origin explícito                     -> denied
    headless:false + grant                         -> granted

`Notification.permission` é **`denied` em headless, sempre**, e o CI roda
headless. Como `_client.tsx` desabilita por `denied || unsupported`, o controle
está travado ali por um motivo que nada tem a ver com VAPID — e nenhuma
permissão concedida muda isso. A asserção passou uma vez só porque ganhava a
corrida contra a hidratação; fechada a janela (`useSyncExternalStore` no hook),
ela passaria a falhar sempre, e com razão.

**NÃO COBERTO, declarado:** a notificação chegando na bandeja do sistema com a
aba fechada. Depende do serviço de push do navegador (FCM), de rede externa e de
um par VAPID real — não é reproduzível num runner, e fingir com mock seria pior
que a ausência declarada. O que está provado é o contrato entre a TELA e o
SERVIDOR. Continua aberto na issue #366.

## J13 — A Agenda como o dono do produto a usou na VPS `[P0]`

**Por que P0:** é a primeira impressão de um módulo que acabou de sair (v1.7.0).
O dono instalou na VPS dele, usou como um cliente usaria, e achou **seis defeitos
em quinze minutos**. Um sétimo aparecia no log de produção a cada cinco minutos e
ninguém tinha visto; um oitavo saiu de varredura. Todo módulo novo tem uma janela
em que ninguém o usou de verdade — esta jornada existe porque ela custou oito.

**O que a suíte não conseguia enxergar, e por quê.** Toda spec até aqui roda com
usuário de UMA organização. O defeito de escopo (D4) é invisível nesse cenário
por construção: sem duas organizações, a RLS e o filtro explícito devolvem
exatamente o mesmo conjunto. `scripts/seed-e2e-duas-organizacoes.ts` monta o
cenário que faltava — o MESMO usuário em duas orgs, com um tipo exclusivo em cada
uma, para a asserção poder ser sobre o CONJUNTO DE NOMES e não sobre a contagem.

| # | Caso | Resultado |
|---|---|---|
| J13.1 | Membro de duas organizações abre a Agenda e vê só os tipos da org ativa; trocar de organização troca a lista | **PASS** — `agenda-escopo-da-organizacao.spec.ts`, contra o app real. Evidência: `evidence/calendario/d4-agenda-escopo-org-b.png` |
| J13.2 | O aviso "você ainda não publicou seus horários" LEVA até onde se publica, e a aba de Atendimento se anuncia como o lugar dos horários | **PASS** — `agenda-caminho-ate-os-horarios.spec.ts`. Evidência: `evidence/calendario/d1-aba-atendimento.png` |
| J13.3 | O gerente publica a jornada de um **Prestador de serviço** (papel `provider`) em Equipe › Atendimento, com unidade — e o prestador fica "Só agenda", sem chave de plantão nem entrada no roteamento | **PASS** — `prestador-publica-jornada.spec.ts` (sabotada: sem o conserto, falha em "o prestador não aparece"). Evidência: `evidence/equipe/prestador-editor-jornada.png`, `evidence/equipe/prestador-jornada-publicada.png` |
| J13.3 | Endereço de aba desconhecido cai na aba padrão, não numa tela sem conteúdo | **PASS** — mesma spec |
| J13.3b | O editor de horário ("Editar horário de X") cabe no diálogo em 1280px: a janela fica numa linha só, e Fim, lixeira e Salvar inteiros dentro dele | **PASS** — mesma spec, por `getBoundingClientRect`. Antes: o seletor de Unidade fazia 6 controles num grid de 5, a lixeira descia e o Fim e o Salvar ficavam cortados. Evidência: `evidence/equipe/editor-de-jornada-cabe-1280.png` |
| J13.4 | O tipo de agendamento NASCE com responsável; quem escolhe "Definir depois" é avisado e o aviso ABRE o seletor | **PASS** — `agenda-tipos-de-agendamento.spec.ts`. Evidência: `evidence/calendario/d6-tipo-com-responsavel.png` |
| J13.5 | O dia apagado diz POR QUÊ, e o rótulo genérico antigo não volta | **PASS** — `agenda-kit-visual.spec.ts` |
| J13.6 | O teto de capacidades recusa a passagem explicando quantas vagas faltam | **PASS** — `capacidades-do-agente.spec.ts`, com o teto em 25 |
| J13.7 | A ida ao Google seleciona os pendentes (o filtro antigo devolvia HTTP 400) | **PASS** — medido contra o PostgREST real do ambiente e2e: filtro antigo `400 / 22007`, filtro novo `200` com as linhas pendentes |
| J13.8 | Sincronizar tira a linha da fila, e editar recoloca (o laço dos dois relógios) | **PASS** — medido no Postgres real: `true` → `false` com delta `00:00:00` → `true` |
| J13.9 | A credencial do Google não é servida pelo PostgREST | **PASS** — `anon` recebe `42501 permission denied`; `service_role` recebe 200 (controle positivo) |
| J13.10 | Cadastrar a credencial do Google pela tela do admin | **NÃO EXERCITADO** — a tela e a server action existem e o `next build` passa, mas o ambiente e2e não tem a chave mestra de cifra semeada (`fn_encrypt_oauth` levanta `NUVEMSHOP_OAUTH_ENCRYPTION_KEY ausente`), que é justamente o caminho em que a action RECUSA gravar. Falta o caso pela tela com a chave presente |
| J13.11 | Compromisso do Google que começa antes do período desenhado aparece na grade, fatiado na borda | **NÃO COBERTO** — medido só por unidade sobre dublê do cliente Supabase (`tests/unit/agenda-recorte-do-google-atravessa-o-limite.test.ts`); falta prova pela tela num ambiente com Google conectado. ⚠️ O conserto morde na BORDA do período que a tela desenha (virada da semana na visão Semana, do mês na visão Mês, meia-noite na visão Dia). Dentro do período desenhado a grade continua atribuindo o bloco só à coluna do dia em que ele COMEÇA (`components/agenda/GradeDaAgenda.tsx`, `isSameDay(comeca, dia)`) — essa metade é item próprio |
| J13.12 | Agendamento INTERNO que atravessa a meia-noite aparece na janela do dia seguinte | **NÃO COBERTO, e o defeito é conhecido** — `listaAgendamentos` recorta por começo e não por interseção (`lib/agenda/consulta.ts`, `.gte("starts_at", de).lt("starts_at", ate)`), enquanto `coletaOQueOcupa` no mesmo arquivo já usa interseção: mesma discordância tela↔motor da #525, do lado interno. Não consertado junto porque `listaAgendamentos` também alimenta a ferramenta MCP do agente (`lib/mcp/tools/agendamento.ts`) — mudar o recorte muda o que o agente enxerga, e isso é decisão de contrato
| J13.13 | `viewer`/`agent` veem a ocupação do Google do COLEGA na grade | **COBERTO (unidade)** — a leitura da tela deixou de ser pela SESSÃO: `lib/agenda/ocupacao-externa.ts` pergunta `fn_agenda_ocupacao_google_do_dono` (migration 0260) POR DONO, com a lista de `lib/agenda/donos-da-agenda.ts`. O Prestador (`provider`) segue só com a própria agenda. Porte de melgarafael/DeskcommCRM 42c558397. Prova: `tests/unit/agenda-do-atendente-ve-a-ocupacao-do-dono.test.ts` (o dublê imita a RLS da sessão). Falta a prova pela tela com uma conta de recepção |
| J13.14 | O gestor escreve o texto do lembrete de um tipo em Configurações › Agenda, vê a prévia ("Oi Maria, te espero amanhã às 14:30."), salva, recarrega e o texto continua lá, com "· texto próprio" na lista | **NÃO MEDIDO** — o caso está em `agenda-tipos-de-agendamento.spec.ts` ("ligo o aviso do compromisso pela tela"), mas não rodou em ambiente fresco nesta sessão (branch `feat/lembrete-editavel`). O DOM do campo, da ajuda, da prévia e do aviso de variável errada está medido em `tests/unit/lembrete-texto-da-tela.test.tsx`; o envio (canal WhatsApp, fuso do compromisso, remarcação) só por unidade, em `app/api/v1/cron/agenda-reminder/route.test.ts` e `lib/agenda/aviso-do-compromisso-lembrete.test.ts`, sem receiver real |
| J13.15 | Agenda marcada na Clinicorp (migration 0433): o gestor cola a credencial da Clinicorp, copia, liga o profissional ao atendente; a marcação deixa de oferecer o horário ocupado lá e a grade mostra "Ocupado (Clinicorp)" sem nada do paciente. Dias avulsos em outra unidade lançados de uma vez substituem a jornada daqueles dias | **PASS** — `agenda-clinicorp.spec.ts`, contra um receptor local da API da Clinicorp (porta 47815) que prova o Basic recebido. Sem credencial real: o formato da resposta é o do Swagger oficial; o que ele não diz está marcado como SUPOSIÇÃO em `lib/agenda/clinicorp/item.ts` |
| J13.16 | Clinicorp sem o módulo API Externa (migration 0434): o gestor gera o endereço do webhook (aparece uma vez), a Clinicorp bate nele sem sessão e a seção mostra a última batida e o formato medido (campos e tipos, nenhum valor); o banco guarda só o hash do token | **PENDENTE** — `agenda-clinicorp.spec.ts`, segundo teste. A "Clinicorp" é um `fetch` local com corpo inventado. O formato real foi medido na clínica em 25/11/2026 e é o que o J13.18 usa |
| J13.17 | O que já está marcado na Clinicorp (migration 0435): o gestor escolhe o .xlsx do relatório Agendamentos › Geral › Exportar; a tela lê no navegador, conta faltas e o que ficou sem pessoa, liga cada profissional a uma pessoa e importa; o pedido não leva nada do paciente e a marcação deixa de oferecer o horário importado | **PENDENTE** — `agenda-clinicorp.spec.ts`, terceiro teste. A planilha é montada na spec no formato medido do relatório real (24/11/2026), com paciente fictício |
| J13.18 | O webhook da Clinicorp grava (migration 0438): a Clinicorp manda o agendamento criado (`Payload.Data`) do mesmo horário que a importação trouxe; em Quem é quem o profissional aparece pelo número e pelo próximo horário; ligado a uma pessoa, o horário sai da foto e a grade desenha um bloco só; o desmarque (direto em `Payload`) libera a marcação; nada do paciente no banco nem na tela | **PENDENTE** — `agenda-clinicorp.spec.ts`, quarto teste. Corpo no formato medido em 25/11/2026 (chaves reais, valores fictícios); o valor de `Canceled` segue a régua do Swagger ("X"), não medido |
| J13.19 | Marcar também na Clinicorp (migration 0446): o gestor liga a marcação na seção da Clinicorp, escolhe a clínica da unidade e a categoria do tipo; a recepção marca pela Agenda e o dreno do `event_log` cria a consulta na Clinicorp com o profissional do Quem é quem; a cópia que volta de lá não desenha um segundo bloco; excluir pela tela desmarca lá; a Clinicorp recusando, a consulta fica no CRM e a Central mostra "Lance esta consulta na Clinicorp à mão" | **PENDENTE** — `agenda-clinicorp.spec.ts`, quinto teste, contra o mesmo receptor local (porta 47815), que responde create/cancel no formato do Swagger. A resposta real de create/cancel com a credencial da clínica não foi medida |
| J13.20 | A mesma pessoa com duas agendas na Clinicorp (uma por lugar de atendimento), migration 0448: em Quem é quem o gestor escolhe a unidade de cada agenda (o seletor aparece com pelo menos uma unidade ativa; a unidade desativada continua visível, marcada); a consulta vai para a agenda da unidade dela, e sem agenda dessa unidade, para a única sem unidade. O que não se resolve vira aviso na Central com o porquê certo: escolher unidades diferentes, deixar uma em "Qualquer unidade", ou (sem unidade cadastrada) deixar só uma agenda ligada | **PENDENTE** — `agenda-clinicorp.spec.ts`, quinto teste, passo "duas agendas da mesma pessoa": marca uma consulta em cada unidade e confere a agenda de cada uma. Achado no primeiro teste em clínica real (01/12/2026): as duas médicas tinham duas agendas cada, e toda consulta ia virar aviso de lançar à mão. A marcação foi ligada por 3 min e desligada sem nada criado lá |

**Registro honesto do que NÃO foi exercitado:** `pnpm test:db` não rodou nesta
máquina — o daemon do Docker travou depois de o disco encher, e o harness de
invariantes exige contêiner. Os dois invariantes novos
(`agenda-ida-ao-google-termina`, `credencial-do-google-e-server-side`) estão
escritos e a SUBSTÂNCIA deles foi medida à mão contra o Postgres real do
ambiente e2e; falta a passada do harness no CI.

---

## J14 — Marcar um horário, na tela em que o dono marcou `[P0]`

**Por que P0:** os dois defeitos aqui impedem a ação central do módulo — escolher
um horário e chegar até ele. O dono achou os dois usando a v1.8.0 na VPS.

**A crítica que originou esta jornada, e ela é justa:** havia 20 casos Playwright
sobre esta tela (a J13) e nenhum pegou. Todos assertam PRESENÇA (`toBeVisible`,
`toHaveCount`), e **elemento cortado continua presente** — está no DOM, tem
tamanho, e o Playwright o considera visível. A borda que o corta é do PAI.
Presença nunca vai medir isto; só geometria mede.

| # | Caso | Resultado |
|---|---|---|
| J14.1 | A coluna de horários cabe no painel, e o painel no Sheet que o hospeda | **PASS** — `agenda-painel-cabe-na-tela.spec.ts`, por `boundingBox` em cinco larguras. Antes: painel de 982px num Sheet de 768, transbordando 239px |
| J14.2 | A coluna de horários fica dentro da VIEWPORT | **PASS** — antes, só 42 dos 280px apareciam, em 1280, 1440 e 1920 |
| J14.3 | Dá para CLICAR num horário | **PASS** — a geometria é o diagnóstico; a ação é o desfecho. Evidência: `evidence/calendario/d1-painel-cabe-1280.png` |
| J14.4 | Abaixo de `lg` os horários empilham sob o calendário | **PASS** — caso de 900px |
| J14.5 | O limiar de 1024px, onde as 3 colunas passam a valer com 44px de folga | **PASS** — é onde um ajuste de padding estoura primeiro |
| J14.6 | "Ver na agenda" leva até o compromisso, inclusive em outra semana | **PASS** — `agenda-ver-na-agenda.spec.ts`. O botão não tinha `onClick` nenhum. Evidência: `evidence/calendario/d2-ver-na-agenda.png` |
| J14.7 | Em janela larga e BAIXA (1024×560, 1280×500) o formulário rola com a roda do mouse até o Confirmar, e a marcação grava; 390×700 é o controle empilhado | **NÃO MEDIDO em tela local** — caso novo em `agenda-painel-cabe-na-tela.spec.ts` (roda do mouse, botão inteiro na viewport, teste de oclusão, `POST /api/v1/agenda/agendamentos` 2xx e "Marcado."); a prova é o `e2e` do CI. A forma é vigiada por `tests/unit/agenda-confirmar-alcancavel.test.ts`. Antes: Sheet com `lg:overflow-hidden` e painel em `lg:flex-1 lg:min-h-0`, com o formulário acima (vínculo, tipos, convidado, endereço, observação) comendo quase toda a altura — a conta das alturas deixa o painel com uma fresta em 1024×560 e sem espaço em 1280×500 |
| J14.8 | Escolhido o profissional, o "Novo agendamento" lista só os procedimentos dele (e os sem dono); profissional sem nenhum ganha aviso que leva a Tipos de agendamento; a rota recusa o de outro (`agenda_procedimento_de_outro_profissional`) | **PASS** — `agenda-procedimento-e-unidade-do-profissional.spec.ts`, org própria em banco do `baseline.sql`, `next start`. Evidência: `.superpowers/evidence/agenda-visual/1b-profissional-sem-procedimento-1280x800-claro.png` |
| J14.9 | Só as unidades da jornada do profissional (a única já vem escolhida; com duas o Confirmar espera); jornada sem unidade mostra todas, com aviso; a rota recusa unidade fora da jornada (`agenda_unidade_fora_da_jornada`) | **PASS** — mesma spec; o compromisso grava a unidade escolhida |
| J14.10 | Ao escolher o paciente, cartão de conferência com telefone, e-mail, nascimento e idade, CPF mascarado (número só pelo "Ver CPF" auditado) e última/próxima consulta; a busca separa homônimos pela idade; cabe sem rolar em 1280×800 com o cartão aberto; 375 px sem rolagem lateral, claro e escuro | **PASS** — mesma spec. Evidência: `.superpowers/evidence/agenda-visual/` (`2-busca-com-homonimos`, `3-pronto-para-confirmar`, `5-paciente-escolhido-*`, `6-calendario-*`) |
| J14.11 | (21/11) Só quem tem procedimento aparece no "Profissional"; "Marcada por" já vem em Mensagem; escolhido o paciente a busca some e o X desfaz e devolve a busca com foco | **PASS** (21/11, Chromium e WebKit, banco do `baseline.sql` em Supabase local, `next start`) — `agenda-procedimento-e-unidade-do-profissional.spec.ts` (casos 1 e 2). Evidência: `.superpowers/evidence/agenda-visual/1b-*`, `3-pronto-para-confirmar-*` |
| J14.12 | (21/11) "Quem converteu" (padrão: quem marca; outra pessoa da equipe ou a IA) e "Origem do lead" (regra do funil; mudar grava o "Como chegou") vão com a marcação; a rota recusa pessoa de fora da organização (`agenda_quem_converteu_fora_da_equipe`) | **PASS** — mesma spec (caso 1: banco com `converted_by_user_id` e `origem_informada` gravados) e `tests/invariants/agenda-quem-converteu-o-lead.test.ts` |
| J14.13 | (21/11) A grade desenha só as horas das jornadas, com a meia hora marcada; feriado de dois profissionais é UMA faixa "Bloqueado", sem cartão por cima; legenda de cor por profissional (desde 27/11 a legenda de pessoas virou a fileira do topo — J14.16), claro e escuro | **PASS** — mesma spec (caso "a grade"). Evidência: `.superpowers/evidence/agenda-visual/7-grade-semana-1280x800-{claro,escuro}-*` |
| J14.14 | (27/11) "Novo agendamento" com campo de hora (relógio) embaixo do calendário e horários livres como atalho; hora fora da lista avisa "Fora dos horários livres" | **NÃO MEDIDO em tela local** (27/11: esta máquina não tem Supabase CLI nem `psql`, e instalar o stack pedia download que a sessão não podia autorizar; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-remarcar-e-cancelar.spec.ts` (o atalho preenche o relógio; remarca digitando a hora). **PASS** unitário — `tests/unit/agenda-quando-da-marcacao.test.tsx` |
| J14.15 | (27/11) "Paciente novo / antigo": padrão pelo procedimento (Primeira consulta = novo); em antigo, "Quem converteu" e "Origem" somem e o POST vai com `converted_by_kind: null` (nenhuma conversão gravada) | **NÃO MEDIDO em tela local** (27/11: esta máquina não tem Supabase CLI nem `psql`, e instalar o stack pedia download que a sessão não podia autorizar; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-remarcar-e-cancelar.spec.ts` (campos ausentes, POST com `null`, banco sem conversão). **PASS** unitário — `tests/unit/agenda-marcacao-simples.test.tsx` |
| J14.16 | (27/11) Fileira de profissionais: só quem tem atendimento na semana, "Todos" primeiro, uma pessoa por vez; a escolha sobrevive ao F5 | **NÃO MEDIDO em tela local** (27/11: esta máquina não tem Supabase CLI nem `psql`, e instalar o stack pedia download que a sessão não podia autorizar; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-clique-e-profissionais.spec.ts` (só quem atende, F5 e "Todos"; o seed tem uma profissional só, então não prova "uma por vez"). **PASS** unitário — `components/agenda/FiltroDePessoas.test.tsx` (uma pessoa por vez: A e depois B deixa só B) |
| J14.17 | (27/11) Semana e mês de segunda a sábado; o domingo volta só com compromisso (ou quando é hoje no fuso da organização) | **NÃO MEDIDO em tela local** (27/11: esta máquina não tem Supabase CLI nem `psql`, e instalar o stack pedia download que a sessão não podia autorizar; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-kit-visual.spec.ts` (6 colunas; mês 6×6, na vitrine). **PASS** unitário — `tests/unit/agenda-semana-de-segunda-a-sabado.test.tsx` |
| J14.18 | (27/11) Clicar na consulta abre o painel do paciente: Confirmar (só pendente), Remarcar com o mesmo "quando" da marcação, Cancelar com motivo (só agendado/aguardando: Realizado e Faltou não se cancelam); Compareceu/Faltou depois do horário; aviso curto a cada decisão; "Mais detalhes" fechado, e aberto sozinho quando o Google ou o Meet falham (o "Abrir compromisso" da Central chega no aviso); a lista de baixo saiu | **NÃO MEDIDO em tela local** (27/11: esta máquina não tem Supabase CLI nem `psql`, e instalar o stack pedia download que a sessão não podia autorizar; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-remarcar-e-cancelar.spec.ts`; Safari não conferido (sem servidor local). **PASS** unitário — `tests/unit/agenda-painel-do-paciente.test.tsx` |
| J14.19 | (28/11, 0441) Em Configurações › Tipos de agendamento, a chave "Pedir confirmação no lembrete" só liga com o lembrete ligado, a prévia termina com "Para confirmar sua presença, responda SIM.", e o tipo passa a dizer "pede confirmação" na lista | **NÃO MEDIDO em tela local** (28/11: esta máquina não tem Supabase local; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-paciente-confirma.spec.ts` (passo 1, com o banco conferido). **PASS** unitário — `tests/unit/lembrete-texto-da-tela.test.tsx` |
| J14.20 | (28/11, 0441) O cron do lembrete manda a mensagem terminando com a frase, carimbada com o compromisso; até a resposta, o cartão mostra o sino "Sem confirmação" (forma própria, nome no ícone e no rótulo do cartão, item na legenda) | **NÃO MEDIDO em tela local** (28/11: esta máquina não tem Supabase local; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-paciente-confirma.spec.ts` (passos 2 e 3: um receptor na porta do WAHA guarda o texto que saiu). **PASS** unitário — `tests/unit/agenda-situacao-e-conflito-no-bloco.test.tsx` |
| J14.21 | (28/11, 0441) O paciente responde "SIM" pelo webhook do WhatsApp: o compromisso continua "Agendado", o cartão troca o sino pelo check duplo "Presença confirmada" e o painel diz "Presença confirmada · pelo WhatsApp em DD/MM às HH:mm" | **NÃO MEDIDO em tela local** (28/11: esta máquina não tem Supabase local; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-paciente-confirma.spec.ts` (passos 4 e 5). **PASS** unitário — `lib/agenda/confirmacao-do-lembrete.test.ts` (o que conta como SIM, e o "sim" depois de outra mensagem que não conta) e `tests/unit/agenda-painel-do-paciente.test.tsx` |
| J14.22 | (28/11, 0441) "Paciente confirmou" no painel (confirmação por telefone): só com paciente, Agendado e antes do horário; o PATCH leva só `id`, `revision` e `patient_confirmed`, avisa "Presença confirmada" e o painel passa a dizer "· pela equipe" com quem marcou | **NÃO MEDIDO em tela local** (28/11: esta máquina não tem Supabase local; o `e2e` do CI é a primeira execução) — spec que prova no CI: `agenda-paciente-confirma.spec.ts` (passo 6, com o banco conferido). **PASS** unitário — `tests/unit/agenda-painel-do-paciente.test.tsx` e `tests/unit/agenda-paciente-confirmou-pela-equipe.test.ts`; Safari não conferido (sem servidor local) |

**Duas correções ao diagnóstico inicial, ambas medidas:**
1. O defeito de largura **não sumia em tela grande** — em 1920 o transbordo era
   idêntico, porque o Sheet é fixo em 768px e ancorado à direita.
2. A primeira versão da asserção de geometria media "coluna contra painel" e
   ficava vermelha — mas por medir no meio da transição de `width`. No estado
   estável ela PASSA. Falso vermelho hoje é falso verde amanhã; a spec passou a
   esperar a largura estabilizar, e a régua certa é o painel contra o Sheet.

**Sobre um diagnóstico que a medição derrubou:** ao ver 4 falhas num run de 5
specs juntas, atribuí ao `AUTH_RATE_LIMIT_LOGIN_IP` que o CI define e o ensaio
local não. **Estava errado** — o run seguinte passou 30/30 sem essa variável, e o
seguinte também. A diferença era tempo: 51s contra 11,2min, com um `next build`
disputando CPU. A diferença de ambiente entre ensaio e CI é real e vale saber,
mas não era a causa desta falha.

## J15 — A grade da Agenda como agenda de verdade `[P0]`

**Por que P0:** é a tela que quem atende deixa aberta o dia inteiro, e ela era
**desenho**. Sete colunas, faixas de hora, cards — e nenhum gesto: clicar num
espaço vazio não fazia nada, arrastar um compromisso não fazia nada. Marcar
exigia sair da grade, abrir "Novo agendamento" e reescolher no mini-calendário a
data que a pessoa acabara de apontar com o dedo. Nenhuma spec reprovava, porque
nenhuma spec tentava: as irmãs entram pelo botão e pelo histórico, que são
caminhos que já existiam.

**O jeito errado de consertar, e o que o vigia.** Calcular o horário a partir do
pixel clicado. A tela passaria a oferecer instantes que a disponibilidade
publicada não tem — 422 `agenda_disponibilidade_invalida` na cara de quem
clicou, e a agenda discordando do agente sobre o que está livre. A defesa é de
construção: a grade **pergunta** a `GET /api/v1/agenda/horarios-livres` (a mesma
rota do painel e do agente) e um bloco só é clicável quando existe horário
publicado ali. Ela não tem de onde tirar um instante que a regra não deu.

| # | Caso | Resultado |
|---|---|---|
| J15.1 | Clicar num bloco livre abre a marcação **naquele horário** — a asserção é o horário exibido, não que "algo abriu" | **PASS** — `agenda-grade-interativa.spec.ts`. Evidência: `evidence/calendario/grade-clique-abre-no-horario.png` |
| J15.2 | Bloco fora da disponibilidade não é clicável **e diz por quê** (`disabled` + razão no `aria-label` e no `title`) | **PASS** — mesma spec. Evidência: `evidence/calendario/grade-bloco-recusado-diz-por-que.png` |
| J15.3 | Arrastar um card remarca, e o horário novo é conferido **na API depois do reload** — não só na tela | **PASS** — mesma spec. Evidência: `evidence/calendario/grade-arraste-fantasma.png` e `evidence/calendario/grade-confirma-antes-de-remarcar.png` |
| J15.4 | Arrastar para fora da disponibilidade é recusado com o motivo, **nenhum PATCH sai**, e o card volta ao lugar (medido por `boundingBox`) | **PASS** — mesma spec. Evidência: `evidence/calendario/grade-arraste-recusado.png` |
| J15.5 | Geometria por ferramenta: o topo do card remarcado contra o topo da faixa daquela hora, tolerância de 2px | **PASS** — mesma spec |
| J15.6 | Remarcar pelo **teclado** (`Alt+↑/↓` salta de vaga em vaga, `Enter` confirma, `Esc` desfaz) pelo mesmo mecanismo do arraste | **PASS** — `tests/unit/agenda-grade-aceita-clique.test.tsx` (jsdom — o arraste por ponteiro precisa de geometria real e fica no Playwright) |

**As asserções foram provadas vermelhas antes**, e não só escritas depois:

| Sabotagem | Previsão | Medido |
|---|---|---|
| A camada de blocos vazios volta a não existir (a grade de antes) | 4 vermelhas | **4 vermelhas**, todas em "nenhum bloco livre na semana desenhada" |
| A recusa vira pergunta **e** o destino válido remarca sem confirmar | J15.3 e J15.4 vermelhos, J15.1 e J15.2 verdes | **exatamente isso** — "soltar remarcou sem perguntar" e `remarcacao-recusada` não encontrado |

**Dois defeitos que só apareceram executando** (nenhum apareceria lendo o código):

1. A grade oferecia a disponibilidade de `tiposIniciais[0]` — o primeiro tipo em
   **ordem alfabética**, escolhido por ninguém e sem seletor fora do painel de
   marcação. Numa organização com quatro tipos e jornada publicada em um só, a
   grade inteira travava com "não consegui carregar os horários" **enquanto
   havia vaga**. O tipo ganhou superfície na tela.
2. Card de compromisso **cancelado** cobria o bloco vazio e comia o clique — e
   cancelar é justamente o que devolve o horário (`cancelled` está em
   `SITUACOES_QUE_LIBERAM`). Numa clínica com uma semana de cancelamentos, todo
   horário reaberto ficaria inalcançável pela grade. O card perdeu o ponteiro e
   manteve a presença: é registro, não ação.

---

## J16 — Conectar o Google, e conseguir enxergar que conectou `[P0]`

**Por que P0:** o dono instalou a v1.9.0 e relatou quatro sintomas numa frase só
— "conecto, ELE DESLOGA DA MINHA CONTA, quando logo de novo diz que conectou, mas
nada funciona e o botão Conectar continua lá". Três defeitos independentes, e o
mais humilhante é que **a conexão sempre funcionou**: ninguém conseguia ver.

| # | Caso | Resultado |
|---|---|---|
| J16.1 | Voltar do consentimento não cai no `/login` | **PASS** — `agenda-google-volta-nao-desloga.spec.ts`. Sem o conserto, o usuário logado para em `/login?next=%2Fapp%2Fagenda%3Ferro%3D...`, medido em Chromium |
| J16.2 | O CHECK do banco proíbe o valor que três consultas procuravam | **PASS** — invariante `agenda-conexao-do-google-e-encontrada`, contra Postgres real |
| J16.3 | A conexão que o callback grava é encontrada pelo predicado do worker | **PASS** — mesmo invariante: 1 achada com o valor certo, 0 com o antigo |
| J16.4 | Nenhuma consulta filtra por valor que a coluna proíbe | **PASS** — varredura `consulta-usa-o-vocabulario-do-banco`; previ 3 achados antes de rodar e vieram os 3 |
| J16.5 | A lista de horários rola, e o último horário é clicável | **PASS** — `agenda-painel-cabe-na-tela.spec.ts`, viewport 1280×700. Evidência: `evidence/calendario/d4-lista-rola-1280x700.png` |
| J16.6 | A ida ao Google pede o SELETOR de contas, e só SUGERE a do login | **PASS** — `agenda-google-connect-route.test.ts`, caso "manda para o consentimento do Google…", sobre o header `Location` de verdade: `accounts.google.com/o/oauth2/v2/auth`, `prompt` = {`consent`,`select_account`}, `login_hint` = o e-mail de quem clicou. A regra pura tem o par em `agenda-google-oauth.test.ts`, casos "pede acesso offline…" (inclusive a forma no fio, `prompt=consent+select_account`) e "deixa escolher OUTRA conta…" |
| J16.7 | O botão da tela leva à rota que produz essa ida | **PASS** — `agenda-cartao-conexao-google.test.tsx`, `href` do `conectar-google`. Era o único elo da corrente tela→Google que nenhum teste segurava |

**Três correções ao briefing, todas medidas:**
1. A retenção do cookie no segundo salto era **dedução** marcada NÃO MEDIDA. Foi
   observada em navegador: é real, em Chromium. (Firefox não foi medido.)
2. A régua anti-regressão proposta (`body.scrollHeight - innerHeight <= 1`) vinha
   com a nota "já passa hoje". **Não passa** — e o crescimento é idêntico com e
   sem o conserto (1566px nos dois), portanto pré-existente. A régua passou a
   medir o que queria proteger: que o Sheet continua `position: fixed`.
3. A pré-condição de suficiência da lista comparava o conteúdo com a altura da
   JANELA; a régua certa é o espaço abaixo do topo da lista. Da primeira forma
   ela reprovou um cenário suficiente.

**Dívida declarada, não consertada aqui:** com o painel aberto em 1280×700 o body
vai a 1566px contra 700 de janela. É anterior a este PR e misturá-la esconderia
as duas.

**Duas dívidas do lote 12 (grupo G4, PRs #931/#933), declaradas e não pagas:**

1. **Ninguém abriu a tela do Google com duas contas logadas.** J16.6 mede o que o
   CRM ENVIA, que é o que nos cabe; que o Google DESENHE o seletor com as duas
   contas é dedução a partir da documentação dele, não observação. Provar exige
   conta Google de teste com consentimento pré-aprovado — o mesmo bloqueio que
   mantém o caso 2 de `agenda-conectar-google.spec.ts` em `test.skip`.
2. **Trocar a conta escolhida por engano tem saída, mas a conta certa nasce sem
   agenda de destino.** Com o seletor de volta, escolher a conta errada virou um
   clique. A saída existe: "Desconectar" some com ela, e a tela devolve o botão
   "Conectar Google" porque só lista conexão com `status` diferente de
   `disconnected` (`app/app/agenda/page.tsx`). Só que `fn_google_catalog` marca o
   calendário primário como destino apenas quando a pessoa tem UMA linha em
   `calendar_connections` — e a desconectada continua contando. Resultado: o
   compromisso seguinte não é reservado no Google e grava "Escolha uma agenda de
   destino nas configurações." (que a escolha manual ali o destrave NÃO foi
   medido). Medido em
   Postgres descartável com o `baseline.sql` aplicado, chamando as funções do
   banco (`fn_google_catalog`, `fn_google_appointment`) — controle: conta única
   vira destino; conta errada desconectada + conta certa conectada: a certa sem
   destino e o aviso gravado.
   Controle da própria medição: invertidas as duas previsões, as duas ficaram
   vermelhas com os valores reais. Consertar é migration, fora deste grupo.

   Uma porta "Conectar outra conta" (sem desconectar a errada) foi escrita e
   desfeita neste mesmo lote, e o motivo é medido na mesma rodada: com a errada
   de pé, a certa entra sem destino, o compromisso vai para a agenda da ERRADA,
   e ela só sai derrubando as duas.

---

## J22 — Cadastrar o App da Meta pela tela, e colar na Meta o token que vale `[P0]`

**Por que P0:** é a primeira coisa que o dono faz para receber pelo número
oficial. Até a tela `/admin/meta` existir, isso exigia editar o `.env` na VPS
(issue #850); a migration 0257 (PR #861) guardou a credencial no banco, mas
nenhuma tela a gravava.

| # | Caso | Resultado |
|---|---|---|
| J22.1 | Admin Plataforma › API Oficial (Meta) aparece no menu e abre a tela | **PROVADO EM TELA** (2026-09-15, `33ece762a`) — pelo seletor de organização › Gerenciar organizações › menu, sem digitar URL. Evidência: `evidence/triagem-15set-l8/861-02-menu-admin-api-oficial.png` |
| J22.2 | Primeiro save com a chave secreta mostra o token gerado, com Copiar | **PROVADO EM TELA** — campo esvazia, placeholder "(já cadastrada)", Copiar põe o token na área de transferência (lido de volta). `evidence/triagem-15set-l8/861-04-token-gerado-copie-agora.png` |
| J22.3 | Recarregar a página: o token some, a tela diz "Gerado em …" | **PROVADO EM TELA** — o token não está nem no HTML servido. `evidence/triagem-15set-l8/861-07-recarregado-token-some.png` |
| J22.4 | Gerar novo token pede confirmação com o efeito, e mostra o novo | **PROVADO EM TELA** — cancelar não muda `verify_token_created_at`; confirmar mostra token diferente. `evidence/triagem-15set-l8/861-08-confirmacao-novo-token.png`, `evidence/triagem-15set-l8/861-09-novo-token-diferente.png` |
| J22.5 | Handshake da Meta (`GET …/webhooks/meta/<token>?hub.verify_token=`) passa com o token da tela e recusa o antigo | **PROVADO POR CURL** (diagnóstico) — sessão `meta_cloud` inserida por SQL (conectar exige Graph real): token da tela `200 x`, anterior `403`, inclusive 99 ms após a rotação |
| J22.6 | Conexões › API Oficial (Meta) não mostra token do `.env` quando vale o da instalação, e oferece o link da tela ao platform admin | **PROVADO EM TELA** — dono vê "Já cadastrado…" e o link (leva a `/admin/meta`); admin de tenant vê o aviso sem o link. `evidence/triagem-15set-l8/861-13-400px-escuro-conexoes-token-na-instalacao.png`, `evidence/triagem-15set-l8/861-15-admin-de-tenant-conexoes-sem-link.png` |
| J22.7 | Instalação sem `.env` de Meta (estado real de VPS nova): nenhuma tela manda "configurar no servidor" | **PROVADO EM TELA** — `/admin/meta` abre "Nunca configurado por aqui." sem aviso de `.env`; Conexões com canal não tem "defina no servidor" (contagem 0). `evidence/triagem-15set-l8/861-03-tela-nunca-configurada.png` |
| J22.8 | Admin de organização que não é platform admin não abre `/admin/meta` | **PROVADO EM TELA** — termina em `/admin/forbidden`, formulário não renderiza, o seletor não oferece "Gerenciar organizações". `evidence/triagem-15set-l8/861-14-admin-de-tenant-nao-abre-admin-meta.png` |
| J22.9 | 400px e tema escuro | **PROVADO POR MEDIDA** — `scrollWidth` 400 = `clientWidth` 400 em repouso, na confirmação e com o token; o token de 43 caracteres rola dentro do campo (342px em 201px). `evidence/triagem-15set-l8/861-10-400px-escuro-repouso.png`, `evidence/triagem-15set-l8/861-11-400px-escuro-confirmacao.png`, `evidence/triagem-15set-l8/861-12-400px-escuro-token-gerado.png` |
| J22.10 | Instalação sem a chave de cifra no banco | **Recusa com motivo, nada gravado** — o texto é técnico ("GUC app.nuvemshop_oauth_key ausente"). O `install.sh` sempre semeia a chave; o prelúdio do e2e não. `evidence/triagem-15set-l8/861-extra-sem-chave-de-cifra-recusa-com-motivo.png` |

**Dois defeitos achados ao ligar a tela, corrigidos antes dela:**
1. O primeiro save sem chave secreta gravava um token SOZINHO e o devolvia para
   copiar. O resolvedor serve o par inteiro ou cai para o `.env`, então o token
   nunca valia e a Meta receberia 403. A action recusa com
   `app_secret_obrigatorio` (a rotação também).
2. `GET /api/v1/channels/official` lia o token do `.env` direto: com o App
   cadastrado pela tela, Conexões mostrava o token errado (ou "defina no
   servidor"). Passou a perguntar ao resolvedor.

---

## Lote 8 da triagem — Agenda e Contatos provados em tela (2026-09-15)

Integração `integracao/triagem-15set-l8` no SHA `33ece762a`, banco do
`baseline.sql` em pg17, dono do `bootstrap-owner.ts`, `next build` + `next start`,
sem Google, sem IA, sem Resend. Evidência e régua de cada caso em
`evidence/triagem-15set-l8/README.md`.

| # | Caso | Resultado |
|---|---|---|
| L8.1 | #860 — Confirmar na aba "Aguardando confirmação" | **PROVADO EM TELA** — a linha sai da aba (2→1), aparece em Próximos, banco `confirmed`. "Exige aprovação" não tem tela: ligado por `PATCH /api/v1/agenda/tipos` com a sessão do dono. `evidence/triagem-15set-l8/860-03-linha-saiu-da-aba-aguardando.png` |
| L8.2 | #860 — Confirmar horário no painel do compromisso | **PROVADO EM TELA** — o pendente vira "Agendado" e o botão some. `evidence/triagem-15set-l8/860-07-painel-confirmou-vira-agendado.png` |
| L8.3 | #858 — Pessoa marca 10:30 numa grade de hora cheia | **PROVADO EM TELA** na porta entregue depois da QA (`triagem/lote-8-encaixe-na-tela`, SHA `0c71973d4`, ambiente fresco próprio): Novo agendamento › segunda › "Outro horário" › 10:30 › Confirmar → `201`, banco `10:30-11:30` `user/ui`, e o card na grade na altura do bloco das 10:30. A grade e o arrastar seguem só com horário publicado, de propósito. **Antes:** FALHOU EM TELA — o painel só listava horas cheias e a rota só era alcançável chamando a API com a sessão (`evidence/triagem-15set-l8/858-02-painel-oferece-so-hora-cheia.png`). `evidence/triagem-15set-l8-encaixe/03-outro-horario-1030-confirmando.png`, `evidence/triagem-15set-l8-encaixe/05-grade-mostra-o-encaixe-1030.png` |
| L8.3a | #858 — Encaixe por cima de outro encaixe | **PROVADO EM TELA** — 10:45 sobre o das 10:30: `422`, a frase da rota acima do Confirmar, painel aberto, campo com 10:45, um compromisso só no banco. `evidence/triagem-15set-l8-encaixe/06-recusa-por-cima-do-encaixe.png` |
| L8.3b | #858 — Encaixe num dia sem horário publicado, e remarcar para fora da grade | **PROVADO EM TELA** — domingo abre direto no campo (`201`, `09:15`); Remarcar abre o mesmo painel (`PATCH` `200`, `11:15`). `evidence/triagem-15set-l8-encaixe/07-domingo-sem-grade-encaixe-0915.png`, `evidence/triagem-15set-l8-encaixe/09-grade-mostra-remarcado-1115.png` |
| L8.3c | #858 — "Outro horário" a 400px no escuro, e escondido de quem só lê | **PROVADO EM TELA** — 400/400 sem elemento fora da tela; papel `viewer` não vê a opção (contagem 0). `evidence/triagem-15set-l8-encaixe/10-400px-escuro-outro-horario.png`, `evidence/triagem-15set-l8-encaixe/12-somente-leitura-sem-outro-horario.png` |
| L8.4 | #858 — Marcar por cima de compromisso existente | **PROVADO EM TELA** — duas abas disputam 17:00; a segunda recebe `422` e o aviso "Este horário já está ocupado na agenda de quem atende — por outro compromisso ou pelo Google Agenda." `evidence/triagem-15set-l8/858-04-recusa-por-cima-de-compromisso-mensagem.png` |
| L8.5 | #858 — Evento do Google Agenda ocupando o encaixe | **NÃO MEDIDO** — sem Google real |
| L8.6 | #859 — Contato com telefone já usado | **PROVADO EM TELA** — `409 contact_exists`, aviso "Já existe um contato com este telefone.", diálogo aberto. `evidence/triagem-15set-l8/859-02-telefone-repetido-diz-o-motivo.png` |
| L8.7 | #859 — O mesmo número sem o nono dígito | **PROVADO EM TELA** — mesmo `409` e mesma frase; uma linha no banco. `evidence/triagem-15set-l8/859-03-mesmo-numero-sem-nono-digito.png` |

**Achado na prova do encaixe, consertado:** o botão Confirmar do painel de marcar
ficava inteiro fora da caixa em 1280×800 e 1366×768, e cortado em 1440×900 — o
painel tem a altura do Sheet, que não rola, e o `overflow-hidden` cortava sem barra.
Valia para toda marcação, não só o encaixe. O corpo do painel passou a rolar a partir
de `lg`; medido depois em seis larguras em
`evidence/triagem-15set-l8-encaixe/README.md`.

**Achado fora do lote:** marcar ou confirmar pela tela não emite o gatilho de
automação da Agenda — o INSERT em `event_log` sai com o cliente da sessão e bate
na RLS (`new row violates row-level security policy`). Toda automação por
`appointment.created`/`appointment.confirmed` fica muda para o que a equipe faz
pela tela. O trecho é igual na `main`. → Consertado no lote 9 (#877), provado abaixo.

---

## Lote 9 da triagem — automações da Agenda, avisos na Central e o seed de demonstração (2026-09-15)

Integração `integracao/triagem-15set-l9` no SHA `cfdb43575`, banco do
`baseline.sql` em pg17, dona do `bootstrap-owner.ts`, chave de cifra semeada como o
`install.sh`, `next build` (exit 0) + `next start`, cron imitado chamando
`/api/v1/cron/event-log-drain` com o `INTERNAL_SECRET` 1×/min. Sem IA, sem Resend,
sem Google, sem Meta. Evidência, régua e o que foi SQL em
`evidence/triagem-15set-l9/README.md`.

| # | Caso | Resultado |
|---|---|---|
| L9.1 | #877 — Regra "Quando um horário for marcado" → "Adicionar tag" dispara quando a dona marca pela Agenda | **PROVADO EM TELA** — `201`, o cron drena no tick seguinte, Atividade "Sucesso · Adicionar tag" e a etiqueta no contato; zero "gatilho de automação não foi emitido" no log do servidor. `evidence/triagem-15set-l9/877-05-atividade-regra-executou-sucesso.png`, `evidence/triagem-15set-l9/877-06-contato-com-a-tag-da-regra.png` |
| L9.1a | #877 — Controle positivo na `main` (`b9bc24cf4`), mesmo banco e mesma regra | **NÃO EXECUTAVA** — `201` e "Marcado.", mas o servidor registra `new row violates row-level security policy for table "event_log"`, nenhum evento nasce, a Atividade fica com a execução anterior e o contato sem etiqueta. `evidence/triagem-15set-l9/877-controle-main-03-atividade-so-a-execucao-da-marina.png`, `evidence/triagem-15set-l9/877-controle-main-04-rui-sem-tag.png` |
| L9.2 | #871 — Evento com handler que esgota as 5 tentativas no dreno do cron abre aviso | **PROVADO EM TELA** — mídia recebida por webhook WAHA assinado, download para um WAHA fora do ar, backoff real (≈30 min): "Um processamento parou de tentar (media.persist_requested)", só "Marcar resolvido", sem "reprocessar". Canal WAHA inserido por SQL. `evidence/triagem-15set-l9/871-01-central-aviso-generico-evento-morto.png` |
| L9.3 | #871/#872 — Com o genérico aberto, o despacho da IA que morre também avisa | **PROVADO EM TELA** — "A IA deixou de responder uma mensagem de cliente" ao lado do genérico ("Abertos (2)"); mais três mortes não abrem outro; resolvido, a próxima morte reabre. Despachos com contato inexistente preparados por SQL; a morte é do worker real. `evidence/triagem-15set-l9/871-02-central-aviso-da-ia-e-generico-coexistem.png`, `evidence/triagem-15set-l9/871-04-depois-de-resolvido-a-proxima-morte-reabre-o-aviso-da-ia.png` |
| L9.3a | #872 — `midia_nao_lida` quando a derivação estoura por exceção | **NÃO MEDIDO** — exige mídia persistida e chamada ao provedor de IA falhando; sem WAHA servindo arquivo e sem IA, sem caminho |
| L9.3b | #871/#872 — Corpo dos avisos legível para quem não programa (`d9a81523e`) | **PROVADO POR TESTE, NÃO EM TELA** — o corpo do `event_dead` (genérico e da IA) e do `midia_nao_lida` da falha permanente começa pelo que aconteceu e pelo que fazer; evento, tentativas e motivo cru vão no fim, depois de "Detalhe técnico, para quem der suporte:". O título genérico ainda leva o nome do evento (um invariante congelado conta avisos por ele). `tests/unit/aviso-de-evento-morto-le-para-leigo.test.ts`, `tests/unit/media-derive-worker.test.ts` |
| L9.4 | #875 — Seed contra URL não-local | **PROVADO POR SONDA** — exit 2 e nenhuma requisição (sonda de `fetch`/`http`/`net`/`dns` no processo); com `--permitir-remoto` a mesma sonda registra `GET` e `POST` para o host `.invalid` |
| L9.5 | #875 — Regras e histórico de demonstração na tela | **PROVADO EM TELA** — três regras ativas; Sucesso, Parcial (`user_not_in_org`) e Falhou (`TypeError: fetch failed`), cada execução com as ações da própria regra; a regra VIP abre no editor com a condição no seletor. `evidence/triagem-15set-l9/875-02-seed-historico-sucesso-parcial-falha.png`, `evidence/triagem-15set-l9/875-03-seed-regra-vip-no-editor.png` |
| L9.6 | #875 — Follow-ups de demonstração | **VISÍVEIS, TRILHA INCOERENTE** — fluxo ativo e as quatro inscrições na Fila; o dossiê diz "Começou 15/09" com passos de 12/09 e 13/09, os passos saem como "código: enrolled"/"código: node_entered" (este último nenhum código emite) e "Aguardando resposta" sem passo de envio. Medido em `cfdb43575`; consertado em L9.6a. `evidence/triagem-15set-l9/875-05-seed-followups-fila-com-as-inscricoes.png`, `evidence/triagem-15set-l9/875-06-seed-followup-dossie-com-trilha.png` |
| L9.6a | #875 — Trilha dos follow-ups de demonstração depois do conserto (`5a83d292a`) | **PROVADO EM TELA** — mesmo dossiê, antes (seed de `e0b68b70f`: "código: enrolled"/"código: node_entered", passos antes do início) e depois: "Começou 13/09 22:28" e seis passos do motor em ordem até "Espera a resposta"; os outros três dossiês lidos pela mesma sonda. A trilha é reencenada com o motor real em `tests/unit/followups-de-demonstracao-sao-possiveis.test.ts`. `evidence/triagem-15set-l9/875-07-dossie-antes-trilha-impossivel.png`, `evidence/triagem-15set-l9/875-08-dossie-depois-trilha-do-motor.png` |
| L9.6b | #875 — Resumo do seed numa rodada repetida | **PROVADO POR SAÍDA** — com 3 regras, 3 execuções e 4 inscrições no banco, diz "3 execuções no histórico (0 criadas nesta rodada)", "4 inscrições (0 criadas nesta rodada)" e manda olhar "Webhooks › abas Automações e Atividade". `evidence/triagem-15set-l9/875-09-seed-resumo-duas-rodadas.txt` |
| L9.7 | Regressão do lote 8 na árvore combinada | **PROVADO EM TELA** — Agenda abre; "Outro horário" 10:45 chega à confirmação com o Confirmar dentro do painel (843–875 em 0–900); `/admin/meta` `200`. `evidence/triagem-15set-l9/l8-regressao-02-outro-horario-1045-confirmando.png`, `evidence/triagem-15set-l9/l8-regressao-03-admin-meta-carrega.png` |

**Ressalva de leitura:** os dois avisos da Central levam no corpo o nome técnico do
evento e o motivo cru (`media_persist_v1: fetch failed`; a frase inglesa da FK do
Postgres no da IA).

---

## Lote 10 da triagem — folga à noite e o Google da dona visto pela Atendente (2026-09-15)

Integração `integracao/triagem-15set-l10` no SHA `ca13073ea`, controle na `main`
`a0c88136a`; banco do `baseline.sql` em pg17, dona do `bootstrap-owner.ts`,
Atendente criada pela tela (convite › criar conta › confirmação por e-mail),
`next build` (exit 0 nas duas árvores) + `next start`, sem Google real, sem IA,
sem Resend. O Google da dona foi semeado por SQL, versionado ao lado das imagens.
Régua e medida de cada caso em `evidence/triagem-15set-l10/README.md`.

| # | Caso | Resultado |
|---|---|---|
| L10.1 | #882 — dia de folga (jornada até 23:00, São Paulo) não oferece horário no painel; o dia seguinte oferece 21:00 | **PROVADO EM TELA** — quinta 17: 0 horários, "Outro horário" aberto (encaixe por desenho); sexta 18: 30 horários com 21:00. **Não discrimina:** a `main` mostra o mesmo, porque o painel pede o mês a partir de agora e a data UTC de `de` já alcança a exceção. `evidence/triagem-15set-l10/882-02-quinta-17-folga-sem-horario.png`, `evidence/triagem-15set-l10/882-03-sexta-18-controle-oferece-21h.png` |
| L10.1a | #882 — a dona abre o painel às 21:05 do próprio dia de folga (o caso que discrimina) | **PROVADO EM TELA** — `main`: 21:30, 22:00 e 22:30 oferecidos na quinta fechada; lote: 0. Relógio do navegador em 17/09 21:05 −03:00, GET com `de=2026-09-18T00:05Z`. `evidence/triagem-15set-l10/main-882-04-quinta-17-folga-aberto-as-2105.png`, `evidence/triagem-15set-l10/882-04-lote-quinta-17-folga-aberto-as-2105.png` |
| L10.2 | #883 — Atendente, na agenda da dona com evento do Google 10:00–11:00: 10:00 não é oferecido | **PROVADO EM TELA** — 10:00 e 10:30 fora da lista (contagem 0). Na `main`, a Atendente via os dois. `evidence/triagem-15set-l10/883-02-atendente-segunda-21-sem-10h.png`, `evidence/triagem-15set-l10/main-883-atendente-segunda-21-oferece-10h.png` |
| L10.2a | #883 — Atendente tenta "Outro horário" às 10:15 | **PROVADO EM TELA** — `422 agenda_horario_indisponivel`, frase legível acima do Confirmar, sem o título do evento. Na `main`: `201` e um compromisso nasce por cima do Google da dona. `evidence/triagem-15set-l10/883-02-atendente-encaixe-1015-recusado.png`, `evidence/triagem-15set-l10/main-883-atendente-encaixe-1015-marcado.png` |
| L10.2b | #883 — a dona recebe a mesma resposta | **PROVADO EM TELA** — 10:00 fora, encaixe 10:15 com o mesmo `422`. `evidence/triagem-15set-l10/883-03-dona-encaixe-1015-recusado.png` |
| L10.3 | #892 — nenhum título do Google da dona aparece nas telas de agenda da Atendente | **PROVADO EM TELA** (texto e HTML, visões Semana, Dia e Mês). Mas a grade dela também não desenha "Ocupado" e explica o bloco travado com "fora dos horários que você publicou". **Diagnóstico por API:** a REST entrega o título a qualquer membro da organização. `evidence/triagem-15set-l10/892-01-atendente-semana-20-26.png`, `evidence/triagem-15set-l10/892-03-atendente-grade-segunda-21-10h.png` |
| L10.4 | Regressão — encaixe livre como dona, e `/admin/meta` | **PROVADO EM TELA** — 11:15 → `201`, `user/ui`; `/admin/meta` `200` sem 5xx (aberta pela URL). `evidence/triagem-15set-l10/regr-01-dona-encaixe-1115-marcado.png`, `evidence/triagem-15set-l10/regr-02-admin-meta-carrega.png` |
| L10.5 | #883 — Google real (OAuth e sincronização), gerente, agente de IA | **NÃO MEDIDO** |

**Achados fora do lote, reportados e não consertados:** (1) para o papel `agent`,
`GET /api/v1/team` responde `403`: ao abrir a Agenda aparece "Você não tem
permissão para esta ação." e o painel diz que o compromisso é com "Você" enquanto
marca na agenda da dona — igual na `main`; (2) a semente da Agenda e `GET
/api/v1/agenda/agendamentos` ainda leem o Google pelo embed
`calendar_connections!inner`, que a RLS esconde da Atendente — a mesma causa do
#879 em leitores que o lote não tocou, e consertar é decidir o que ela pode ver
(#892).

---

## J17 — Trocar de organização, incluindo a que não foi configurada `[P0]`

**Por que P0:** o seletor de organização fica no topo de toda tela do produto e
é uma das ações mais banais do cabeçalho — e ela podia terminar num beco sem
saída. `app/app/layout.tsx:51` manda para `/onboarding` toda organização ativa
sem `onboarded_at`; o layout de `/app` sai inteiro da árvore e leva o
`TenantSwitcher` junto. Quem foi convidado para uma organização nova e trocou
para ver o que era **perdia o caminho de volta**: no wizard sobravam "Termos de
Uso", "Política de Privacidade" e um "Continuar" desabilitado — medido no
snapshot de uma falha do CI (run 33164258175), não deduzido. A saída real era
limpar os dados do site.

**Como o defeito apareceu, e por que ele estava escondido:** ele não foi
reportado por ninguém — saiu de uma `main` vermelha. Dois seeds
(`seed-e2e-funis` e `seed-e2e-duas-organizacoes`) inseriam em `organizations`
com o mesmo slug e colunas diferentes, e quem rodasse primeiro vencia. Com a org
de teste chegando sem `onboarded_at`, `agenda-escopo-da-organizacao` reprovava
com `element(s) not found` no seletor. O conserto do harness devolveu o CI ao
verde; o defeito de produto que ele expôs sobrevive a esse conserto, e é o que
esta jornada prende.

| # | Caso | Resultado |
|---|---|---|
| J17.1 | Trocar para uma organização não configurada leva ao wizard — o destino está certo, a organização não foi configurada mesmo | **PASS** — `troca-de-organizacao-tem-volta.spec.ts` |
| J17.2 | O seletor de organização **não** sobrevive ao redirect (é a razão de o wizard precisar de saída própria) | **PASS** — mesma spec, `toHaveCount(0)` |
| J17.3 | O wizard oferece o caminho de volta, e voltar traz para a organização de ANTES (conferido pelo nome, não por "saiu de lá") | **PASS** — mesma spec. Evidência: `evidence/onboarding/troca-de-org-tem-volta.png` |
| J17.4 | Sem outra organização, o controle não existe — prometer ação vazia é o controle decorativo | **PASS** — `tests/unit/onboarding-tem-saida.test.tsx` |
| J17.5 | Trocar **navega**: `setActiveOrg` revalida `/app`, não `/onboarding`, e sem o `replace` o clique pareceria não fazer nada | **PASS** — mesma unit |
| J17.6 | Dois seeds não criam a mesma organização (a classe, não a instância) | **PASS** — `tests/unit/seeds-nao-disputam-organizacao.test.ts`, com controle positivo contra a regex cegar |

**As asserções foram provadas vermelhas antes:**

| Sabotagem | Previsão | Medido |
|---|---|---|
| O layout volta a não montar a saída (o estado de antes) | J17.3 vermelho, `agenda-escopo` verde ao lado | **exatamente isso** — a cerca discrimina, não reage a qualquer estrago |
| A saída nunca renderiza | 3 unit vermelhos | **3** |
| Troca sem navegar | 1 unit vermelho | **1** |
| O slug compartilhado volta ao seed | o gate de seeds reprova nomeando os dois arquivos | **reprovou**, com `e2e-segunda-org ← seed-e2e-duas-organizacoes.ts + seed-e2e-funis.ts` |
| Seed antigo restaurado (`git show HEAD~1`) e re-semeado | `agenda-escopo` reprova como no CI | **reprovou** com `não terminou` + `element(s) not found`, literal |
## J18 — O follow-up anda em hospedagem sem agendador `[P0]`

**Por que P0:** para quem **não tem** o `scheduler` da VPS — o plano gratuito da
Vercel é o caso comum, e é o cenário inteiro do runbook
[`vercel-hobby-relogio.md`](../runbooks/vercel-hobby-relogio.md) — o relógio
externo não é conveniência: é o **único** motor do follow-up. E a falha dele é
silenciosa: os follow-ups não andam, ninguém recebe erro, e a instalação parece
saudável.

**O que existia media TEXTO.** `tests/unit/relogio-hobby-workflow.test.ts`
confere que o `.yml` cita o caminho do tick, a variável e o `exit 1` — ancora o
contrato do arquivo, não prova que uma batida faz alguma coisa. Nenhum teste, em
lugar nenhum, chegava a bater na rota. Era o item 2 da issue #366.

**O emissor é externo de propósito.** `execFileSync("curl", …)` — outro
processo, sem contexto de browser, sem cookie: é literalmente o comando que
`comandoCurlDoRelogio()` gera e que o runbook manda colar no cron-job.org.
`page.request` compartilharia o contexto do teste e provaria menos, já que a
rota está em `PUBLIC_PATHS` justamente porque quem a chama não tem sessão.

Spec: `tests/e2e/relogio-http-cron-externo.spec.ts` (`SPECS_PARTE_1`).

| # | Caso | Expectativa | Resultado |
|---|------|-------------|-----------|
| J18.1 | Segredo errado é recusado | 403 **e** o enrollment não se move | PASS |
| J18.2 | 1ª batida executa o `wait` | agenda a espera para o futuro, `steps_taken` sobe | PASS |
| J18.3 | 2ª batida, vencido o prazo, avança | `current_node_id` chega ao nó final | PASS |

**Duas batidas, e não uma — medido.** A primeira versão do caso esperava avanço
numa batida só, e o run devolveu `{claimed:1, advanced:0, scheduled:1}`: um
enrollment vencido *parado* num nó `wait` significa "chegou a hora de EXECUTAR o
wait", e executar um wait é **agendar** a espera. O avanço só vem na batida
depois do prazo — que é exatamente o que um cron externo faz, batendo de poucos
em poucos minutos. O relógio do fixture é adiantado entre as duas porque o
mínimo do `wait` é 5 min por regra de produto (`graph-schema.ts` recusa
`duration_ms` abaixo de `300000`; com `1` o tick devolve `failed: 1`).

**Sabotado, com a previsão declarada antes de rodar:**

    auth aceita qualquer segredo   -> caso 1 vermelho, casos 2/3 verdes
    tick responde 200 e não acha
      o que avançar (claim vazio)  -> caso 1 verde, casos 2/3 vermelhos
    restaurado                     -> 2 de 2

**NÃO COBERTO, declarado:** o `.github/workflows/relogio.yml` em si — ele nasce
desligado (`RELOGIO_LIGADO`) e quem o exercitaria é o Actions de um fork, não
este job. O que está provado é que **a batida faz efeito**; que o agendador do
GitHub dispara no horário é do GitHub.

---

## J20 — A IA só atende quem tem origem elegível (gate opt-in por canal) `[P0]`

**Por que P0:** achado pelo dono do produto num número que é também o WhatsApp
pessoal/comercial dele — a IA respondeu automaticamente para cliente atual, dono
de incorporadora, contato pessoal, fornecedor e conversa antiga. O
DeskcommCRM responde `allow by default` (publicou agente para a sessão → atende
todo inbound); num número compartilhado com gente isso é a IA assumindo conversa
que não era dela.

**Contexto do código:** gate OPT-IN por canal —
`channel_sessions.metadata.ai_gate = 'allowlist'` (ausente / `'open'` =
comportamento de hoje). Com o gate, a IA só responde quando
`contacts.ai_authorized_at` está setado (por uma origem elegível) e dentro da
janela `AI_ALLOWLIST_TTL_DAYS`. A decisão é `lib/ai/elegibilidade/gate.ts`
(pura), consultada pelo drain (`lib/agent-engine/edge/crm/drain.ts`, decide
enfileirar) e pelo turno (`lib/agent-engine/agent/inbound-turn.ts`, decide
rodar). Origens que autorizam: webhook do Respondi
(`app/api/v1/webhooks/in/[token]`), match de campanha na ingestão
(`lib/channels/pos-entrada.ts` × `organizations.settings.campanhas_whatsapp`),
ação `send_ai_message`, retomada manual (`lib/escalacao/retomada.ts`).

| # | Caso | Expectativa | Cobertura |
|---|---|---|---|
| J20.1 | Cliente atual manda "boa noite" (gate allowlist, contato não autorizado) | IA NÃO responde; conversa fica humana | **UNIT** — `gate.test.ts` "teste 1/3/4/9", `drain.test.ts` "gate allowlist + contato NÃO autorizado" |
| J20.2 | Cliente atual com conversa aberta, não autorizado | IA NÃO responde (estado da conversa não pesa) | **UNIT** — `gate.test.ts` "teste 2" |
| J20.3 | Contato pessoal manda mensagem | IA NÃO responde | **UNIT** — coberto por J20.1 (mesma regra) |
| J20.4 | Fornecedor manda proposta comercial | IA NÃO responde automaticamente | **UNIT** — coberto por J20.1 |
| J20.5 | Conversa antiga de 3 dias; publicar agente | publicar NÃO dispara nada (`ai_agent.published` não tem consumidor) + o drain pula evento superado por inbound mais recente | **UNIT** — `drain.test.ts` "evento superado por inbound mais recente"; **CÓDIGO** — grep: zero consumidor de `ai_agent.published` |
| J20.6 | Nova submissão Respondi → o contato fica elegível | IA pode responder o retorno do lead | **UNIT** — webhook seta `ai_authorized_reason='respondi:<form>:<sub>'`; **E2E** — `tests/e2e/j20-elegibilidade-respondi.spec.ts` (submissão real na URL da fonte → `ai_authorized_at` carimbado → o retorno pelo WhatsApp gera `job_queue` `inbound_turn`; CONTROLE: número sem Respondi no mesmo canal → evento `done` sem job) |
| J20.7 | Segundo turno do Respondi (dias depois, conversa viva) | IA continua atendendo (keep-alive renova o carimbo) | **UNIT** — `gate.test.ts` "teste 6/7"; keep-alive em `inbound-turn.ts` |
| J20.8 | Nova mensagem de campanha com identificador autorizado | IA pode assumir | **UNIT** — `campanha.test.ts` "teste 8" |
| J20.9 | Nova mensagem genérica "oi" | IA NÃO responde | **UNIT** — `campanha.test.ts` "teste 9" + `gate.test.ts` |
| J20.10 | Conversa marcada human_only (`force_human`) | IA nunca responde até reativação explícita | **UNIT** — `gate.test.ts` "teste 10", `drain.test.ts` "force_human" |
| J20.11 | Follow-up em lead Respondi elegível | funciona | **CÓDIGO** — silence-sweep só barra quem o gate barra |
| J20.12 | Follow-up em cliente atual (não autorizado, gate allowlist) | NÃO enrola | **CÓDIGO** — `silence-sweep.ts` `loadSilentContacts` consulta a regra compartilhada e pula `!permitidoPeloGate`; **E2E** — `tests/e2e/j20-elegibilidade-followup.spec.ts` (fluxo de silêncio publicado pela API + cron real: silencioso autorizado → nasce `followup_enrollments`; silencioso NÃO autorizado, mesmo canal → nenhum enrollment) |
| J20.13 | Reinício do worker com backlog de eventos pending | zero disparos: cada evento cujo inbound já foi superado vira `done` sem job | **UNIT** — `drain.test.ts` "evento superado por inbound mais recente" |
| J20.14 | Submissão antiga (fora do TTL) | NÃO reativa a IA sozinha | **UNIT** — `gate.test.ts` "submissão antiga (fora da janela)", `drain.test.ts` "autorização EXPIRADA" |
| J20.15 | Org SEM versão de agente publicada (caminho legado `ai-response-worker`), gate allowlist, contato não autorizado | IA NÃO responde por este caminho tampouco | **UNIT** — `ai-response-worker-elegibilidade.test.ts` (skip `nao_elegivel_para_ia` antes de ler mensagem/agente; fail-closed em erro de leitura) |
| J20.16 | Follow-up de TEXTO FIXO drenado inline (`enviarTextoFixoPendente`, sem worker), contato não autorizado | NÃO envia; a inscrição encerra com "este número não está liberado…" e o job vira `done` — a MESMA decisão do worker (o gate do canal mora em `decidirEnvio`) | **UNIT** — `enviar-texto-fixo.test.ts` "canal não liberado" (+ fail-closed volta pra `pending`), `bloqueios-obrigatorios.test.ts` "liberação do número"; **INVARIANTE** — `followup-humano-ativo.test.ts` (allowlist via `conferirAntesDoEnvio`) |
| J20.17 | Cliente antigo irritado (gate allowlist, não autorizado) → worker de sentimento dispara `low_sentiment` | `triggerHandoff` NÃO dispara: sem "um humano vai te atender", sem mexer no estado da conversa | **UNIT** — `handoff-orchestrator-elegibilidade.test.ts` (`bloqueioPorAllowlist` e `conversa_silenciada` barram; fail-closed em erro) |
| J20.18 | Eu respondo o cliente à mão pelo meu WhatsApp numa conversa autorizada | IA para naquela conversa por um PRAZO (o ajuste da organização em Configurações › Distribuição de atendimento, de 5 min a 24 h; padrão 5 min = `PRAZO_DO_SILENCIO_MS`) renovado a cada nova fala humana, SEM apagar `ai_authorized_at`; volta sozinha quando o prazo vence, ou antes por "devolver ao automático" | **UNIT** — `atendimento-manual.test.ts` (as duas pontas do prazo medidas pelo motor real `decidirElegibilidade`, renovação, e o que NUNCA encurta: `'infinity'` do handoff formal e janela mais longa) + `waha-ingest-atendimento-manual.test.ts` (via `dispatchWahaEvent` real; eco do próprio envio NÃO pausa) + guarda de fonte no Zernio + fiação em `handoff-fernando-fiacao.test.ts`; **E2E** — `tests/e2e/j20-elegibilidade-atendimento-manual.spec.ts` (webhook `fromMe` genuíno → `bot_silenced_until` finito e futuro, nunca `'infinity'`, + rastro; `ai_authorized_at` intacto; 2ª mensagem RENOVA o prazo; tela mostra o selo; "devolver ao automático" solta a trava e a autorização continua) |
| J20.19 | Worker parado acorda com backlog; dois inbound antigos com o MESMO `sent_at` | a "última inbound" é a mais RECENTE (por `created_at`), nunca a de maior uuid — o evento antigo é pulado | **INVARIANTE** — `tests/invariants/drain-recencia-inbound.test.ts` (Postgres real) + `drain.test.ts` guarda a cláusula `coalesce(sent_at, created_at)` |
| J20.20 | Eu respondo pelo celular ou pela caixa de entrada e há um follow-up vivo na conversa | o próximo passo NÃO sai, por nenhum caminho (texto, modelo, IA, atalho do texto fixo); a sequência encerra com `outcome='handoff'` e o motivo legível no dossiê. Conversa atribuída a pessoa faz o mesmo; `handoff_policy='allow'` ("Seguir mesmo com a equipe atendendo") não encerra em gatilho nenhum: atribuição e resposta humana não contam, e com a IA pausada pela resposta da equipe o passo fixo (texto, modelo, mídia) sai e o de IA é pulado (`followup-fixo-segue-na-pausa-da-equipe.test.ts`); em gatilho que não é silêncio, só conta a resposta a algo da inscrição (contato falou depois do início, ou um passo já saiu); a resposta automática do WhatsApp Business (celular até 10 s depois do inbound) e o eco não removido do nosso envio não contam; o silêncio não reinscreve em laço quem foi encerrado por humano | **UNIT** — `bloqueios-obrigatorios.test.ts`, `followup-humano-ativo-no-turno.test.ts`, `enviar-texto-fixo.test.ts`, `silence-sweep-handoff.test.ts`; **INVARIANTE** — `tests/invariants/followup-humano-ativo.test.ts` (consulta real: celular/composer/IA, marco do inbound, da retomada e do início, etapa → proposta → passo, resposta automática, eco, outra conversa, outra organização; `allow` + atribuída e allowlist via `conferirAntesDoEnvio`); **E2E — pendente** (sem prova pela tela ainda) |
| J20.21 | Passo de texto fixo vence fora da janela, ou o contato respondeu num fluxo com "encerrar quando responder" | o atalho do texto fixo aplica a MESMA decisão do worker: adia para a abertura (janela da organização ou do número), encerra com `replied` | **UNIT** — `enviar-texto-fixo.test.ts` "a mesma decisão de envio do worker"; ordem do webhook em `kick-local-pipeline.test.ts` (reatividade real: cancel_on_reply já cancelado quando o texto roda; o "1" do menu continua dentro do piso); áudio/imagem como resposta em `engine-match-reply-inbound.test.ts`; **E2E — pendente** |
| J20.22 | Passo de IA com modelo de reserva; a IA foi barrada pelas regras ou falhou na última tentativa | o modelo sai pelas mesmas travas (seq 1000) e o dossiê diz "pelo modelo de reserva"; a IA que decidiu não escrever (ou agente pausado/assistido) NÃO dispara a reserva | **UNIT** — `followup-modelo-de-reserva.test.ts`; **INVARIANTE** — `followup-engine.test.ts` (o payload leva `fallback_template_id`); **E2E — pendente** |

**Sabotagem que confirma:** removendo o veto `sem_autorizacao` de
`decidirElegibilidade`, `gate.test.ts` e `drain.test.ts` reprovam; restaurado,
verde. Para J20.19: `order by id desc` sozinho elege a mensagem ANTIGA — o
próprio invariante prova isso na asserção de sanidade.

**Cobertura de caminhos de envio (R1 — nenhum atalho):** o gate
(`lib/ai/elegibilidade/gate.ts`, regra pura) é consultado por TODOS os produtores
de resposta automática: drain + turno do agent-engine (`consulta-pg.ts`),
`ai-response-worker` legado, `enviarTextoFixoPendente`, `runAgent` legado
(`lib/ai/runtime/agent.ts`), `triggerHandoff` e o worker de sentimento
(`consulta-supabase.ts`). `send_ai_message` é origem elegível (autoriza e então
envia). Todos fail-closed: erro de leitura da elegibilidade → não responde.

**E2E (ambiente fresco estilo VPS):** J20.6, J20.12 e J20.18 têm spec própria
(`tests/e2e/j20-elegibilidade-*.spec.ts`), rodando no job `e2e` do CI. Seed
compartilhado `scripts/seed-e2e-elegibilidade.ts` (canal com `ai_gate='allowlist'`
+ credencial validada + fonte de captação); helpers de SQL cru
`scripts/e2e-elegibilidade-helpers.ts` (roda 1 tick do `drainTick` real — a suíte
não sobe worker —, lê `job_queue`/`event_log`/`followup_enrollments`, semeia os
dois estados de partida do gate). A submissão do Respondi e as mensagens do WAHA
entram pelas rotas REAIS do app (`/api/v1/webhooks/in/:token`,
`/api/v1/webhooks/waha/:token`). O agente publicado é SETUP via helper porque
`POST /api/v1/ai/agents` exige role `admin`/MFA e o agente não é o que está sob
teste.

**Ajuste do prazo da J20.18 pela tela (2026-10-10):** gerente muda a pausa para 120 min em
Configurações › Distribuição de atendimento, salva, recarrega e vê 120; atendente leva 403 na rota.
Caso em `tests/e2e/distribuicao-atendimento.spec.ts`. **Escrito e ainda NÃO executado**: o Docker
da máquina caiu antes do build. A regra (padrão, faixa, renovação, nunca encurtar, os dois caminhos)
está em UNIT: `pausa-por-resposta-humana.test.ts`, `atendimento-manual.test.ts`,
`messages-handler-silencio-ia-apos-humano.test.ts` e `pausa-da-ia-rota.test.ts`.

**Modo de teste do canal (issue #573):** Conexões › Configurar acesso da IA
agora expõe pré-go-live por lista de telefones e abertura ao público com
confirmação. Novos canais nascem em teste com lista vazia; os anteriores
preservam o gate. O pré-go-live NÃO aceita autorizações por origem como
substitutas da lista. Contrato em [pre-go-live-whatsapp](../specs/pre-go-live-whatsapp.md).

| # | Caso | Expectativa | Cobertura |
|---|---|---|---|
| J20.20 | Cadastrar testadores antes do primeiro contato | Só o telefone listado é elegível, mesmo que outro contato tenha autorização por origem | `tests/invariants/pre-go-live-canal.test.ts`, `gate.test.ts`, `consulta-supabase.test.ts`, `drain.test.ts` |
| J20.21 | Administrador salva, recarrega, remove, abre e volta ao teste | Lista persistente por canal, lista vazia bloqueia todos, abrir exige confirmação | `tests/e2e/pre-go-live-whatsapp.spec.ts`, auth e banco reais, desktop e móvel |
| J20.22 | Fechar o canal durante geração da resposta | Sink não envia automaticamente; resposta humana continua permitida | `tests/unit/messages-handler-desfechos.test.ts` |
| J20.23 | Remover testador com resposta pendente de reenvio | Watchdog relê a lista e falha a mensagem sem alcançar o transporte; erro de leitura também não envia | `tests/invariants/agent-watchdog.test.ts` com banco e receiver HTTP reais; `session-reconciler.test.ts` |

**Dívida restante:** o editor de `campanhas_whatsapp` e a ativação do allowlist
POR ORIGEM continuam por script/SQL (`scripts/ativar-gate-elegibilidade-ia.ts`).
O painel não converte silenciosamente esse modo legado em teste ou aberto.

**Dívida no `campanhas_whatsapp`:** o campo `agent_id` de uma campanha é aceito
no schema mas **NÃO é roteado** — o match só torna o contato elegível
(`ai_authorized_reason = campanha:<id>`); quem assume o turno é sempre o
roteador / agente publicado da sessão. Encaminhar por campanha exige levar
`agent_id` no payload de `ai_agent.dispatch_requested` e o `resolve-turn-agent`
respeitá-lo. `label`/`segmento` são display-only (dependem da tela).

---

## J28 — Responder pergunta frequente sem gastar IA `[P1]`

Spec: `evalink-conta/docs/superpowers/specs/2026-10-03-respostas-prontas-antes-da-ia-design.md`.

- [ ] Gestor cadastra uma pergunta frequente; a tela diz se ela já é reconhecida (sem chave no CI: "não reconhecida" + "Calcular agora") — `tests/e2e/respostas-prontas.spec.ts` — spec escrita, ainda não rodada (roda no CI do PR)
- [ ] Liga a função e aperta o rigor; a escolha sobrevive ao recarregar — idem — spec escrita, ainda não rodada (roda no CI do PR)
- [ ] Desativa, reativa e marca como revisada — idem — spec escrita, ainda não rodada (roda no CI do PR)
- [ ] Atendente (agent) não chega à tela — idem — spec escrita, ainda não rodada (roda no CI do PR)
- [ ] O balão de uma resposta pronta diz "Resposta pronta", nunca "IA" — `tests/e2e/inbox-rotulo-de-origem.spec.ts` — spec escrita, ainda não rodada (roda no CI do PR)
- [x] Turno real contra Postgres: responde sem modelo; humano/opt-out vêm antes; embedding fora do ar → IA; anti-ban vetando → IA — `tests/invariants/resposta-pronta-no-turno.test.ts`
- [ ] Mensagem real pelo WhatsApp numa VPS com WAHA pareado: medido à mão no piloto (parte 4)
- [ ] Corpus com modelo real (Tarefa 3): ainda não feito, aguarda chave de API

## J29 — Painel do funil: os números do período, cada um com a sua régua `[P1]`

Desenho: `docs/superpowers/specs/2026-10-06-painel-do-funil-design.md`. Tela `/app/painel-do-funil`
(Análise, `manager`, porta no hub e no ⌘K).

- [x] Contas puras: coorte, as duas gramáticas de `stage_changed`, etapa arquivada fora, ganhos por moeda, agenda, custo/ROAS, recorte por dimensão — `tests/unit/painel-do-funil-agregacao.test.ts`
- [x] Investimento: conta pela regra da tela Meta Ads, estados sem zero falso — `tests/unit/painel-do-funil-investimento.test.ts`
- [x] Rota: papel, Zod, `organization_id` pelo efeito, truncado dentro do lote, sem PII, espanhol das mensagens — `tests/unit/painel-do-funil-rota.test.ts`
- [x] Porta no catálogo, com espanhol do rótulo — `tests/unit/painel-do-funil-navegacao.test.ts`
- [x] Componente montado (hook dublado, jsdom): texto de "não conectado" e "—" em custo/ROAS, réguas com os dois fusos, formulário que guarda as opções depois de um 422, campos do card do funil escolhido no formulário, Aplicar desligado sem campo/prefixo — `tests/unit/painel-do-funil-tela.test.tsx`. Não substitui a prova de tela abaixo: não passa pelo navegador nem pelo banco
- [ ] Prova de tela (Leads, Interagiram, Ganhos, Realizados, Faltas, comparecimento, "não conectado", recorte por campo do card) — `tests/e2e/painel-do-funil.spec.ts` — spec escrita e registrada em `SPECS_PARTE_4`, **NÃO MEDIDA localmente** (máquina sem o Supabase do CRM de pé e com carga alta); roda no CI do PR

## J30 — Biblioteca de mídias: subir, registrar o termo, revogar `[P1]`

Desenho: `docs/superpowers/specs/2026-10-06-biblioteca-de-midias-design.md`. Tela `/app/ai/midias`
(Agente de IA › Ensinar o agente, `manager`). Fatia 1: só cadastro; o envio vem nas fatias seguintes.

- [x] Gestor chega pela navegação (Ver tudo em IA › Biblioteca de mídias), cria vídeo sem pessoa, sobe o MP4 e o selo vira "Pronta" — `tests/e2e/biblioteca-de-midias.spec.ts`
- [x] Foto com pessoa fica "Sem termo"; preencher e salvar o termo a deixa "Pronta" — idem
- [x] Trocar o arquivo da variante A mantém "Pronta" e não cria cartão novo — idem
- [x] Revogar o termo (com confirmação) vira "Revogada"; apagar tira o cartão da lista — idem
- [ ] Envio pela API (`media_library_item_id` em `POST /api/v1/messages`, termo conferido na hora) — coberto por unit/invariante; prova com WAHA real e pela tela pendente (fatia 5)
- [ ] IA manda mídia (ferramenta `send_media` no turno) — coberto por invariante (agent-send-media-turn); prova com WAHA real pendente (fatia 5)
- [ ] Follow-up manda mídia (passo de mensagem com imagem ou vídeo; sem termo, vencida ou revogada = a sequência para + aviso na Central) — coberto por unit/invariante; prova com WAHA real pendente (fatia 5)
- Status: as quatro linhas passaram localmente (Playwright, banco fresco do `baseline.sql`, `next build` + `next start`, 3 testes em 12 s); evidência em `.superpowers/evidence/biblioteca-de-midias/`. Falta só o CI do PR

## J31 — A IA ficou sem crédito, ou a chave foi recusada: alguém fica sabendo `[P0]` (2026-10-12)

O caso de campo: em 11/10/2026 a conta da OpenAI de uma clínica ficou sem crédito às 18:51 e o assistente passou umas 15 horas sem responder, sem que ninguém fosse avisado. A falha só existia na tela IA › Execuções.

- `[P0]` Com o CRM aberto, o provedor passa a recusar por falta de crédito: a campainha do topo toca o som de pedido de pessoa e conta 1; a Central mostra UM aviso crítico que diz o que houve, desde quando, o que parou e o que fazer, e que ele se fecha sozinho.
- `[P0]` Limite de ritmo (o mesmo HTTP 429) não abre aviso.
- `[P0]` O crédito volta: a primeira chamada aceita fecha o aviso, que passa para a aba Resolvidos.

Spec: `tests/e2e/aviso-de-credito-do-provedor.spec.ts` (job e2e). O turno passa pelo seam de produção (`runModelCall`) contra o Postgres do Supabase local; o provedor é um servidor HTTP local com os corpos de erro da OpenAI. Executado em 2026-10-12 no build de produção, banco do `baseline.sql`: 1 passou. Evidência em `.superpowers/evidence/aviso-de-credito-do-provedor/`.

Não coberto pela tela: o push no celular (sem par de chaves VAPID no ambiente de teste; a regra é a mesma do som e tem teste em `tests/unit/push-dos-avisos.test.ts`), a chave recusada e o Jev (testes em `tests/unit/aviso-do-provedor.test.ts`).

## J36 — Recomeçar o radar, ocultar do Inbox, cor do funil e quem consultou o acervo `[P1]` (2026-10-16)

- `[P1]` O administrador recomeça o radar: a demanda que esfriou sai, a tela mostra "Radar recomeçado em dd/mm às hh:mm", a demanda VOLTA quando o paciente escreve de novo (mensagem gravada pelo caminho da ingestão), e Desfazer devolve tudo.
- `[P1]` O amigo do Instagram pessoal é ocultado pelo cabeçalho da conversa: sai da lista e o número da aba Todas cai em 1; aparece em Mais › Ocultos com o selo "Oculto do Inbox", e "Mostrar no Inbox" o traz de volta, com o número de antes.
- `[P1]` A cor do funil, escolhida no menu ⋯ da lista de Funis, pinta a linha (barra e fundo, medidos por `getComputedStyle`), o ponto do quadro e o cabeçalho em Configurações › Funis, onde "Sem cor" a tira e a linha volta a ser a de antes.
- `[P1]` O cartão do acervo diz qual assistente consultou nos últimos 30 dias e quando, lido pelo PostgREST real (a consulta antiga era recusada por ele).

Spec: `tests/e2e/radar-ocultos-cor-acervo.spec.ts` (parte 1 do job e2e). Executado em 2026-10-16 no build de produção, banco do `baseline.sql`: 4 passaram. As mesmas quatro telas rodaram no Safari 26.6 real (safaridriver), tema escuro, com medidas: diálogos com 218 e 294 px de altura, seletor de cor com 81 px, selo com 16 px. Evidência em `.superpowers/evidence/radar-ocultos-cor-acervo/`.

Achados e corrigidos: o selo "Oculto do Inbox" quebrava em três linhas no cabeçalho apertado (66 px no Chrome e no Safari, em 1280 px); agora fica numa linha (16 px), e a spec mede. E `filtro-por-marcador-pela-tela.spec.ts` deixava vivo o funil que cria (`crm_leads.pipeline_id` é RESTRICT e os cards ficavam), na posição 1000 do funil padrão: empatados, a lista de Funis os devolvia em qualquer ordem e `importar-leads-planilha` importava no funil errado.

O selo "Janela 23h 59m" do mesmo cabeçalho, que quebrava em duas ou três linhas e vazava da pílula, foi consertado em J37.

Não coberto pela tela: ocultar pela ficha do contato e pela barra de lote (testes de componente), e a IA, o follow-up e o card do funil que pulam o contato oculto (invariantes em `tests/invariants/ocultar-contato-do-inbox.test.ts` e testes de unidade).

## J37 — Inbox: aparência por pessoa, ações sob demanda e topo mais limpo `[P1]` (2026-10-17)

- `[P1]` Quem atende escolhe o fundo da conversa e a cor dos balões (os seus e os do cliente) pelo botão "Aparência da conversa"; vale na hora e segue a pessoa para OUTRO computador (outro contexto de browser, tema escuro: o balão azul vira o tom escuro, medido por `getComputedStyle`). Mora em `user_metadata.aparencia_conversa`, sem tabela nova.
- `[P1]` O cabeçalho da conversa mostra fixos só nome, telefone e quem responde (mais o selo da janela). As ações aparecem com o mouse, com o foco, ou pelo botão "Ações da conversa" (a porta do toque e do teclado, que fixa a faixa); Escape fecha e devolve o foco. Fixada, a faixa continua aberta depois de Assumir/Fechar, quando o cabeçalho remonta.
- `[P1]` "Assistência do agente" (Sugerir resposta, Responder, Nota interna) recolhida, aberta pelo botão de faísca ao lado do emoji; em Nota interna ou com sugestão para revisar ela fica presa aberta.
- `[P1]` O selo "Janela 23h 59m" numa linha só (16 px), cabeçalho com no máximo 88 px, nenhum transbordo horizontal, nada vazando da coluna da lista e abas com a mesma altura, em 1280, 1440 e 390 px, claro e escuro. O placeholder do campo de mensagem também numa linha em 390 px (medido pelo `scrollHeight` do campo vazio).

Spec: `tests/e2e/inbox-aparencia-e-acoes-sob-demanda.spec.ts` (parte 4 do job e2e). Executado em 2026-10-17 no build de produção, banco recém-criado do `baseline.sql`: 9 passaram. As mesmas telas rodaram no Safari 26.6 real (safaridriver), 1280/1440/390, claro e escuro: cabeçalho com 63 px, selo com 16 px e uma linha, zero transbordo, abas com 32 px, faixa de ações e faixa do composer abrindo pelo botão. Evidência em `.superpowers/evidence/inbox-visual/` (Safari em `safari-*.png` e `safari-medidas.json`).

Achado e corrigido nesta rodada: com o botão de faísca, em 390 px o campo de mensagem ficou com 142 px e "Escreva uma mensagem…" quebrava em duas linhas cortadas; agora trunca com reticências. E `encerramento-atendimento.spec.ts` procurava o botão de ações só em português depois de trocar o idioma para espanhol.

Não coberto pela tela: o toque de verdade (o celular foi emulado por largura; o botão explícito é o mesmo que o teclado usa) e a falha de gravação da aparência (a tela volta à escolha anterior e avisa; coberto em teste de componente).

## J38 — O WhatsApp conectado e surdo é reiniciado até voltar, e o dono fica sabendo no celular `[P0]` (2026-10-17)

O caso de campo: em outubro de 2026 o número da clínica oscilou a madrugada inteira e amanheceu `WORKING` sem receber. O vigia reiniciou uma vez, abriu o aviso na Central às 09:45 e parou; ninguém abriu a Central, e o número ficou ~15 h sem receber. Um reinício à mão (`POST /api/sessions/{nome}/restart`) curou na hora, sem QR, e o que os pacientes mandaram no intervalo não voltou.

- `[P0]` Conexão `WORKING`, 45 min sem entrada depois de uma queda: o CRM reinicia pelo reinício nativo, e 2 min depois a Central e o celular dizem "reiniciou às HH:MM".
- `[P0]` Mais 45 min sem entrada: reinicia de novo (teto padrão 2 a cada 6 h); sem tentativa sobrando, aviso crítico "continua sem receber" com o que fazer primeiro, uma vez.
- `[P0]` Entrou mensagem: aviso "voltou a receber" com o intervalo a conferir no celular, e os avisos abertos da sessão fecham.
- `[P0]` Não reinicia com alguém conectando o número, com atualização pela tela em andamento, fora de `WORKING`, nem em dobro com duas rodadas simultâneas.

Coberto por `lib/channels/vigia-de-surdez.test.ts`, `tests/unit/channel-health-vigia-de-surdez.test.ts`, `tests/unit/push-dos-avisos.test.ts` e `lib/waha/client.test.ts`. A trava (`metadata->vigia_surdez->>versao` no filtro do UPDATE) foi exercitada contra um PostgREST v16.4 real: com duas gravações simultâneas, uma pega a linha e a outra recebe vazio.

Não executado: a jornada pela tela e o push num celular de verdade, e o reinício nativo contra um WAHA real (só o caminho manual, em produção, provou que ele cura).

## J39 — Marcar consulta para quem só tem o nome do WhatsApp `[P0]` (2026-10-23)

O caso de campo: em 23/10/2026 o dono não conseguiu iniciar um atendimento no Prontuário, que recusa (de propósito) abrir prontuário sem o nome completo no cadastro do CRM. Havia 802 contatos sem nome no cadastro, 761 só com o nome do WhatsApp, e 8 deles com consulta marcada.

- `[P0]` No "Novo agendamento", o paciente só com o nome do WhatsApp ganha o campo "Nome completo do paciente", já preenchido com ele; uma palavra só não libera o Confirmar e o rodapé diz por quê; ao confirmar, o `PATCH /api/v1/contacts/[id]` (auditado como `contact.updated`, com o nome antes e depois) vem ANTES do `POST /api/v1/agenda/agendamentos`.
- `[P0]` O compromisso que a IA marca para quem não tem nome completo não é barrado: aparece na grade com o sinal de atenção, e o painel dele completa o nome; depois de salvar, o painel e a grade param de avisar.
- `[P1]` Quem tem nome completo não vê campo nenhum, e "Compromisso pessoal, sem cliente" continua igual.

Spec: `tests/e2e/agenda-nome-completo.spec.ts` (parte 5 do job e2e). Testes de componente e da régua em `tests/unit/agenda-nome-completo-do-paciente.test.tsx`.

Não executado em tela local nesta rodada: a prova pela tela é o `e2e` do CI (as portas do Supabase local estavam ocupadas por outras sessões). Não coberto: o caminho da IA pedindo o nome na conversa (a ferramenta de marcação não mudou).

## J43 — Excluir um contato duplicado que tem compromisso `[P1]` (2026-11-13)

O caso de campo: em 13/11/2026 a recepção tentou excluir um contato duplicado e recebeu "Este contato tem 1 compromisso na Agenda". O único compromisso estava cancelado e excluído (invisível na Agenda), e o botão "Abrir Agenda" do aviso não respondia: o toast saía atrás do diálogo modal. Foi preciso apagar por SQL.

- `[P1]` Contato só com compromissos já excluídos na Agenda: "Excluir" tira a ficha, o histórico e esses compromissos numa transação (migration 0413); a auditoria `contact.deleted` traz `compromissos_excluidos_apagados` e os ids.
- `[P1]` Contato com compromisso visível (qualquer situação): o diálogo continua aberto, troca para "Não é possível excluir este contato", diz quantos e em que situação ("2 compromissos na Agenda (1 confirmado, 1 realizado)"), sugere "Juntar com outra ficha" e mostra "Abrir ficha" e "Abrir Agenda" (com um só compromisso, a Agenda abre nele).
- `[P1]` Compromisso excluído que ainda não saiu do Google Agenda: bloqueia e diz para tentar de novo em alguns minutos.

Provas: `tests/unit/contato-delete.test.ts` (handler), `tests/unit/contato-delete-409-chega-a-tela.test.ts` (rota e frases), `components/contacts/ContactsTable.test.tsx` (diálogo) e `tests/invariants/excluir-contato-com-compromisso-excluido.test.ts` (função no Postgres, com a sessão de um gerente).

Não executado em tela local nesta rodada (ambiente fresco + Safari): fica para a prova antes do deploy.

## J48 — Aprender a usar o CRM pelo Guia, dentro do próprio CRM `[P1]` (2026-12-09)

Página estática em `/app/guia` (só leitura, sem banco nem API), aberta pelo cartão **Minha conta** no rodapé do menu. Conteúdo em `app/app/guia/conteudo-pt.ts` e `conteudo-es.ts`; a página escolhe pelo idioma do usuário.

- `[P1]` Todo papel abre o guia, inclusive Somente leitura, e a interface simplificada não o esconde (`PORTAS_ESSENCIAIS`). Prova: `tests/unit/menu-por-tarefa.test.ts`, `tests/unit/interface-por-vinculo.test.ts`.
- `[P1]` Capítulos em lista no topo, conteúdo embaixo; passos em sanfona, um aberto por vez. O capítulo vai no endereço (`?cap=`), então o link de um capítulo pode ser mandado a quem está aprendendo.
- `[P1]` Todo **rótulo** citado existe no código, e o espanhol cita o rótulo que a tela em espanhol mostra. Prova: `tests/unit/guia-do-crm.test.ts` (mutação conferida: trocar um rótulo reprova).
- `[P1]` 375 px: a página não rola na horizontal (a lista de capítulos rola dentro dela); capítulos e passos com 44 px de altura. Medido com Playwright sobre a página renderizada em HTML estático com o CSS do build (`.superpowers/evidence/guia/medidas.json`).

Não executado em ambiente fresco estilo VPS nem no Safari: a evidência é a página renderizada fora da casca (sem menu lateral). Fica para a prova antes do deploy: abrir pelo cartão Minha conta, trocar de capítulo e abrir um passo, em português e em espanhol.

## J7 — Exploração completa `[P2]`

Andar por TODAS as rotas navegáveis logado como admin e como agent: settings, contacts,
LGPD anonymize, /admin (platform), error pages (403/503/not-found), estados vazios.
Critério: nenhuma tela quebra, nenhum stack trace, nenhum texto de erro cru.

---

## Achados do mapeamento (pré-execução) — candidatos a correção

| ID | Achado | Origem | Severidade |
|----|--------|--------|-----------|
| M1 | `supabase/config.toml` trava `major_version = 15`, mas `baseline.sql` exige PG17 (`GRANT MAINTAIN`) — contribuidor open-source não sobe ambiente local | reproduzido | Alta (DX) |
| M2 | Trilha manual do `docs/deploy-selfhost/README.md` não configura o cron do drain → automações mortas em silêncio | explorer webhooks | Alta |
| M3 | ~~README self-host aponta repo/imagem `deskcommcrm/*`; kit usa `melgarafael/*`~~ **CORRIGIDO 2026-08-13** — era um `git clone` de uma org que não existe (404) em `docs/deploy-selfhost/README.md:26`. Uma consultoria externa leu essa string e concluiu que o compose apontava para uma org desvinculada; o compose sempre apontou para `melgarafael`. | explorer webhooks | — |
| M4 | `INVITE_TOKEN_SECRET` ausente → fallback `"dev-fallback"` → convite forjável em VPS mal configurada | explorer CRM/time | Alta (segurança) |
| M5 | AI Gateway key ausente → bot mudo sem NENHUM feedback na UI | explorer IA | Média |
| M6 | Knowledge sources: botões de upload/configurar são stubs "Em breve" | explorer IA | Média |
| M7 | Enviar mensagem com canal não-WORKING fica `queued` silencioso | explorer WhatsApp | Média |
| M8 | Kanban: colisão de fractional index aborta drag sem feedback | explorer CRM | Baixa |
| M9 | Toasts com códigos crus (`db_error`, `invalid_input`) no onboarding | explorer onboarding | Baixa |
| M10 | Onboarding: pular WhatsApp redirecionava hardcoded pro connect-nuvemshop (step oculto quando Nuvemshop off) | execução J1.6 | Alta (travava wizard) |
| M11 | Onboarding: convite sem Resend redirecionava em silêncio, sem dar o accept_url | execução J1.8 | Alta |
| M12 | MFA gate: revalidação do Server Action desmontava o modal e o usuário nunca via os recovery codes | execução J1.10 | Crítica |

## Ordem de execução

1. **Fase A `[P0]` primeira impressão:** J1 completo → J2.1-2.2/2.5-2.6 → J5.1-5.2 → J6.1-6.3.
2. **Fase B rotina:** J4, J5.3-5.9, J6.4-6.9, J3.1-3.3.
3. **Fase C IA viva + WhatsApp real:** J3.4-3.9, J2.3-2.4 (com Rafael no QR).
4. **Fase D exploração:** J7 + edge cases restantes.

## Bugs corrigidos nesta rodada de QA

| Bug | Arquivo | Correção |
|-----|---------|----------|
| M10 | `app/actions/onboarding/skipWhatsapp.ts` | `skipWhatsapp`/`markWhatsappConfigured` redirecionam pro roteador `/onboarding`, não pro step fixo |
| M11 | `app/actions/onboarding/sendOnboardingInvites.ts` + `invite-team/_form.tsx` | retorna `undelivered[]` com accept_url; UI mostra links copiáveis quando email falha |
| M12 | `components/auth/MfaEnrollGate.tsx` + `app/app/layout.tsx` | gate latcha a decisão client-side; revalidação não derruba mais a tela de recovery codes |

---

# Sessão 2026-07-29/30 — instalação do zero na VPS + jornada completa

Ambiente: VPS HostGator (143.95.209.17), domínio `test-crm.vidagamificada.com.br`,
projeto Supabase **novo e virgem** (0 tabelas / 0 usuários / 0 buckets antes de cada
instalação), cache de build do Docker zerado (a VPS realmente compila o worker),
imagem `ghcr.io/melgarafael/deskcommcrm:latest` — a mesma que o comprador recebe.

Duas instalações completas do zero: a primeira para achar defeitos, a segunda
(após todas as correções publicadas na `main`) como prova. Entre elas, o banco
voltou ao estado virgem — correção não foi validada em cima de instalação remendada.

Nome da organização na instalação final: **"Loja do João QA"** — de propósito com
espaço e acento, que era o gatilho do defeito #6.

## Defeitos encontrados e corrigidos

| # | Onde | Defeito | Como foi provado |
|---|---|---|---|
| 1 | `install.sh` | Morria em **silêncio** (exit 2) com connection string errada: o `psql` falhava dentro de `$( )` sob `set -e`+`pipefail` e o `2>/dev/null` engolia a causa | reproduzido colando a senha sem URL-encoding; log terminava num aviso amarelo e o prompt voltava |
| 2 | `install.sh` | Nenhuma validação de URL/anon/service_role/connection string | validadores novos + `test-validators.sh` (19 casos, cada rejeição assere o MOTIVO) |
| 3 | `install.sh` | Impossível corrigir uma resposta errada | `voltar` em qualquer pergunta + tela de conferência editável por número |
| 4 | `install.sh` | `OPENAI_API_KEY` nunca perguntada → RAG e transcrição de áudio desligados em silêncio | `lib/env.ts:181` consome a variável; o `.env` gerado não a tinha |
| 5 | `README` | Nenhum comando de instalação de VPS; o único bloco era o Quickstart de dev | leitura do README publicado |
| 6 | `_common.sh` | Nome com espaço quebrava **os 4 scripts de socorro** (`.env` lido com `source`) | `reset-mfa/reset-password/healthcheck/backup` morriam com `QA: command not found`; após o conserto, exit 0 com o **mesmo** `.env` |
| 7 | `install.sh` | `SENTRY_DSN` documentado mas nunca escrito no `.env`; telemetria sem aviso | grep no `.env` gerado |
| 8 | onboarding WhatsApp | QR expirado = beco sem saída apontando `http://localhost:3030` (inexistente numa VPS), sem retry | sessão foi a `FAILED` ("QR refs attempts ended") e a tela ofereceu só "Pular"/"Já configurei" |
| 9 | `Stepper` | Congelado no passo 1 nas 6 telas: lia `x-pathname`, header que **nada** no projeto escreve (não existe middleware) | após o conserto: `1 Boas-vindas → 2 WhatsApp → 4 IA → 5 Time → 6 Concluído` |
| 10 | 3 formulários de lead | `249.90` gravava **2.499.000 centavos** (R$ 24.990,00), sem aviso | `value_cents` no banco; parser único em `lib/money.ts` + eco na tela |
| 11 | onboarding IA | Agente criado **nunca responderia** (sem versão publicada) e a lista dizia "Publicado" | o JOIN que os dois runtimes usam devolvia 0 linhas; hoje devolve o agente |
| 12 | seed do funil | Etapas "Em separacao" e "Pos-venda" sem acento no quadro principal | migration 0092 + apêndice do baseline |
| 13 | `update.sh` | Atualização interrompida após o `git pull` prendia o CRM na imagem antiga **para sempre** ("já está na versão mais recente") | digest local `273079c8` ≠ remoto `bb402c13` com o git em dia |
| 14 | API Tokens | Impossível emitir token que use **MCP**: faltavam `mcp:read`/`mcp:write`/`role:manager` no catálogo da tela | toda tool respondia "Token missing required scope 'mcp:read'"; hoje token criado pela tela chama as tools |
| 15 | `lib/mcp/audit.ts` | **Nenhuma** ação via MCP era auditada: nome da tool ia para `resource_id` (uuid) e id do token para `actor_user_id` (FK) | log do contêiner + `select count(*) where action='mcp.tool_called'` = 0; hoje grava |
| 16 | `lib/audit/index.ts` | Falha de audit só fazia `console.error` — foi o que manteve #15 invisível | doutrina exige alerta no Sentry |
| 17 | crons de follow-up/snooze | **95% do audit log** era batida de cron vazia (1.175 de 1.236 linhas em ~9h paradas) numa tabela append-only com retenção de 5 anos | contagem por `action` |

## Jornadas exercitadas (instalação final, virgem)

| Jornada | Resultado |
|---|---|
| Instalação `install.sh` do zero, 3 erros propositais + `voltar` + correção pela tela | PASS — cada erro barrado com motivo e receita |
| Instalação limpa do zero (respostas certas) | PASS — ~6 min, exit 0, 7 contêineres, 94 tabelas, 8 modelos de IA, SSL válido |
| Scripts do kit com nome acentuado e com espaço | PASS |
| Login + onboarding 6 passos + MFA (TOTP) | PASS — zero erro de console/HTTP na jornada inteira |
| Varredura de 33 telas autenticadas | PASS — todas com conteúdo, sem 4xx/5xx nem erro de JS |
| Criar lead pela tela, ver no quadro e no banco | PASS |
| Captação por webhook → lead + contato + `event_log` drenado pelo cron | PASS |
| Criar fluxo de follow-up e tentar publicar incompleto | PASS — publicação **recusada** com os nós inalcançáveis destacados |
| MCP: `tools/list` (16 tools), leitura, escrita, RBAC por papel | PASS |
| Auditoria das ações MCP | PASS (após #15/#16) |
| `update.sh` com imagem atrasada | PASS (após #13) |
| **Conectar WhatsApp por QR code** | **PENDENTE** — depende de escanear com o celular do dono |

## Aberto para decisão do dono

- `channel_session.status_changed` é emitido por trigger e **não tem consumidor**
  (anti-pattern nº 3 do `CLAUDE.md`): as linhas ficam `pending` para sempre. Ou
  alguém passa a escutar, ou o trigger sai. Não inventei consumidor.
- Tela de Conexões diz "1 número conectado" mesmo com o número **caído** (conta
  sessões, não conectados).
- ~~O autenticador registra o nome fixo "DeskcommCRM", ignorando o `APP_NAME` que o
  instalador vende como marca de toda a interface.~~ **RESOLVIDO em 2026-08-14** — virou o
  caso `M4` da jornada de marca própria (no fim deste arquivo). E a justificativa que estava
  aqui era **falsa em duas metades**: o problema não era "o nome fixo aparece no celular do
  usuário", porque o `friendlyName` **não entra na URI `otpauth://`** (medido contra GoTrue
  v2.188.1, e nenhuma tela do produto renderiza `friendly_name`). O campo que de fato grava no
  aparelho é o `issuer`, que simplesmente **não era passado**. Este item ficou aqui semanas
  descrevendo o defeito certo pelo mecanismo errado — e, enquanto isso, a mesma coisa constava
  como dívida da fase 4 na guarda de marca. O mesmo defeito com duas biografias é como uma
  correção acaba consertando a metade que não importa.
- `CLAUDE.md` documenta bearer `tok_...`; o token real nasce com prefixo `dsk_`.

## Segurança — achados após conectar o WhatsApp real (2026-07-30)

| # | Defeito | Como foi provado | Correção |
|---|---|---|---|
| 18 | 🔴 **Webhook do WAHA aceitava qualquer um.** `POST /api/v1/webhooks/waha` sem assinatura e com HMAC de zeros → `200 {"accepted":true}`, mensagem gravada no banco, contato criado e **o agente respondeu para o número escolhido pelo atacante** | `curl` de fora, e `select` no banco mostrando `external_id` "falso"/"falso2" | fail-closed em `lib/waha/webhook-auth.ts` (as duas rotas) + Caddy deixa de publicar a rota global |
| 18b | 🔴 Causa: **fail-open por construção** — `hmacSkipped = true` quando o segredo não podia ser obtido. E as duas rotas que criam sessão gravam `webhook_secret_encrypted: Buffer.from([0])`, então era o estado **permanente** de toda instalação | leitura das duas rotas + `WAHA_HMAC_SECRET` ausente de `lib/env.ts` | segredo declarado no env; sem segredo para conferir, assinatura presente é rejeitada |
| 18c | 🟠 **O log mentia sobre a própria verificação**: `valid_signature: validSignature \|\| hmacSkipped` gravava "assinatura válida" em evento sem assinatura nenhuma | todos os eventos reais no banco com `valid_signature = t` e `signature_header` nulo | grava a verdade; hoje `f` com header nulo |
| 18d | 🟡 Auditoria da rejeição usava `nuvemshop.webhook_invalid_signature` para evento do WAHA | leitura do código | usa `webhook.hmac_invalid`, que já existia |
| 19 | 🟠 **A regra de bloqueio no Caddy não valia**: fora de um bloco `route`, o Caddy reordena e `respond` vem depois de `reverse_proxy` — o catch-all atendia primeiro | após o deploy, o POST sem assinatura ainda respondia 200 | `route { }` para valer a ordem escrita |
| 20 | 🔴 **Mudança no Caddyfile nunca chegava em quem já instalou.** Bind mount de um arquivo fica preso ao inode; `git pull` cria inode novo e o contêiner segue lendo o antigo | inode 3283869 no host x 3271833 no contêiner, com conteúdo velho, depois de um `update.sh` que disse "concluída" | `update.sh` recria o contêiner do proxy |

**Nota de método:** medi o que o WAHA realmente envia **antes** de escrever o conserto. Os eventos reais chegavam **sem assinatura** — na época li isso como "2026.7.2 CORE não assina", mas a medição de 2026-10-04 mostrou a causa real: o compose entregava `WHATSAPP_HOOK_HMAC`, nome que não existe na doc do WAHA (o certo é `WHATSAPP_HOOK_HMAC_KEY`), então ele ignorava e nunca assinava. O único evento com header no log era a minha própria injeção. Passar a exigir assinatura por padrão derrubaria a ingestão de mensagens de todo mundo: por isso a defesa padrão é de rede, e a exigência de assinatura fica atrás de `WAHA_WEBHOOK_REQUIRE_SIGNATURE` para quem tem o WAHA assinando.

**Efeito colateral no mundo real, registrado:** ao conectar o WhatsApp **pessoal** do dono, o agente começou a responder contatos reais (4 respostas automáticas para 2 pessoas) assinando "assistente virtual da loja". O agente foi despublicado. Recomendação: testar agente com número descartável, e avaliar um modo "só observa" para primeira conexão.

## IA com WhatsApp real conectado (2026-07-30)

**O que ficou provado funcionando:** mensagem real chega → conversa e contato criados → agente responde no WhatsApp. Sete conversas reais ingeridas; o agente respondeu a duas pessoas com texto contextual e coerente. A ingestão e o ciclo responder-no-WhatsApp **funcionam**.

| # | Achado | Estado |
|---|---|---|
| 21 | 🔴 **RAG do tenant não existe na prática.** O botão "Configurar" das 4 fontes é stub `disabled` com um toast "Em breve" que, por estar desabilitado, nunca aparece. Criando a fonte pela API (que funciona, 201), o "Re-indexar" não produz nada: o handler de `knowledge_source.updated` é stub declarado (S-06.05/06/07); só `nuvemshop.product_synced` indexa de verdade — e a Nuvemshop vem desligada no kit | tela passa a dizer a verdade; **indexação não implementada de propósito** (multi-fonte exige decisão de arquitetura: o agente busca por UMA versão ativa) |
| 22 | 🟠 **Agente pausado continua gastando.** Despublicar não impede o motor de enfileirar e executar turnos: ele chama o LLM, descobre depois que não há agente publicado e falha, retentando. Medido: **90 chamadas ao LLM e 65 turnos falhos** | **corrigido** (achado 24) — a causa não era o pause — o modelo é resolvido em vários pontos do turno e um palpite no caminho que gasta dinheiro é pior que o defeito |
| 23 | 🟡 `ai_agent_runs` e `ai_invocations` **vazias** apesar de respostas reais terem saído — as telas de Uso e Evolução da IA não têm dado para mostrar | aberto |

**Correção de rumo registrada:** as falhas "modelo LLM não definido" das 17:03 foram **consequência do meu pause**, não defeito do produto — a cadeia de fallback do modelo depende do agente publicado (`inbound-turn.ts:686`). Quase reportei como P0 de instalação nova; a leitura do código desmentiu. O que sobrou de verdadeiro é o achado 22, que é outro e menor.

**Efeito colateral no mundo real:** o agente respondeu contatos pessoais do dono assinando "assistente virtual da loja". Testar agente em número pessoal precisa de um aviso explícito no produto, ou de um modo "só observa" na primeira conexão.

## Correções de rumo desta sessão (registradas de propósito)

| O que eu afirmei | O que era verdade |
|---|---|
| "As falhas do turno são consequência do meu pause do agente" | **Errado.** Com o agente publicado o turno falhava igual. A causa era outra: roteador sem membros → caminho genérico → `organizations.settings.llm.default_model` que ninguém preenche (achado 24) |
| "Nada na interface avisava que o agente parou" | **Errado.** O Inbox da IA mostrava **16 alertas críticos** "Job descartado após esgotar tentativas" — o mecanismo anti-morte funcionou. O que faltava era o alerta dizer o MOTIVO, que ele descartava (achado 25) |

| # | Achado | Estado |
|---|---|---|
| 24 | 🔴 **Roteador de intenção sem membros derrubava TODAS as respostas.** A tela permite criar; o turno cai no caminho genérico (decisão de produto: "não é silêncio") e o genérico não tem modelo, porque `settings.llm.default_model` não é preenchido por ninguém e não tem tela. Medido: 80 chamadas de classificador em retry, zero respostas | corrigido — migration 0096 semeia o modelo em toda org, nova e existente. Provado com o MESMO job que falhava: passou a concluir e entregou a resposta |
| 25 | 🟠 O alerta de job morto trazia só `kind=...; attempts=5` e **descartava o erro** que o causou | corrigido — o motivo vai no corpo do alerta |
| 26 | 🟡 Custo de IA: a tela lia `ai_invocations` (workers legados) e o runtime grava em `llm_calls` — mostrava R$ 0,00 com dinheiro saindo | corrigido |
| 27 | 🟠 O gatilho do orçamento só existia em `ai_invocations`: alarme de 80% e pausa em 100% nunca disparariam | corrigido — migration 0095 |

## Jornadas concluídas nesta rodada autônoma

| Jornada | Resultado |
|---|---|
| **Handoff IA→humano** (via MCP) | PASS — conversa vai a `pending`, **bot silenciado**, motivo gravado, fila com posição, `ai.handoff_triggered` no audit E no event_log (consumido) |
| **Follow-up: criar, montar grafo e publicar** | PASS — e a validação **recusou** o grafo inválido com a regra de negócio certa: *"nó acumula ≥24h de espera e precisa de fallback_template_id"* (política de 24h do WhatsApp). Com o template ligado, publicou: fluxo `active` com versão ativa |
| **Contatos e Templates (criar pela tela)** | PASS — persistem e aparecem sem recarregar |
| **Equipe, LGPD, Radar, Desempenho, Casos, Memória, Skills** | PASS — renderizam com conteúdo, sem 4xx/5xx nem erro de JS |
| **Turno completo do agente** | PASS após o achado 24 — as 6 etapas do pipeline rodam (`intent_router`, `agent_turn`, `stage_classifier`, `jailbreak_detect`, `promise_semantic`, `checkpoint`) e a resposta é entregue |
| **Transcrição de áudio** | **PENDENTE** — exige alguém enviar um áudio ao número; é a única coisa que não consigo produzir sozinho |

| # | Achado | Estado |
|---|---|---|
| 28 | 🟠 **CI vermelho por lentidão, não por defeito.** O teste que abre processo filho (`npx tsx`) leva ~5s e o timeout padrão do vitest é 5s — derrubou a `main` num PR que só mexia em documentação | corrigido — timeout explícito de 60s; 3 rodadas seguidas verdes. O controle positivo continua provando o aparato |

**Nota de ambiente:** o `.env` da VPS foi apontado para `ghcr.io/...:latest` durante o QA, porque o fluxo de release novo fixa a imagem numa tag (`1.1.0`) e as correções desta sessão estão à frente dela. Para voltar ao comportamento de release, basta repor `APP_IMAGE` com a tag desejada.

## Acervo de conhecimento — o acervo é da organização (2026-08-26)

> **O que o CI NÃO prova aqui.** `tests/e2e/acervo-de-conhecimento.spec.ts` tem 6
> casos, e **4 deles pulam no CI** por falta de `OPENAI_API_KEY_E2E` — chave paga,
> que não vai para segredo de repositório público. Medido, não suposto: a parte 2
> do `e2e` era `73 passed / 0 skipped` na main sem a spec e virou `75 passed /
> 4 skipped` com ela. O CI prova que a tela DIZ que falta chave e que o material
> sem chave fica esperando; **que o material vira trecho buscável — o produto — só
> é provado rodando a spec com a chave**, e essa rodada está em
> `evidence/acervo-de-conhecimento/`. Mesmo formato do aviso que a doutrina já dá
> sobre `vps-fresh-onboarding`: um `skip` silencioso é indistinguível de um `pass`
> no placar agregado.

**A afirmação de 2026-07-30 abaixo ("implementado e provado") era verdadeira para
UM caminho e falsa para o produto.** O que estava provado era: FAQ colada, pelo
agente padrão, numa organização com a chave no `.env`. Fora disso, medido agora:

| # | Achado | O que a pessoa via |
|---|---|---|
| 1 | 🔴 **O indexador resolvia o agente pela ORGANIZAÇÃO** (`resolveAgent(organizationId)` → `is_default desc, created_at asc, limit 1`) e ignorava o `agent_id` que os três emissores mandavam no payload | com dois assistentes, o material do segundo nunca virava trecho. Sem erro, sem estado, sem nada na tela |
| 2 | 🔴 **A tela de conhecimento era presa a `is_default = true`** — e todo agente criado pela interface nasce `is_default: false` | o acervo de qualquer assistente que você criasse era inalcançável |
| 3 | 🔴 **Cadastrar a chave da OpenAI pela tela não habilitava nada.** `lib/ai/embed.ts` lia só `process.env`, enquanto `lib/ai/pontos/provedores.ts` promete na tela que a OpenAI é "necessária para indexar o seu material" | a pessoa cadastrava a chave em IA › Credenciais e o material continuava parado |
| 4 | 🔴 **Sem chave, o evento era consumido para sempre.** O worker devolvia `skipped`, e `drain.ts` conta `skipped` como sucesso | cadastrar a chave depois não recuperava o que ficou para trás |
| 5 | 🔴 **Upload de arquivo extraía o texto e DESCARTAVA** (`ingestPolicyFile` devolvia `{ chunkCount }` sem persistir), e a rota não tinha chamador nenhum na interface | o PDF subia e o agente nunca sabia o que estava nele |
| 6 | 🔴 **Preparar um material derrubava o outro**: a ingestão de conversas e a de FAQ competiam pelo único `active_kb_version_id` do agente | quem indexasse por último apagava o acervo do outro |
| 7 | 🔴 **Debounce sem timeout travava o evento para SEMPRE.** Com o Redis configurado e inalcançável — VPS com o contêiner caído —, `redis.set()` não voltava; `drainEventLog` marca `processing` ANTES do handler e **nada devolvia a linha** (o `job_queue` tem reaper, o `event_log` não tinha) | material cadastrado, nada acontece, e nem tentar de novo resolve |
| 8 | 🟠 **Arquivar não liberava o espaço** — nenhuma linha do repo jamais escreveu `is_active = false` | não dava para criar outro material do mesmo tipo, nunca mais |
| 9 | 🟠 **O limiar do código (0.72) vencia o calibrado (0.40)** em três sítios | paráfrase descartada: "posso trocar se não servir?" não achava a resposta escrita |
| 10 | 🟠 **Duplicar assistente perdia `pipeline_ids`**, e três INSERTs aceitavam `operator_*`/`pipeline_ids` no corpo e os descartavam | a cópia nascia sem escopo, com 201 dizendo que deu certo |
| 11 | 🔴 **Segurança**: as 4 tabelas do acervo aceitavam escrita de `viewer` pelo PostgREST | qualquer membro apagava a base de conhecimento da organização |
| 12 | 🟠 **O diálogo de cadastro não cabia na tela** — o botão "Adicionar ao acervo" ficava fora da viewport em 720px | o formulário existia e não se enviava (achado pela prova de tela) |

**Prova**: `tests/e2e/acervo-de-conhecimento.spec.ts` (6 casos, jornada inteira
pela tela) + `tests/invariants/rag-acervo-da-organizacao.test.ts` (recorte da
busca, versões legadas, imutabilidade do escopo, RBAC das 4 tabelas) +
`tests/unit/dreno-nao-perde-evento.test.ts`.

**NÃO MEDIDO**: o comportamento com acervo grande (milhares de trechos). O índice
vetorial `ivfflat` existe e o planner não o escolhe com o recorte de tenant — a
busca é exata e linear, correta e sem teto de recall. Vira issue.

---

## RAG do tenant — implementado e provado (2026-07-30)

Autorizado pelo dono, o RAG saiu do stub. **Cinco defeitos encadeados**: cada
conserto revelava o próximo, e nenhum aparecia sem rodar de verdade.

| # | Defeito | Como apareceu |
|---|---|---|
| 29 | Handler de `knowledge_source.updated` era stub declarado | só `nuvemshop.product_synced` indexava — e a Nuvemshop vem desligada |
| 30 | `ON CONFLICT` apontava para constraint **inexistente** | *"there is no unique or exclusion constraint matching"* — TODO chunk falhava. **O mesmo alvo errado estava no caminho de produto**: o RAG nunca gravou um chunk, para nenhuma fonte |
| 31 | `token_count` é NOT NULL e ninguém preenchia | *"null value in column token_count"* |
| 32 | 🔴 Versão **vazia** era marcada `ready` e **ativada** | numa instalação com base funcionando, uma indexação com problema trocaria a base boa por uma vazia — o agente perderia o RAG em silêncio |
| 33 | Fonte tipo `policy` era criada **vazia**, conteúdo descartado | a rota só tratava `source_type === "faq"`; política enviada com markdown voltava 201 com o conteúdo no lixo |
| 34 | 🔴 Limiar padrão **0.72** descartava toda paráfrase | medido: relevante 0.49–0.85, irrelevante 0.27. Só a pergunta **literal** passava — o RAG parecia quebrado funcionando bem |

**Decisão de arquitetura tomada** (a que faltava para destravar): a reindexação
**reconstrói UMA versão com TODAS as fontes**, em vez de uma versão por fonte —
a busca recebe um único `kb_version_id` e o agente aponta para uma única versão
ativa; uma versão por fonte faria o FAQ desativar o catálogo e vice-versa.

**Prova final, medida:** FAQ (4 itens) + Política (2 itens) → versão 5 com 6
chunks, ativa. Busca atravessando as duas fontes:

| Pergunta | Acerto | Semelhança |
|---|---|---|
| "quanto tempo demora pra chegar em BH?" | FAQ — prazo BH | 0.653 |
| "e se eu quiser devolver o produto?" | Política — devolução | 0.649 |
| "tem garantia?" | Política — garantia | 0.690 |
| "aceita pix?" | FAQ — pagamento | 0.490 |

E a tela ganhou o cadastro que faltava: o botão "Configurar" era stub `disabled`
com um toast que nunca aparecia.

## Áudio do WhatsApp

| # | Defeito | Estado |
|---|---|---|
| 35 | 🔴 **A transcrição mandava a chave da Anthropic para a OpenAI.** O Whisper é da OpenAI, mas recebia `llm.apiKey` (provedor de chat da org) → `transcription_401` em toda tentativa, com a `OPENAI_API_KEY` certa no `.env` | corrigido — fallback de ambiente para OpenAI, simétrico ao que a Anthropic já tinha |
| 36 | 🟠 **O agente responde ANTES de a mídia ser derivada** — dispatch às 20:24:22, derivação pedida às 20:25:03 | **aberto**: é ordenação de pipeline, não conserto pontual |

Prova: áudio real recebido (`type: audio`), agente respondeu *"não consigo ouvi-lo"*.
Com o 35 corrigido a transcrição passa a rodar; o 36 faz a PRIMEIRA resposta
ainda sair antes dela.

## Áudio: cadeia fechada (2026-07-31)

| # | Defeito | Prova |
|---|---|---|
| 35 | A transcrição mandava a **chave da Anthropic para a OpenAI** (`transcription_401`) | mesmo áudio: antes *"não consigo ouvi-lo"*; depois transcrito (`"Oi!"`) e o agente respondeu ao conteúdo |
| 36 | O turno era despachado **antes** de a mídia virar texto | log ao vivo: `drain: mídia ainda sendo transcrita — turno adiado (tipo: audio, esperando_ha_ms: 708)` |
| 37 | 🔴 **Regressão minha**: o alerta de job morto referenciava `last_error` numa CTE que não o devolvia — e como esse reap roda no BOOT, **o worker parou de subir** | worker em loop de reinício; corrigido e validado executando a query INTEIRA contra o banco (em transação com rollback) |
| 38 | Timeout padrão de 5s por teste reprovava teste saudável em máquina carregada | 3 falsos vermelhos locais em testes diferentes + 1 CI vermelho num PR de documentação; com 15s, 1473 testes verdes sob a mesma carga |

**Erro de método registrado (nº 37):** validei a expressão SQL nova contra linhas
reais, mas **isolada** — não dentro da CTE onde ela ia viver. Testei a peça, não
a montagem, e a peça passou. Mudança dentro de string SQL agora se prova
executando a query inteira.

## Agente pausado que continuava gastando (2026-07-31)

**Achado nº 39 — dinheiro indo pro ralo com o agente desligado.** Pausar o agente
pela tela tirava a resposta do lead, mas **não** tirava o gasto: o drain
enfileirava o turno assim mesmo, o worker resolvia credencial, chamava o LLM e só
então descobria que não havia ninguém publicado para atender. O usuário via
"pausado" e continuava pagando por token.

**A guarda.** `lib/agent-engine/edge/crm/drain.ts` agora pergunta ao banco, **antes
de enfileirar** (portanto antes de qualquer gasto), se existe alguém que pode
atender aquela sessão: agente com versão `published` ligada à sessão, **ou**
roteador ativo com fallback/membros. Não havendo nenhum dos dois, o turno é
pulado com log explícito (`nenhum agente publicado para a sessão — turno pulado
(sem gasto)`) e o evento fecha como processado — não fica reciclando na fila.

**Medida na VPS, com contador de chamadas de LLM (`llm_calls`).** Primeira
tentativa foi **teste confundido**: caiu na conversa que eu mesmo havia posto em
atendimento humano, e o log disse "turno pulado — lead em handoff humano", que é
outra guarda. Refiz com um contato sintético (`QA Sintetico`, número inexistente,
para o envio falhar sem incomodar ninguém):

| Estado do agente | `llm_calls` antes → depois | Resposta ao lead |
|---|---|---|
| pausado | 221 → **221** | nenhuma |
| republicado | 221 → **227** | respondeu |

Mesma mensagem, mesmo contato, só o estado do agente mudando — a diferença é do
efeito, não do cenário.

**Cobertura.** `drain.test.ts` ganhou 3 casos de capacidade (nenhum dos dois →
pula; agente publicado → despacha; roteador com membro → despacha). Sabotada a
guarda, ficam vermelhos.

**Custo colateral, e a lição.** A guarda deixou vermelho o invariante
`agent-dispatch-single-consumer`: o fixture dele nunca teve agente publicado,
então o drain passou a pular — corretamente. O CI pegou, que é o trabalho dele. O
fixture passou a criar o agente publicado: a premissa "existe alguém que pode
atender" sempre esteve implícita ali, e a guarda apenas a tornou observável. A
edição de invariante é congelada por hook; usei a válvula
`DESKCOMM_GOV_INVARIANTS_EDIT=1` **declarando o uso no commit** (`685d6e7`) em vez
de contornar em silêncio. CI verde em `2c045c4` (invariants, verify, e2e,
build-and-size, build-and-push).

---

## A atualização alcança o worker? (2026-08-13)

**Jornada nova, e ela nasceu de um defeito que nenhuma jornada existente cobria.** Todas as
jornadas do mapa exercitam o produto DEPOIS de instalado; nenhuma perguntava se uma correção
entregue numa versão nova chega mesmo a cada peça da VPS.

O serviço `worker` — o runtime do agente de IA — não tinha `image:` no `docker-compose.prod.yml`,
só `build:`. Isso o tornava invisível para `docker compose pull` ("Skipped — No image to be
pulled") e imune a `up -d` sem `--build`. Ele era construído na VPS no dia da instalação e
**nenhum `update.sh` jamais o reconstruiu**. Correções do agente não chegavam a instalação
nenhuma, e nada na tela nem no log dizia isso.

O dossiê desta suíte já tinha registrado o sintoma sem tirar a conclusão: a linha 295 anota,
do QA de instalação real, *"cache de build do Docker zerado (a VPS realmente compila o
worker)"*. O fato estava medido; a pergunta é que faltava.

**Casos desta jornada** (`[P0]` = primeira impressão / parque instalado):

| # | Caso | Estado |
|---|---|---|
| U1 `[P0]` | Instalação nova nasce pinada numa VERSÃO, não em canal móvel | coberto — `hostgator-setup-kit/test-validators.sh` roda o `install.sh` contra um remoto local com tags e cobra o `.env` |
| U2 `[P0]` | `update.sh` grava as TRÊS imagens na mesma versão | coberto — `tests/shell/update-guard.test.sh` §4b |
| U3 `[P0]` | Nenhum serviço de produção fica `build:`-only | coberto — `tests/unit/packaging-artefato-do-cliente.test.ts` |
| U4 | O crontab do scheduler não perde rota ao mudar de arquivo | coberto — `tests/shell/scheduler-entrypoint.test.sh` + `tests/unit/cron-routes-scheduled.test.ts` |
| U5 | `/api/v1/health` responde a versão real da imagem | coberto — medido no app real: com `APP_VERSION=9.9.9-teste` responde `9.9.9-teste`; sem ela, `desconhecido` |
| U6 `[P0]` | **Ensaio de atualização numa VPS real, de uma versão anterior para a nova, e o worker passa a rodar o código novo** | **EXECUTADO 2026-08-13** (U6-b, U6-c e **aplicado em produção**) — estado legado reproduzido do commit `ee520110`, worker migrou para a imagem publicada, nada perdido. **Com ressalva:** a 1ª execução do `update.sh` não conserta enquanto o canal `stable` não existir; a 2ª conserta. Evidência e limites em [`../runbooks/remediar-worker-congelado.md`](../runbooks/remediar-worker-congelado.md) §6 |

U6 deixou de ser buraco em 2026-08-13, e o ensaio pagou o próprio custo: revelou que a
primeira execução do `update.sh` não conserta o worker enquanto o canal `stable` não
existir — coisa que nenhum teste do CI podia mostrar, porque não é sobre o que os scripts
fazem, e sim sobre a ORDEM em que o parque encontra as peças.

O que continua fora: o app contra um Supabase real (o ensaio usou Postgres em contêiner),
uma sessão de WhatsApp pareada de verdade (foi um marcador no volume), e o `install.sh`
completo da época (exige projeto Supabase). Segue valendo a régua de `vps-fresh-onboarding`:
o CI prova que os scripts fazem o que dizem, não que a máquina de alguém mudou de estado.

---

## O cliente do revendedor vê a marca de quem o atende? (2026-08-14)

**Jornada nova, e ela cobre a persona que nenhuma outra cobre: o REVENDEDOR.** Todas as
jornadas acima olham a instalação pelos olhos de quem a usa. Esta olha pelos olhos de quem a
**vende** — a agência que instala numa VPS, põe a própria marca e cobra por isso, que é o
modelo de monetização declarado do produto (`docs/white-label.md`).

Ela nasceu de uma frase falsa em documento público. O `white-label.md` prometia, em texto de
venda, que "cores, fontes e tema não são configuráveis" e que "a marca é por instalação, não
por organização" — as duas coisas deixaram de ser verdade no épico de marca própria, e o
documento seguiu vendendo o limite antigo. O oposto também apareceu: o autenticador registrava
o nome fixo do nosso produto, e isso morava numa lista de "aberto para decisão do dono" há
semanas, sem dono.

**Por que quase toda a régua aqui é `[P0]`:** um vazamento de marca não parece um bug para
quem o comete — a tela funciona, o e-mail chega, o teste passa. Ele só existe aos olhos de um
terceiro (o cliente do revendedor) que descobre, no meio de uma conversa de venda, o nome de um
software que ele não contratou. Não há gravidade média nisso.

**Onde o código vive:** `lib/branding/` (resolvedor, rampa, contraste, saída sem DOM),
`app/admin/(protected)/marca/` e `app/app/settings/marca/` (as duas telas),
`hostgator-setup-kit/marca-emails.sh` (os e-mails de acesso) e o mapa
[`../architecture/marca-propria.architecture.json`](../architecture/marca-propria.architecture.json).

| # | Caso | Estado |
|---|---|---|
| `M1` `[P0]` | Instalação com a marca do revendedor: a **aba** mostra o nome dele e o **ícone** carrega **deslogado** | **PASS por comportamento** (2026-08-13, build de produção): com `app_name='Vendas Turbo'` e `accent_hex='#f2c94c'` gravados, o ícone virou **V sobre `#6e5c28`** — o accent DERIVADO, não a semente crua — e o título trocou. Spec `tests/e2e/icone-da-marca.spec.ts` no disco **e inscrita** em `SPECS_PARTE_1` (`.github/workflows/e2e.yml:106`). **NÃO medido: a primeira execução dela no CI** |
| `M2` `[P0]` | O **e-mail de confirmação de conta** chega com a marca do revendedor — ou, sem `SUPABASE_ACCESS_TOKEN`, o passo manual é impresso e a instalação segue | **PARCIAL.** O mecanismo foi medido contra a API real num projeto descartável: `PATCH /v1/projects/{ref}/config/auth` com `mailer_templates_*` **é aceito e PERSISTE sem SMTP customizado** (releitura por `GET`, estado restaurado). Achado do rig: **projeto pausado responde 400 "Project is paused."** — modo de falha que um script confiando em 2xx reportaria como sucesso, e por isso `marca-emails.sh` relê o que gravou. **NÃO medido: um e-mail efetivamente entregue numa caixa de entrada** |
| `M3` `[P0]` | **Convite de time**: assunto e corpo com a marca; sem `RESEND_*`, a tela mostra o `accept_url` em vez de falhar calada | **COBERTO POR TESTE, NÃO PROVADO NA TELA.** `tests/unit/email-marca-e-remetente.test.ts` e `tests/unit/branding-saida.test.ts` guardam a resolução e o remetente; `RESEND_FROM_EMAIL` vazio passa a significar `not_configured`, que cai no caminho que já existia (`accept_url` na tela, `pending_review` no worker de LGPD). Falta dirigir o browser num ambiente fresco **sem** `RESEND_API_KEY` |
| `M4` `[P1]` | **Cadastro de MFA**: o app autenticador registra a marca da instalação | **ENTREGUE, PROVA CONTRA GoTrue REAL NÃO LOCALIZADA.** `app/actions/auth/enrollMfa.ts:59` passa `issuer: marca.nome` — o campo que de fato grava no celular (`friendlyName` **não** entra na URI `otpauth://`, medido contra GoTrue v2.188.1). O plano exigia repetir o rig de enroll real antes de fechar; não achei registro dessa execução. **Vale só para quem enrolar depois: trocar o `issuer` não reescreve fator já cadastrado** |
| `M5` `[P1]` | **Export de LGPD**: o PDF nomeia o **controlador** (`legal_name`) e o DPO — **nunca** a marca do revendedor | **COBERTO POR TESTE.** O teste isola o rodapé e exige que o texto entre `Controlador:` e `· Relatório LGPD` seja **exatamente** o `legal_name` (a primeira versão só checava `/deskcomm/i` e teria deixado passar a marca de um revendedor). Vigiado também no mapa de arquitetura, que reprova quem ligar o PDF ao resolvedor de marca. **Armadilha viva:** `legal_name` nasce igual ao nome fantasia — o caso ruim é o valor plausível e errado, e quem resolve é a tela `/app/settings/tenant` |
| `M6` `[P1]` | **Marca por organização**: a cor da org pinta `/app` e **não** vaza para o `/login` | **PASS na tela** (2026-08-13), com admin de tenant PURO — a precondição falhou primeiro e era a armadilha prevista (`e2e-admin` **era** `platform_admin`; medi `count=1`, revoguei, reafirmei `count=0`, só então testei). `#b3261e` no claro, `#f16051` no escuro, persistido no reload, e **ausente** em `/login` sem sessão. Evidência: `evidence/org-1-tela.png`, `evidence/org-2-digitado.png`, `evidence/org-3-salvo.png`, `evidence/org-4-recarregado.png`, `evidence/org-5-login.png` |
| `M7` `[P2]` | Cor inválida: cai para o padrão, o estado fica gravado e a tela **mostra** por quê | **PASS na tela** para a recusa (hex inválido → **Salvar desabilitado**, evidência `evidence/marca-3-invalido.png`). `fallback_at`/`fallback_reason` são gravados por `registrarEstadoDaMarca()` e lidos por `/admin/marca`. **Corrigido em 2026-08-14 (`214f47f0`) o que esta célula dizia:** ela afirmava que o estado "só aparece para quem editar o banco à mão ou vier de um clone com valor legado" — e nenhuma das duas é possível, porque o CHECK `^#[0-9a-f]{6}$` entrou na `create table` da migration 0155 e a coluna nunca existiu sem ele. O caminho que **existe** é o `.env`: `lib/env.ts:201` não valida formato (`z.string().optional().default("")`, e o docblock explica por quê), então `APP_ACCENT_HEX=verde` acende `semente_invalida`. Coberto por `tests/unit/branding-fallback-alcancavel.test.ts`. **NÃO medido pela tela:** forçar esse caminho no browser exigiria subir a stack com `.env` hostil — o teste roda o código real de resolução, não o render |
| `M8` `[P0]` | O revendedor **descobre** que dá para trocar a marca | **PASS estrutural.** `/app/settings/marca` está declarada em `lib/navigation/registry.ts` (grupo Configurações, `sidebar:false` — tarefa de uma vez, o hub e o ⌘K garantem a descoberta), e `tests/unit/navegacao-completude.test.ts` reprova tela sem porta. `/admin/marca` é de platform admin e fica fora dessa varredura por construção |
| `M9` `[P0]` | **Logo por arquivo**: o dono do servidor sobe um PNG e ele aparece na barra lateral E no `/login` **deslogado**; a empresa sobe o dela e a fachada NÃO muda; SVG renomeado é recusado com a razão; remover devolve o logo da camada de baixo | **SPEC ESCRITA, EXECUÇÃO PENDENTE POR INFRA.** `tests/e2e/marca-logo.spec.ts` no disco e inscrita em `SPECS_PARTE_2` (`.github/workflows/e2e.yml:148`, como ÚLTIMA da lista — se a restauração dela falhar, o alcance da contaminação é zero spec), com os 6 casos e as medições por ferramenta (`src` + `naturalWidth`). ⚠️ **A régua desta linha já esteve errada:** ela dizia `getBoundingClientRect().height`, "porque `src` certo com altura 0 é o sintoma de bucket privado". É falso — os `<img>` de marca têm altura fixada por CSS (`h-7`, `h-10`), e o medido em chromium é `boa={"nat":1,"altura":28}` contra `quebrada={"nat":0,"altura":28}`: a altura passava nos dois. Quem prova o download é `naturalWidth`. **NÃO MEDIDO: nenhuma execução da spec.** O daemon do Docker está fora do ar nesta janela (`docker info` pendura >60s), e sem ele não há Supabase local, nem `pnpm test:db`, nem Playwright contra um banco fresco. Prova pendente por infra **não é prova feita**. O que ESTÁ medido é o lado unitário (`tests/unit/branding-logo-arquivo.test.ts`, 19 casos, com 3 sabotagens de contagem prevista) e a estrutura do banco (`tests/invariants/marca-logo.test.ts`, escrito e **não executado**) |

**O que esta jornada ainda NÃO cobre, e é onde eu apostaria o próximo defeito:** a instalação
fresca ponta a ponta com a marca de um revendedor — `install.sh` numa VPS, respondendo
`APP_NAME` com um nome de verdade, e conferindo os **cinco** artefatos que saem dali (aba,
ícone, e-mail de acesso, convite, endereço de suporte). É a mesma lacuna de
`vps-fresh-onboarding`: os testes provam que cada peça faz o que diz, não que a jornada de
quem compra funciona inteira. Os defeitos de marca que mais custam caro moram exatamente aí,
porque são vistos primeiro por um terceiro. **A receita para fechá-la está em J10, abaixo.**

## J10 — Instalação fresca com a marca do revendedor `[P0]` (receita manual)

**Por que isto é receita escrita e não spec.** O lugar natural desses casos seria
`tests/e2e/vps-fresh-onboarding.spec.ts`, e ela é a **única** spec do repo fora do CI —
`.github/workflows/e2e.yml`, bloco `FORA_DO_CI`. Nenhum job a invoca. Acrescentar dois
`expect()` ali produziria asserção que nunca executa, com a aparência de cobertura: pior que
a ausência, porque a ausência pelo menos se vê. Enquanto a spec não tiver quem a rode, o
artefato honesto é o procedimento — com os comandos exatos, para que a execução seja
repetível por outra pessoa e o resultado seja comparável.

**Estado:** `NÃO EXECUTADA`. Quem executar, troque por `PASS`/`FAIL` com data, SHA e as
evidências, e mova os achados para a tabela de defeitos.

**Pré-condição:** VPS limpa com acesso SSH, um domínio apontado para ela, um projeto
Supabase novo (ou `SUPABASE_ACCESS_TOKEN` exportado, para o `install.sh` criar), e uma chave
da Anthropic. **Deliberadamente SEM `RESEND_API_KEY`** — é o estado do primeiro deploy, e é
onde moram os piores defeitos de primeira impressão (`lib/email/resend.ts:94-108` devolve
`{ok:false,"not_configured"}` **em silêncio**).

```bash
# 1. Na VPS, com o kit na pasta corrente
bash install.sh
#    Responda com uma marca que NÃO seja a nossa — é o ponto do teste:
#      APP_NAME        → Vendas Turbo
#      APP_ACCENT_HEX  → #f2c94c   (o instalador valida a forma: # + 6 dígitos)
#      SUPPORT_EMAIL   → suporte@vendasturbo.exemplo
#      RESEND_API_KEY  → (Enter, pule)
#    ⚠️ Até `c8fc877d` o instalador NÃO perguntava a cor (`grep -c APP_ACCENT_HEX
#       install.sh` → 0), e todo revendedor recebia o verde do produto nos e-mails
#       de acesso. Se a pergunta não aparecer na sua execução, é regressão — o
#       caso da VPS limpa em `test-validators.sh` a vigia.

# 2. Confira que o domínio responde 307 (redirect para o login), não 404
curl -s -o /dev/null -w '%{http_code}\n' https://<DOMAIN>/

# 3. Logue como o admin criado pelo install, abra /admin/marca e grave a cor
#    (`#f2c94c` serve). Depois SAIA da sessão.
```

| # | Caso | O que conferir | Como |
|---|---|---|---|
| `J10.1` | **Aba** — quem abre o domínio vê o nome do revendedor | O `<title>` contém `Vendas Turbo` e **não** contém `Deskcomm` | `curl -s https://<DOMAIN>/login \| grep -o '<title>[^<]*</title>'` |
| `J10.2` | **Ícone** — o favicon carrega **deslogado**, na cor do revendedor | `/icon` responde 200 e o SVG tem o accent DERIVADO (não a semente crua) | `curl -s -o /dev/null -w '%{http_code}\n' https://<DOMAIN>/icon` e abrir a aba no browser |
| `J10.3` | **E-mail de acesso** — o "confirme sua conta" do GoTrue chega com a marca | Rodar `bash marca-emails.sh` e conferir na caixa real. **Sem `SUPABASE_ACCESS_TOKEN`, o script imprime o passo manual e a instalação segue** — esse ramo também é PASS, e é o caminho da maioria | caixa de entrada de verdade, não log |
| `J10.4` | **Convite** — sem `RESEND_API_KEY`, a tela mostra o `accept_url` em vez de falhar calada | `/app/team/invite` → convidar → a tela exibe o link | pela tela |
| `J10.5` | **Endereço de suporte** — o cliente do revendedor nunca vê o nosso | `SUPPORT_EMAIL` (resolvido em `lib/branding/saida.ts:238`) aparece em `/app/settings/billing` e em `/account-suspended`; sem ele, o parágrafo some em vez de mostrar um endereço nosso | pela tela, nas duas rotas |

**Armadilha conhecida (mede-se antes de concluir):** o bloco que escreve o `.env` é
truncante (`} > .env`) e reescreve o arquivo a partir de uma **lista fechada de `envq`**.
Chave que o kit não conhece é preservada no fim do arquivo (`PRESERVADAS`, `install.sh:1251`);
chave que a entrevista **pergunta e a lista de `envq` não tem** é respondida e perdida, sem
erro. É por isso que perguntar sem gravar é pior que não perguntar. Antes de dar `FAIL` em
qualquer caso acima, rode `source .env && echo "$APP_NAME|$SUPPORT_EMAIL"` e confirme que o
que você digitou está no arquivo — sintoma de marca ausente costuma ser isto, não o
resolvedor.

---

## Por que uma IA publicada não responde — seis causas medidas numa VPS real (2026-08-18/19)

Investigação dirigida pela tela numa instalação EasyPanel com WhatsApp real,
agente publicado e o dono relatando "a IA não responde". Nenhuma das seis causas
aparecia como erro para quem operava: a conversa mostrava **"IA atendendo"** o
tempo todo. É a jornada `J3`/`J8` vista de perto, e o padrão é sempre o mesmo —
**um lugar que engole a resposta e devolve sucesso**.

| # | Onde | Defeito | Como foi provado | Correção |
|---|---|---|---|---|
| 1 | `edge/crm/session-watchdog.ts` | Hold `go_live` (número novo) mandava **todo `inbound_turn`** para `run_after='infinity'` — não só o disparo proativo. O único sinal era um item de Central `info` falando de "outbound" | item aberto na Central + zero `llm_calls` para a conversa | hold reason-aware: `go_live` retém só `followup_turn` |
| 2 | `resolve-turn-agent.ts` | Roteador **ativo com zero membros e sem fallback** derrubava a sessão inteira no agente genérico, que caía em `settings.llm` sem credencial → `LlmNotConfiguredError` → 5 tentativas → job morto | `GET /api/v1/ai/routers` (`member_count: 0`) + aviso `Job descartado após esgotar tentativas` | sem fallback, atende o agente publicado da sessão |
| 3 | `agent/inbound-turn.ts` | Fora da **janela anti-ban** (7h–22h) o veto do `pacingGate` virava erro de ensino ao modelo: turno terminava `ok`, sem envio e sem reagendamento | run `agent_turn` `ok` às 22:56 e **zero outbound** na conversa | reagenda o job para a abertura (doutrina `restricao-de-canal.md` §2) |
| 4 | `agent/agent-config.ts` | **Horário de funcionamento** da versão publicada (08:00–18:00 seg–sex) não era lido por ninguém vivo — só pelo dispatcher legado, hoje NO-OP | agente respondendo 21:55 de uma terça | janela lida no turno; fora dela, adia |
| 5 | `followup/node-handlers.ts` | Enrollment morria com `action_turn_never_completed` em ~25 min esperando a janela abrir | enrollment `dead` no nó de abertura com o worker vivo | backoff + orçamento de ~11h |
| 6 | `ai/log-invocation.ts` + card do agente | Duas telas mentindo: `erro_legado` no lugar de `limite_ou_saldo` (chave sem saldo), e o card anunciando o modelo da **criação** (`claude-sonnet-5`) enquanto o motor rodava o da **versão publicada** (`nvidia/nemotron-…:free`) | `/app/ai/runs` + `GET /versions` | `normalizarErro` no caminho legado; card lê a versão publicada |

**Lição para o mapa:** nenhum desses casos falha com tela vermelha. Todos falham
com **status verde e mensagem ausente**. Um caso de jornada que só verifica "a
tela não deu erro" passa em todos os seis — a prova precisa ser sempre *a
mensagem chegou no WhatsApp do lead*.
## O sistema cabe num telefone de 390px? (2026-08-20)

Origem: issue #203 — em 390px o shell reservava a faixa do sidebar de desktop
(`ml-60`/`ml-16`) e o header vazava para fora, medido `scrollWidth=462` contra
`clientWidth=390`. O usuário leigo abre o CRM no celular; barra horizontal na
primeira tela é a primeira impressão.

| caso | prioridade | estado |
|---|---|---|
| Em 390×844, o sidebar de desktop sai da árvore acessível e a navegação vira gaveta | `[P1]` | **PASS**, medido por ferramenta em `tests/e2e/navegacao.spec.ts` (bloco `mobile`): `documentElement.scrollWidth <= clientWidth + 1` depois do login, com a gaveta aberta, e depois de navegar por ela. Evidência em `.superpowers/evidence/nav-mobile-390-drawer-aberta.png` — a captura é apoio, quem afirma é a medida |
| `/admin` em 390px | — | **NÃO COBERTO.** `components/admin/AdminSidebar.tsx:58` é `w-60` sem prefixo responsivo: o mesmo defeito da #203, instância não consertada. Público é só platform admin, por isso ficou como issue e não como bloqueio |
| Estouro DENTRO do `<main>` | — | **NÃO COBERTO.** `AppShell.tsx` dá `overflow-auto` ao `<main>`, que é contêiner de rolagem próprio: conteúdo largo rola lá dentro sem aumentar `documentElement.scrollWidth`. A sonda é fiel ao sintoma da #203 e não prova que as telas densas (Kanban, Inbox) são usáveis em 390px |

**Armadilha que custou dois testes verdes:** `loginComoAdmin` espera a virada da
janela TOTP entre logins consecutivos (o servidor recusa código repetido), e
essa espera sozinha estoura o teto global de 30 s do `playwright.config.ts`.
Toda spec que usa o helper sobe o teto (240 s em quatro delas, 90 s em uma) —
isso não está escrito em lugar nenhum, e quem adota o helper sem subir o teto vê
dois testes alheios estourarem sem call log de locator. Se você for adotar o
helper numa spec nova: `test.describe.configure({ timeout: 120_000 })`.

## O menu inteiro cabe na dobra de um notebook? (2026-09-04)

Origem: PR #546 pôs a tela de **Tarefas** no grupo CRM e o menu passou a rolar.
Medido pela tela, 1280×900, logado como admin: `nav.scrollHeight` **776** contra
**763** de altura útil — **13px** de excesso, 19 links, 5 grupos. Nenhum título
de grupo caía fora da dobra; o que quebrava era o `rola`.

A resposta NÃO foi raspar densidade: o comentário de `components/shell/Sidebar.tsx`
já dizia, desde a vez em que Produtos estourou a dobra por uma linha, que "quando
o quinto destino de CRM aparecer, é hub que se cria, não mais 4px que se raspa".
Tarefas foi o quinto. Criou-se `/app/crm` — o mesmo mecanismo (`group.hub`) que o
grupo IA já usava.

| caso | prioridade | estado |
|---|---|---|
| Em 1280×900 o menu inteiro cabe sem rolar | `[P1]` | **PASS**, medido por ferramenta em `tests/e2e/navegacao.spec.ts`: `scrollHeight` **763** = altura **763**, excesso **0**, 18 links. A folga real — distância entre o fim do último grupo e o fim da caixa de conteúdo da `<nav>`, que o `scrollHeight` grampeado NÃO revela — é **19px** |
| Etapas do funil continua alcançável pelo CRM, não por Configurações | `[P1]` | **PASS**, e o caminho é percorrido inteiro: sidebar → "Ver tudo em CRM" → `/app/crm` → card → `settings/tenant/pipelines`. Evidência em `.superpowers/evidence/nav-hub-crm.png` |
| Produtos, que saiu do menu, continua tendo porta (DoD 14) | `[P1]` | **PASS**, caso próprio na mesma spec: o link não existe no sidebar (`toHaveCount(0)`) e existe no hub |
| A folga de 19px é real | — | **PROVADO POR SABOTAGEM.** Um sexto destino de CRM com `sidebar: true` devolve o excesso a exatamente **+13px** e reprova o mesmo caso — previsto antes de rodar, e batido |
| 19px é menos de uma linha (28px + 4px de intervalo = 32px) | — | **ACEITO, com a saída declarada.** O próximo item de sidebar volta a estourar. Só que CRM, IA e Organização têm hub: tela nova em qualquer um dos três não pressiona mais o menu. Quem ainda pressiona é grupo SEM hub — Atendimento (4), Canais (3), Análise (3) —, e para eles a resposta escrita é a mesma: cria-se o hub |

**O que a medição do `scrollHeight` NÃO responde:** quando o conteúdo cabe, ele é
grampeado no `clientHeight`, então "excesso 0" e "sobra 200px" dão o MESMO número.
Quem quiser saber quanta folga restou tem de medir o `bottom` do último filho
contra a caixa de conteúdo da `<nav>` — foi assim que os 19px saíram.

## O inbox em tempo real — o defeito que veio de fora (2026-08-24)

**Sintoma relatado pelo dono:** *"Recebemos mensagem e só reflete no inbox (na
UI) se atualizarmos a página."*

**Causa raiz, medida no socket — não estava em nenhuma linha nossa.** O cookie
de sessão é httpOnly, então o supabase-js do browser não enxerga a sessão. Nesse
caso a callback `accessToken` PADRÃO do `SupabaseClient` termina em
`?? this.supabaseKey`: **o socket do Realtime assinava com a anon key**. Canal
anônimo responde `SUBSCRIBED`, a RLS filtra do outro lado, e ele nunca entrega
nada — em silêncio, com todo sinal disponível dizendo "saudável".

O repo já corrigia isto chamando `supabase.realtime.setAuth(token)`. **Aquilo
parou de funcionar num bump de dependência**, sem uma linha nossa mudar: a
partir do realtime-js 2.112.x a callback vence o token manual, o que a própria
biblioteca documenta em `setAuth` — *"the callback is the source of truth (…)
even after a bootstrap/override `setAuth(token)` call"*.

**Como foi medido** (ligando o `logger` do realtime-js e instrumentando
`setAuth`, com dois canais no mesmo socket — que é o que o inbox faz, lista +
conversa aberta):

| Sonda | O que assinou | Entregas |
|---|---|---|
| tabela de controle sozinha, policy `using(true)` | 1 canal | **entregou** |
| `conversations` sozinha | 1 canal | **entregou** |
| controle **+** `conversations` no mesmo socket | 2 canais | 1º entregou, **2º zero** |

O `phx_join` do 1º levava `{"iss":"…/auth/v1"}` (JWT do usuário); o do 2º levava
`{"iss":"supabase-demo","role":"anon"}`. Instrumentando `setAuth`: o token do
usuário durava ~2ms antes de `_setAuthSafely` o trocar, e o heartbeat (~30s)
refazia a troca para sempre.

**O que a tabela de controle provou, e por que ela importa.** Sem ela, "zero
entregas" seria indistinguível de instrumento quebrado — que devolve zero do
mesmo jeito. Ela é o controle positivo que valida a sonda.

**Conserto:** fonte ÚNICA de token, na callback `realtime.accessToken` de
`lib/supabase/browser.ts`. Ela é melhor que o `setAuth` por uma razão que
independe do bug: o socket a chama de novo a cada heartbeat e em cada reconexão,
então o token de 1h deixa de ser bomba-relógio para quem fica com o inbox
aberto. Sai do `useRealtimeChannel` toda a dança de auth — mantê-la seria manter
duas fontes, que era o defeito.

**Complemento medido na Task2 (2026-09-05):** no SDK 2.112.4, o primeiro
subscribe pode emitir join antes de resolver a callback. O hook agora aguarda
o bootstrap da MESMA fonte e setAuth antes de criar o canal; a callback segue
renovando. Epoch/cancelamento impedem resposta tardia de contexto anterior.
A jornada de suporte em múltiplas abas exige todos os joins authenticated e
evento postgres_changes real antes de aceitar a atualização B. Nenhum EXECUTE
foi concedido a anon.

**Segundo achado, do mesmo puxão:** o inbox era **a única tela viva sem rede de
segurança**. Board (`useBoard`) e linha do tempo (`useLeadTimeline`) já usavam
`useRefetchDeSeguranca`; o inbox tinha só `refetchOnWindowFocus`, que exige
TROCAR DE ABA. E o inbox é a tela em que se fica parado olhando: com o canal
morto e a aba em foco, a lista ficava congelada indefinidamente num passado que
parece presente. Agora as duas pontas (lista e conversa) têm a rede.

**Por que os testes estavam verdes o tempo todo** — a lição que vale além deste
bug: eles exercitavam `authenticateRealtime` contra um cliente FAKE
(`{ realtime: { setAuth: vi.fn() } }`) e afirmavam que `setAuth` fora CHAMADO. O
que quebrou foi o EFEITO de chamá-lo. **Teste que guarda a chamada em vez do
comportamento não vermelhece quando o comportamento morre.**

| # | Caso | Prova |
|---|------|-------|
| JR.1 | Mensagem chega na conversa ABERTA, sem reload | `tests/e2e/inbox-tempo-real.spec.ts` (dirige a tela; nenhum `reload()` depois de abrir o inbox) |
| JR.2 | A LISTA reage à mesma mensagem | mesmo spec — é o 2º canal do socket, o que ficava anônimo |
| JR.3 | A callback é a fonte do token, e nunca a anon key | `tests/unit/realtime-token-do-socket.test.ts` |
| JR.4 | O hook não autentica por conta própria (fonte única) | idem |
| JR.5 | Token perto de vencer é renovado; token válido vem do cache | idem |
| JR.6 | As duas pontas do inbox têm rede de segurança | `tests/unit/realtime-reconecta.test.ts` |
| JR.7 | Conversa lida em outra tela: a linha muda NO LUGAR, sem refazer a busca (porte do original #3806, 2026-11-03) | `tests/e2e/inbox-tempo-real.spec.ts`, 2º caso — com as respostas de `GET /api/v1/conversations` presas 8 s, a pílula de não lidas some em 3 s; controle: mensagem nova ainda busca a lista. **Spec escrita, ainda não rodada** (`inbox-tempo-real` está no `FORA_DO_CI`, então só roda local; sem captura até a primeira rodada). É a única prova de que o Realtime e a rota entregam `last_message_at` no mesmo formato — se divergirem, todo evento cai na recarga e a mescla não faz nada, sem quebrar nada. Unidade, com as guardas provadas por sabotagem (inclusive a trava do contato que chega como `contato_segura_robo`, migration 0332): `tests/unit/inbox-atualizacao-na-lista.test.tsx` e `tests/unit/inbox-atualizacao-regua-do-servidor.test.ts` |
| JR.8 | A contagem das abas e o seletor de número entram depois da hidratação, sem React #418 (porte do original #3832, 2026-11-03) | Determinístico: `tests/unit/hidratacao-do-badge-das-abas.test.tsx` (`renderToString` + `hydrateRoot` de verdade, com os dados chegando entre os dois; a aba Todas — era a Fila até 04/12/2026 — e uma aba de "Mais" ativa, cuja contagem fica no gatilho). Pela tela: `tests/e2e/inbox-abas-espelham-o-comando.spec.ts`, três cargas em que a aba Todas termina com o número; os erros de hidratação vão para o log até ~10 rodadas limpas contra a main sem o conserto liberarem a asserção. **Spec escrita, ainda não rodada** (roda no `e2e` do CI) |

**Sabotagens que confirmam que os testes vigiam** (rodadas em 2026-08-24, com o
conserto já commitado):

| Sabotagem | Reprovações |
|---|---|
| remover a callback de `browser.ts` | 6 de 7 |
| a callback devolve a anon key (o que a PADRÃO fazia) | 3, incluindo *"devolve o token da sessão — NUNCA a anon key"* |
| tirar a rede de segurança da lista de conversas | 1, apontando a lista |

**A prova que fecha o caso — o mesmo teste dos dois lados** (2026-08-24, build de
produção contra o Supabase local, banco semeado pelos scripts do repo):

| Código sob teste | Resultado |
|---|---|
| com o conserto | `1 passed` — a mensagem apareceu na tela sem reload |
| revertido ao da `main` (`git checkout main -- lib/supabase/browser.ts hooks/realtime/useRealtimeChannel.ts`) | `1 failed` — *element(s) not found*, 25 s |

Reverter **só o fonte**, mantendo o teste, é o que separa "o teste vigia" de "o
teste passa". Um verde sozinho não distingue as duas coisas.

⚠️ **Achado de ambiente, não do repo:** o build morria com
`'node_modules/node_modules' is a symlink causes that causes an infinite loop!` —
um symlink auto-referente de 2026-08-13, resíduo de sessão anterior (nenhum
script do repo o cria). E o primeiro build parecia ter passado porque
`pnpm e2e:build 2>&1 | tail -20` devolve o exit do `tail`, não o do build
([[feedback-pipe-tail-mascara-exit]]). Confira `.next/BUILD_ID`, nunca o exit de
um pipe.

### Vai escrever uma spec que depende de tempo real? Leia isto primeiro

**No CI, o Realtime sobe ANTES de as tabelas entrarem na publication.** O `e2e.yml` faz
`supabase start` (que sobe o Realtime) e só depois aplica o `baseline.sql`, que é quem
adiciona `messages`, `conversations`, `crm_leads` e as demais à publication
`supabase_realtime`. O Realtime já subiu sem elas e não as reconhece depois: **assina,
responde `SUBSCRIBED` e nunca entrega**.

Custou três rodadas de CI de 15 minutos para achar, porque o sintoma é idêntico ao do canal
anônimo — os dois respondem `SUBSCRIBED` e calam. O que separou os dois foi cruzar o log do
script (`[e2e-chega-mensagem] entregue em 6f5fd1f2…`) com o snapshot da página no mesmo
instante (`"Nenhuma mensagem nesta conversa."`): gravado no banco, nunca entregue à tela.

Há um passo no `e2e.yml` que reinicia o Realtime depois do baseline e resolve isso. **Ele
existe desde o PR #327 — confira que continua lá antes de culpar o seu código:**

```bash
grep -c "Reiniciar o Realtime" .github/workflows/e2e.yml   # 1 = está lá
```

Na VPS o problema não existe: o `install.sh` aplica o baseline e só então o compose sobe os
serviços. É o CI que inverte a ordem.

⚠️ **Uma spec que navega com `page.goto()` antes de cada asserção NÃO exercita o canal** —
ela refaz o fetch e passaria mesmo com o tempo real morto. `inbox-quem-manda.spec.ts` é assim
(medido: `goto` nas linhas 174 e 272, asserções depois), e por isso ela não foi afetada pelo
defeito acima. Se a sua spec existe para provar tempo real, ela não pode recarregar depois de
abrir a tela — e vale afirmar `data-realtime-status="subscribed"` **antes** de provocar o
evento, senão um canal que suba tarde passa igual.

**A `degradacao-silenciosa.spec.ts` provavelmente está reprovando em silêncio hoje — e é
uma PREDIÇÃO, não uma medição.** Achado do QA nesta revisão, verificado por mim na fonte:

- Ela mata o socket de propósito (`routeWebSocket`, linha 113) e tem uma **pré-condição**
  antes da asserção que interessa (linhas 156-164): `expect(engolidos).toBeGreaterThan(0)`,
  cuja razão escrita é "se nenhum quadro de dados foi engolido, a entrega não foi morta e o
  teste não mediu degradação nenhuma".
- Mas ela é `test.fail()`, e o próprio arquivo avisa (linhas 89-92) que isso **esconde QUAL
  asserção falhou**: "uma cerca que falha na PRÉ-CONDIÇÃO parece idêntica a uma que falha no
  ponto certo". O escape é `CERCA_CRUA=1`.

Junte as duas com o defeito da publication: se o canal já não entrega nada, não há quadro de
entrega para engolir → `engolidos` fica 0 → a pré-condição reprova → e o `test.fail()` diz
"falhou como esperado". **A cerca estaria quebrada sem sinal.**

**O mecanismo foi FECHADO por leitura (QA, 2026-08-25) — cada elo é uma linha, nenhum é
inferência.** Verificado na fonte por mim:

```
ehEntrega()                        → só true se q[3] === "postgres_changes"
if (ehEntrega(...)) { engolidos++ }  ← é o ÚNICO lugar que incrementa
expect(engolidos).toBeGreaterThan(0) ← a pré-condição, antes da asserção que interessa
```

⚠️ **Sem número de linha, de propósito.** A primeira versão deste bloco citava `:105`, `:149`
e `:159` — e estava certa na branch onde foi escrita e errada na `main`, porque o próprio
cabeçalho que documenta isto empurrou o arquivo 31 linhas. O registro mudou o objeto que ele
descreve. Ache por `grep -n "function ehEntrega" tests/e2e/degradacao-silenciosa.spec.ts`.

Com a publication sem as tabelas, o servidor **nunca emite** quadro `postgres_changes` — emite
`join`, `phx_reply` e `heartbeat`, que são justamente os que o proxy deixa passar de propósito.
Logo `ehEntrega` nunca devolve true, `engolidos` fica 0, a pré-condição reprova, e o
`test.fail()` mostra "falhou como esperado".

**E a consequência é mais interessante que o bug** (formulação do QA): se a predição se
confirmar, aquela cerca esteve quebrada desde que o defeito da publication existe, e ninguém
podia ver — não por descuido, mas porque **o mecanismo que a protege de virar teatro (o
`test.fail()`) é o mesmo que escondeu que ela virou**. É uma cerca cujo desenho de segurança
criou o próprio ponto cego.

Como confirmar (ninguém mediu ainda): rodar `CERCA_CRUA=1 pnpm exec playwright test
degradacao-silenciosa.spec.ts` no CI antes e depois do passo de restart. Se antes ela falha na
pré-condição e depois no ponto certo, a predição se confirma — e o conserto do CI terá tirado
essa spec de um estado em que ela não provava nada.

**O que continua faltando nela, e não é o mesmo que a pré-condição:** não há controle
positivo estrito — nenhum caso com o canal VIVO afirmando que a tela **não** mostra o aviso.
A pré-condição garante que a sabotagem funcionou; ela não garante que o aviso é consequência
da sabotagem. Se o aviso fosse incondicional, a spec passaria idêntica. O QA estimou cinco
linhas para fechar isso, e a dívida é dele por escrito — não foi feita aqui porque a spec não
é deste PR.

**Registro de dívida, apontado pelo QA na revisão desta entrega:** enquanto o passo do
restart estiver só na branch do #327 e não na `main`, toda spec nova de tempo real nasce
quebrada no CI pelo motivo acima — e quem a escrever vai perder as mesmas horas.

**Evidência visual:** `evidence/inbox-tempo-real/mensagem-sem-reload.png` — a
conversa aberta com as mensagens das rodadas, cada uma entregue sem recarregar.

## O gate de CHANGELOG que falta — desenho combinado (2026-08-25)

**Nada no repo cobra que mudança de comportamento tenha entrada no CHANGELOG.** Esquecer é de
graça, e aconteceu duas vezes num dia: o PR #326 entrou na `main` sem linha nenhuma (a
normalização do Respondi altera dado do cliente em silêncio — telefone sem DDI vira
brasileiro), e o conserto do tempo real do inbox só não saiu pelo mesmo buraco porque o dono
mandou reconciliar com o time.

O QA (`Assistente e Testes`) vai escrever o gate. Desenho combinado numa revisão cruzada, com
as armadilhas já medidas — está aqui porque a conversa bateu no teto anti-loop do Espaço antes
do último ponto ser entregue.

**A armadilha que matou o primeiro desenho:** um teste em `tests/unit` que faça
`git diff origin/main...HEAD` **nasce cego**. O `actions/checkout` do `ci.yml` não tem
`fetch-depth`, então o clone traz UM commit e não há `origin/main` contra o que comparar — o
gate passaria vazio, verde sempre. *Gate que nasce cego é pior que gate ausente, porque
ninguém procura o que já tem cerca.*

**Forma acordada:**

| peça | o quê |
|---|---|
| `scripts/gate-changelog.ts` | a lógica; recebe a lista de arquivos tocados como argumento |
| `pnpm gate:changelog` | uso local, alimentado por `git diff --name-only origin/main...HEAD` (local TEM o histórico) |
| passo no workflow | alimentado por `github.event.pull_request.base.sha`, que o Actions dá de graça |
| o que cobra | **entrada em `[Não lançado]`**, nunca "o arquivo foi tocado" — um cobra o efeito, o outro o gesto |
| allowlist | **nomeada e travada por `toEqual([...])`**, como `tests/unit/branding.test.ts` — travar por contagem deixa trocar uma dívida por outra em silêncio |

**O ponto que ficou sem resposta, e a proposta:** como separar "mudou comportamento" de
"refactor puro" sem virar imposto. A ideia de cobrar só de quem toca `app/api` ou `app/app`
**falha no primeiro caso real** — medido: o PR #327 não toca nenhum dos dois (mexe em `lib/`,
`hooks/inbox`, `components/inbox`) e é a mudança mais visível ao usuário daquele dia. Falso
negativo silencioso.

Proposta alternativa: **inverter o ônus em vez de adivinhar**. Todo PR que toca código de
produto exige entrada; quem acha que não precisa **declara** (uma linha no corpo do PR ou no
commit, com o motivo) e o gate lê a declaração. Três ganhos: não há falso negativo silencioso
(não ter entrada passa a exigir ato consciente); a decisão fica **escrita e auditável**; e não
vira imposto, porque uma linha de declaração custa menos que uma linha vazia de changelog —
que é o risco real, já que ela polui a tela de produto do operador. Não é convenção nova: o
`tests/unit/navegacao-completude.test.ts` já aceita exceção **com justificativa escrita**.

## J19 — Quem instala em espanhol usa o sistema em espanhol? `[P0]` (2026-08-27)

Primeira impressão de quem instala fora do Brasil, que é o público do
espanhol: a pessoa escolhe o idioma na instalação e abre o produto. Se a tela
vier em português, ela conclui que a opção não funciona — e ela teria razão,
porque até este passe o seletor da organização era gravado no banco e **não era
lido por ninguém**.

**Como foi provado.** Supabase local pg17 com o `baseline.sql` (o que o
`install.sh` aplica, não a cadeia de migrations, que não sobe do zero), `next
build` + `next start` de produção, login com conta de teste real, cinco telas
percorridas pelo browser. Spec: `tests/e2e/i18n-espanhol-na-tela.spec.ts`.
Evidência: `evidence/i18n-es/01-inbox-em-espanhol.png` e
`evidence/i18n-es/02-inbox-de-volta-em-portugues.png`.

**Achados, todos consertados neste mesmo passe:**

1. **A troca se desfazia sozinha na primeira navegação.** O `revalidatePath`
   invalida o cache do servidor; o Router Cache do cliente guarda o layout de
   `/app`, que é quem monta o provider de idioma. Logo após o clique a tela
   mostrava o idioma novo, ao navegar voltava ao antigo, e só um reload
   acertava. `router.refresh()` melhora e não resolve — medido: a primeira
   navegação ainda vinha antiga, só a segunda vinha certa.
2. **Os rótulos do Índice de Atrito** (`lib/metrics/atrito.ts`) chegavam à tela
   sem passar por `t()`. São montados em lógica pura, e o guarda estático não
   os alcança porque `{par.titulo}` é expressão, não literal.
3. **"Atendente" e "Funil" crus** em `/app/metrics` — o guarda estático não os
   viu porque a régua dele é ortográfica (ç, ã, õ, lh/nh) e nenhuma das duas
   palavras tem acento. É o falso negativo assumido dele, e é a razão de os
   dois guardas existirem: o estático alcança todo arquivo, o e2e alcança o que
   a régua do estático não distingue.

**A data, que a primeira versão desta jornada declarava como não coberta,
passou a ser medida aqui.** Existe `lib/i18n/datas.ts`, e a spec reprova se
achar mês ou dia da semana em português com a interface em espanhol.

⚠️ Essa asserção nasceu VACUOSA, e o registro do porquê vale mais que ela: as
telas percorridas não imprimiam data por extenso naquele banco, então a régua
não tinha o que achar — sabotei a camada de idioma e o teste passou VERDE.
Hoje ela tem um **controle positivo** (exige achar data em português no retrato
inicial, senão falha dizendo que o problema é o teste) e uma **fixture** que
garante o dado: `ContactsTable` só escreve a data por extenso quando é de hoje
ou ontem, e fora disso imprime `dd/MM/yyyy` — idêntico nos dois idiomas.

**O que segue fora:** e-mail e o PDF de LGPD, com o motivo escrito em
`tests/unit/i18n-a-data-segue-o-idioma.test.ts`.

## A migração para o Tailwind 4 mudou 252 classes que ninguém sabia estarem mortas (2026-08-26)

Origem: subir `tailwindcss` de 3.4 para 4, com o config saindo do
`tailwind.config.ts` (deletado) para um `@theme inline` em `app/globals.css`.

**O achado que a migração destapou.** No v3, um modificador de opacidade sobre
cor declarada como `var(--…)` sem o marcador `<alpha-value>` fazia o Tailwind
**não emitir a regra** — a classe simplesmente não existia no CSS, em silêncio.
Todo token deste produto é `var(--color-*)`, então **62 classes distintas em 252
usos** eram letra morta: `bg-destructive/10` num aviso de erro não pintava fundo
nenhum, `border-destructive/30` caía na cor neutra da regra global de borda,
`text-muted-foreground/60` herdava a cor do pai. O v4 resolve opacidade por
`color-mix()`, que funciona com qualquer cor — então **as 252 passaram a pintar
o que quem escreveu queria desde o começo**.

Medido com o v3 real, e não deduzido: um `tailwindcss@3.4.19` de descarte,
alimentado com 7 classes, emitiu **4** — nenhuma das 3 com barra.

| caso | prioridade | estado |
|---|---|---|
| Tokens resolvem em claro e escuro depois do `@theme inline` | `[P0]` | **PASS**, medido por `getComputedStyle` em `tests/sonda-tailwind-4.ts`: `--color-bg` = `#faf9f6` claro / `#161510` escuro, e `body` acompanha |
| A auto-referência do `@theme inline` (`--color-bg: var(--color-bg)`) não vence o `:root` autoral | `[P0]` | **PASS.** A teoria é de cascata (sem layer vence layer); a medida é a linha acima. Congelado em `tests/unit/tailwind-tokens.test.ts`, que reprova se alguém embrulhar `:root` num `@layer` |
| `class="border"` sem cor continua na cor de borda do produto, e não em `currentColor` | `[P0]` | **PASS**: `rgb(231,227,218)` (claro) e `rgb(51,49,42)` (escuro) — os dois são o `--color-border` do tema |
| As classes de opacidade revividas pintam de verdade | `[P1]` | **PASS parcial**: `bg-muted/40` medido em elemento real do onboarding, com alfa `0.4` nos dois temas. O antes/depois confirma 25 bordas e 8 fundos que passaram de cor chapada / transparente para cor com alfa. As demais estão no CSS construído, mas **não foram medidas uma a uma na tela** |
| Onboarding completo (6 passos) em claro e escuro, instalação fresca | `[P0]` | **PASS**, 0 erro de console. Capturas em `evidence/tailwind-4/` |
| **ANTES/DEPOIS**: as duas versões contra o MESMO banco, comparadas elemento a elemento | `[P0]` | **PASS**. `tests/sonda-tailwind-4-antes-depois.ts` sobe v3 em `:3002` e v4 em `:3001`, casa cada elemento pelo **caminho estrutural no DOM** (não pelo `className`, que a migração renomeou) e reporta todo estilo computado que divergiu, mais o diff de pixel. Pares em `evidence/tailwind-4/{antes,depois}/`, números em `antes-depois.json` |
| Telas internas (`/app`, kanban, inbox, contatos) | — | **NÃO COBERTO.** Numa instalação fresca todas redirecionam para `/onboarding/welcome`; alcançá-las pede concluir o onboarding, o que pede WAHA e chave de IA. A sonda registra o redirecionamento em vez de fingir cobertura |
| O efeito visual das 252 revividas foi *revisto por um designer* | — | **NÃO MEDIDO.** A migração provou que passaram a pintar; não provou que cada uma pinta o que a tela precisa. Onde a intenção original estava errada, o erro agora está visível |

### O que a linha "NÃO COBERTO" acima custou: `text-accent-fg` (2026-09-10)

A tabela acima declara, desde 2026-08-26, que as telas internas de `/app` não
foram medidas — porque numa instalação fresca elas redirecionam para o
onboarding, e alcançá-las pede WAHA e chave de IA. **Um defeito morou exatamente
ali por duas semanas, e quem o encontrou foi uma clínica em produção.**

A classe `text-accent-fg` **nunca existiu**. O `@theme inline` faz a ponte com o
nome `--color-accent-foreground`; `--color-accent-fg` é o token do `:root`, e
token do `:root` não vira utilitário sozinho. Escrever `text-accent-fg` não é
erro — é NADA: a regra não é emitida, o elemento não recebe `color`, e o texto
herda a cor da página. Como a mesma `className` trazia `bg-accent`, que existe, o
resultado era fundo da marca com letra da página.

Medido no CSS que o dev server servia: `bg-accent` 24 vezes, `text-accent-fg`
**zero**. Numa instalação com marca escura (`#062b46`, cliente real) isso deu
escuro sobre escuro em 9 lugares de 6 arquivos — aba do histórico, dia de hoje na
grade, dia e horário escolhidos na marcação. Com a paleta Sage padrão o defeito
existia igual, só menos gritante, e por isso ninguém viu.

| caso | prioridade | estado |
|---|---|---|
| Toda classe de cor usada em componente corresponde a chave do `@theme inline` | `[P0]` | **PASS**, congelado em `tests/unit/tailwind-tokens.test.ts`. A guarda deriva a lista de proibidos do próprio CSS (token do `:root` sem ponte), não de lista digitada — no nascimento o conjunto era exatamente um: `accent-fg`. Sabotagem provada nas duas direções |
| A letra sobre `bg-accent` passa no contraste, nos dois temas, com marca de cliente | `[P0]` | **PASS** por medição de token: `#062b46` dá 14.57 no claro e 6.97 no escuro; a auditoria completa da marca deu **0 reprovas** em 18 + 26 pares |
| As telas internas de `/app` medidas na tela, em instalação com marca | `[P0]` | **CONTINUA NÃO COBERTO.** Este defeito foi achado por leitura de CSS e por print de usuário, não por sonda. A lacuna que o produziu segue aberta |

### O defeito que só o antes/depois encontrou: o rótulo colado no campo

O `space-*` inverteu o lado da margem — e isso não é cosmético:

```
v3:  .space-y-2 > :not([hidden]) ~ :not([hidden])   { margin-top }      ← filho SEGUINTE
v4:  :where(.space-y-2 > :not(:last-child))         { margin-block-end } ← filho ANTERIOR
```

Num grupo `<Label>` + campo, o filho anterior é o **rótulo**. E `<label>` nasce
`display: inline`, que **ignora margem vertical** — a margem do grupo evaporava.
Medido: todo grupo de formulário perdia exatamente um `--space-N`, e a tela de
boas-vindas ficava 24px mais curta, com rótulo colado no campo. Zero erro, zero
teste vermelho, no meio de 91 arquivos alterados.

Conserto em `components/ui/label.tsx`: `inline-block` na classe base. Não é
`block` porque medi os dois — `inline-block` preserva a largura shrink-to-fit que
o `inline` dava e fica a **4px** do que o v3 rendia, contra 10px do `block`.

| caso | prioridade | estado |
|---|---|---|
| O respiro entre rótulo e campo sobrevive à migração | `[P0]` | **PASS**, medido: 8px nos dois lados |
| Rótulo inline não volta | `[P0]` | **PASS**, `tests/unit/tailwind-tokens.test.ts` — e provado por sabotagem: revertendo a classe, o teste reprova |
| O `<label>` CRU tem o mesmo defeito, e o componente consertado não o alcança | `[P0]` | **PASS.** A sonda achou 1 na tela; a varredura estática achou **10** em 3 arquivos (`app/app/audit`, `webhooks/CapturasTab`, `onboarding/funil`), todos primeiro filho de `space-y-*`. Corrigidos, e a varredura virou teste — também provado por sabotagem. Confirmado depois na tela: **zero** filhos inline em container `space-*` nas 7 telas provadas |
| Diferença residual de 4px por grupo | — | **CONHECIDA e não fechada.** É o `leading-none` da própria classe do rótulo finalmente valendo — enquanto ele era `inline`, quem mandava na altura da linha era o strut do pai. Fechar exige tirar o `leading-none`: decisão de design, não de migração |
| `<option>` de `<select>` nativo perde 2px de `padding-left` e o fundo branco do popup | — | **MEDIDO, impacto visual NÃO PROVADO.** O preflight do v4 zera `padding` em `*` (o v3 não zerava). São 10 `<select>` no produto; o popup é desenhado pelo SO, então o Playwright não o captura |
| `outline-none` → `outline-hidden` muda `outlineStyle` de `solid` para `none` em 2 campos | — | **ESPERADO, não é regressão.** O v3 punha contorno transparente SEMPRE; o v4 só sob `forced-colors`. O indicador de foco visível sempre foi o `ring`, e a regra `forced-colors` do `globals.css` cobre o resto |
| Paleta default (amber, emerald) muda de sRGB para oklch | — | **NÃO MEDIDO** se o desvio é perceptível. São ~20 elementos, todos de aviso/estado |
| Telas internas (`/app`, kanban, inbox, contatos) | — | **NÃO COBERTO**, mesmo motivo de antes: instalação fresca redireciona para o onboarding |

### O risco que o dono do projeto nomeou antes da migração, medido

Na issue #239 o mantenedor deixou um aviso específico: uma varredura de "tokens
sem consumidor" apontaria `duration-fast/base/slow` como mortos, e deletar o
bloco `transitionDuration` **apagaria a transição de todo botão, input, textarea
e badge do produto** — em silêncio, com `typecheck`, `lint`, `test:unit`,
`invariants` e `build-and-size` verdes, porque `grep -rn toHaveScreenshot tests/`
devolve zero.

No Tailwind 4 o risco é maior que no 3, e por um motivo novo: **não existe espaço
de tema `--duration-*`**. Um `@theme inline` não tem onde declará-los, e a
tradução ingênua do config os perderia sem erro nenhum. Aqui eles viraram
`@utility` explícito em `app/globals.css`.

| caso | prioridade | estado |
|---|---|---|
| Botão e campo mantêm a duração de transição | `[P0]` | **PASS**, medido em elemento real nas duas versões ao mesmo tempo: `transitionDuration` = `0.12s` no `<button type="submit">` e no `<input type="email">` do login, idêntico em v3 e v4 |
| `duration-base` / `duration-slow` não aparecem no CSS construído | — | **ESPERADO, não é regressão.** Nenhum arquivo os usa, e o Tailwind só emite classe usada — no v3 era igual. O `--duration-slow` que o `.card-pulse` consome é a **variável**, não a classe, e continua no `:root` |

### As provas versionadas

Só os quatro pares que sustentam uma afirmação — o resto das capturas é artefato
de execução e não entra no repositório (a regra é de
`tests/unit/evidencia-citada.test.ts`, e ela reprovou esta entrega antes de eu
podar). Para regerar todas: suba as duas versões e rode
`tests/sonda-tailwind-4-antes-depois.ts`.

| par | o que ele prova |
|---|---|
| `tailwind-4/antes/02-onboarding-welcome-claro.png` → `tailwind-4/depois/02-onboarding-welcome-claro.png` | O respiro entre rótulo e campo. É aqui que o defeito do `<label>` inline aparecia: a página inteira 24px mais curta, três grupos colados |
| `tailwind-4/antes/02-onboarding-welcome-escuro.png` → `tailwind-4/depois/02-onboarding-welcome-escuro.png` | O tema escuro sobrevive à troca do `@theme inline` — mesma tela, tokens escuros resolvendo |
| `tailwind-4/antes/05-onboarding-ia-escuro.png` → `tailwind-4/depois/05-onboarding-ia-escuro.png` | O cartão de aviso âmbar, que concentra as classes de opacidade revividas e a paleta default que passou a oklch |
| `tailwind-4/antes/01-login-claro.png` → `tailwind-4/depois/01-login-claro.png` | A tela mais simples do produto, com borda, foco e anel — o controle: se algo básico tivesse quebrado, quebraria aqui |

**Armadilha que custou duas medições falsas.** Sonda que injeta `<div
class="p-7">` por JavaScript não mede nada: a classe nunca esteve na fonte, o
scanner nunca a viu, e o zero medido é artefato da sonda. Pelo mesmo motivo, o
primeiro elemento com `class="border"` da tela de login é o `<input>`
autofocado — ele casa `focus-visible:border-accent-500` e devolve a cor do
foco. A sonda só mede elemento real, e pula elemento em foco e elemento que já
traga classe de cor própria.

---

## O campo que oferecia hoje e o servidor recusava (2026-09-03)

Achado de varredura adversarial contra o PR #496, no SHA `f700f3e1`. Mesma tela
do #496 — **Conexões › Proteção de envio** —, campo ao lado do que ele acabara
de consertar, e o mesmo desfecho para quem opera: a ficha inteira deixa de
salvar.

`<input type="date">` fala em dia LOCAL; `AntiBanSheet` encaixa o dia escolhido
às 12h UTC (meia-noite viraria o dia anterior a oeste); e a guarda do schema
comparava esse encaixe com `Date.now()` — um DIA contra um RELÓGIO.

| régua | recusa começa | recusa para | quem sente |
|---|---|---|---|
| dia que a tela mostra (`America/Sao_Paulo`, UTC−3) | 03:00 UTC | 12:00 UTC | 00:00 às 09:00 no relógio de quem opera |
| dia UTC (o que o `max` do campo oferecia, vindo de `toISOString()`) | 00:00 UTC | 12:00 UTC | as primeiras 12 horas UTC do dia |

Medido varrendo as 48 meias-horas do dia com relógio falso, chamando o schema
real com a carga exata que a tela monta — não pela tela: **NÃO MEDIDO** pelo
browser num ambiente fresco estilo VPS. O que a varredura de horas prova é a
fronteira; o que ela não prova é o que o operador vê quando ela dispara.

**A lição, e ela não é sobre fusos.** O produto oferece o dia num campo e o
recusa no servidor: a mesma classe do controle decorativo, ao contrário — não é
o controle que não faz nada, é o limite do campo que promete o que a outra ponta
nega. Toda validação de data merece a pergunta *"as duas pontas falam do mesmo
dia, ou uma delas fala de instante?"*.

**Onde mais essa pergunta cabe** (levantado, **não medido**, e fora do escopo do
conserto): `lib/kanban/filters.ts` e `lib/automation/throttle.ts` derivam "hoje"
de `toISOString().slice(0, 10)`, que é o dia UTC. Se algum deles compara com dia
local, é a mesma classe.
## J21 — Uma loja no México escolhe sua moeda `[P0]` (2026-09-04)

Migration 0208 dá a `organizations` uma coluna `currency`; o resto do frente
(seletor, herança no catálogo, formatação) não valia nada sem provar pela tela
que a escolha sobrevive e que o preço sai do jeito certo — a mesma armadilha
que o seletor de idioma do perfil já teve antes desta feature: campo que
aceita clique e não muda nada.

Banco: `supabase/baseline.sql` reaplicado no Supabase local (idempotente —
`add column if not exists`, confirmado sem perda de dado na única organização
que já existia). `pnpm e2e:build && pnpm test:e2e -- moeda-da-organizacao`,
Chromium real, login com MFA real.

| Caso | Prioridade | Resultado |
|---|---|---|
| Trocar para peso mexicano em Configurações › Organização e RECARREGAR a página | `[P0]` | **PASS.** `#currency` mostra `MXN` depois do `page.reload()` — não só depois de salvar. Evidência: `evidence/moeda-da-organizacao/moeda-01-antes.png`, `evidence/moeda-da-organizacao/moeda-02-mxn-salvo.png`, `evidence/moeda-da-organizacao/moeda-03-mxn-apos-reload.png` |
| Produto cadastrado com a organização em MXN mostra o preço na convenção mexicana | `[P0]` | **PASS.** `$249.90` — ponto decimal, cifrão na frente. **Não** `MXN 249,90`, que era o que `comoMoeda()` (removida neste PR) mostrava: a asserção nega esse texto explicitamente, porque uma spec que só checasse "o preço apareceu" teria passado verde com o defeito antigo. Evidência: `evidence/moeda-da-organizacao/moeda-04-produto-mxn.png` |

**Achado de infraestrutura, não desta feature:** `pnpm e2e:build` falhou na
primeira tentativa com `Cannot find module '@tailwindcss/postcss'` — o merge de
`upstream/main` trouxe a migração para Tailwind 4 (`package.json` já
declarava a dependência), mas `pnpm install` não tinha rodado depois. `pnpm
install` + `pnpm build` (exit 0) resolveram antes de tentar o e2e de novo.

**Achado de doutrina, não desta feature:** o piso de Postgres mudou de pg17
para pg15 no mesmo merge (PR #422, `tests/unit/baseline-no-piso-do-postgres.test.ts`
novo). Conferido: a migration 0208 não usa nada exclusivo de pg17 (só `ADD
COLUMN`, `UPDATE`, `ALTER COLUMN`, um bloco `DO` com `pg_constraint`), e
`scripts/test-db.sh` já sobe `pgvector/pgvector:pg15` — os `pnpm test:db`
anteriores desta sessão já corriam contra o piso certo, mesmo antes deste
achado.

### [P0] Organizações: criar, convidar e alternar (comunidade 360)

- Porta: `TenantSwitcher` → **Gerenciar organizações**, inclusive com uma membership, somente platform admin.
- `organizacoes-criacao-convite-e-cache.spec.ts`: organização A única → formulário cria B e vínculo do criador → link copiável e validade sem Resend → inbox A→B→A com contatos distinguíveis e novo documento → responsável aceita convite e chega a B. Seeds exclusivos locais; nenhuma pessoa real recebe mensagem.
- Rodada de correção 1: navegador em produção verde; contatos verificados dentro de `[data-conversation-id]` (o banner de canal não vale como prova da lista). Evidência adicional da falha de troca registrada no relatório local da Task1.
- Recuperação após resposta perdida: três respostas reais pós-commit abortadas, novo clique conserva chave, ID e link; recibo legado forjado é ignorado pelo handler. Falha de rede na troca libera a guarda e mantém cookie, organização e inbox. Proteção do recibo (INSERT/UPDATE/DELETE/TRUNCATE e namespaces LGPD/MCP) coberta em `organizacoes-recibo-confiavel.test.ts`.
- Aceite preserva `invited_by`; replay não regrava papel ativo e convite anterior/legado não desfaz revogação. Prova no banco em `organizacoes-criacao-e-convite.test.ts`; resposta antiga em voo e troca de usuário cobertas em `organizacoes-cache-por-contexto.test.tsx`.
- Recuperação: falha de entrega mantém link; convite vencido pode ser reemitido em Equipe. Troca recusada mostra erro e mantém organização anterior. Onboarding conserva saída para outra organização (spec existente).
- Execução local em produção passou no commit `815f59ea`: criação, cópia real do link, aceite e A→B→A. Guarda de transição medida com `getBoundingClientRect`/`getComputedStyle`; sentinela confirma novo documento. Screenshots em `.superpowers/evidence/comunidade-360/` (`criacao-convite`, `transicao-para-A/B`, `inbox-volta-a`, `aceite-na-org-b`); comandos e limites em `.superpowers/sdd/comunidade-360/task-1-report.md`.


## Acompanhamento administrativo por sessão (Task2, 2026-09-05)

- [P0] Administração → organização B → acompanhamento full → dados B → editar contato → audit do ator real → sair → A sem cache antigo.
- [P0] Somente leitura B, inclusive administrador físico B: inbox navega sem marcar lida/enviar; API comum e administração recusam escrita.
- [P0] Expiração/revogação: nenhuma volta silenciosa a A; saída continua disponível após perder plataforma.
- Duas abas da mesma sessão acompanham início/fim e dados B/A; sessão distinta da mesma pessoa não recebe grant/contexto da observadora.
- [P0] B com onboarding incompleto abre shell com banner/saída em ambos os modos; acesso direto ao wizard retorna ao app, sem concluir setup.
- Receiver HTTP do transporte configurado confirma reconexão full (stop/create/start), readonly sem recepção e outra sessão operando A. Não é prova de envio de mensagem WhatsApp.
- Fonte de prova: `tests/e2e/suporte-temporario.spec.ts`, produção local: jornada ampliada passou em produção local (21,2 s), incluindo zero403 espontâneo, banner medido e screenshot sem toast residual.
- Achado visual: consulta auxiliar de automático exigia agent e gerava toast403 para viewer; hook passou a respeitar permissão efetiva e mantém dado desconhecido, sem ampliar RBAC.
- DB: `tests/invariants/suporte-temporario.test.ts` prova grant,TTL,MFA,restrições DML/RPC e callbacks; não confundir com a jornada frontend.


## Interface por membro e convite — comunidade 360

- [P0] Convite emitido pela tela com interface selecionada antes do aceite; sem serviço de e-mail o link permite entrar na home calculada. Replay do convite preserva ajuste posterior do administrador.
- [P1] Dois membros com mesmo papel veem apresentações diferentes. Outro administrador edita pela Equipe; evento real de Realtime atualiza a navegação sem logout nem perda de formulário aberto.
- [P1] Seleção apenas de destino hub-only mantém porta no desktop/mobile e resultados úteis no ⌘K; sino oculto não monta consulta. URL autorizada oculta continua acessível; endpoint privilegiado continua 403.
- Spec: `tests/e2e/interface-por-vinculo.spec.ts`; imagens/trace locais em `.superpowers/evidence/comunidade-360/`. Resultado executado e limitações ficam no report da Task3.


## Comunidade 360 — encerramento e memória (Task4)

Spec: `tests/e2e/encerramento-atendimento.spec.ts`. Banco Supabase aplicado pelo baseline, frontend de produção e receiver HTTP local. Execução final FIX3-r1: **2 casos passaram em 20,7s**, com traces persistentes em `.superpowers/evidence/comunidade-360/task4-browser-fix3-r1/` e screenshots carregadas inspecionadas.

| Caso | Prioridade | Prova |
|---|---|---|
| Fechar conversa preserva demanda e outro canal | P0 | UI Fechar, consulta estado e screenshot carregada |
| Registrar desfecho explicitamente | P0 | Formulário no painel vigente, revisão CAS |
| Novo inbound volta à fila com demanda nova | P0 | Ingestão persistida, fila, assumir e responder pelo composer |
| Memória mantém fatos e rotula histórico | P1 | Notas duráveis no painel; checkpoint/mensagens antigas fora do contexto corrente em teste DB |
| Trabalho antigo não envia após close/reopen | P0 | Tool e sink canônico contra receiver HTTP real; controle positivo do transporte |
| Concorrência e tenant | P0 | Invariantes DB: inbound simultâneo, CAS, dois tenants e merge com duas conexões |

Limite operacional: a revalidação acontece imediatamente antes do efeito. Um transporte que já aceitou a mensagem não é desfeito pelo encerramento posterior.


Task4 fix1 — `encerramento-atendimento.spec.ts` amplia a prova: formulário conserva seleção durante refetch; histórico de desfecho em ES; resposta a caso antigo registra aviso e referência preservados na Central, sem link cru e com zero envio extra (projeção autorizada de navegação pertence à Task5); silêncio usa mensagem persistida pelo PostgREST (legado/reabertura não autorizam, entrada nova vigente autoriza). Execução final passou; logs/evidência no relatório Task4. A corrida real close/refetch → conversa null → perda do formulário foi corrigida preservando draft e CAS capturada no painel. Troca real de contato/conversa descarta o draft; conflito exige Cancelar/reabrir. Browser aguarda atribuição efetiva (Atendente/Liberar, sem Sem responsável) antes de responder e também prova reabertura/fechamento manual.

Capturas selecionadas: `evidence/comunidade-360/task4-conversa-fechada-demanda-aberta.png`, `evidence/comunidade-360/task4-reaberto-respondido.png`, `evidence/comunidade-360/task4-caso-obsoleto-aviso.png` e `evidence/comunidade-360/task4-historico-es.png`.

### Comunidade 360 — Central de avisos com contexto (Task 5)

[P1] `tests/e2e/central-avisos-destino.spec.ts`: aviso de conversa → contexto real → F5 → Back ainda aberto → resolver → Resolvidos → reabrir; contato e referência removida; links sob RLS em `own`/`own_and_unassigned`, outro responsável e outro tenant; manager/admin/viewer e bearer sem sessão; destino autorizado mesmo oculto no menu; desktop/mobile com medidas e screenshot carregado. Executado em 2026-09-06: quatro cenários passaram no build de produção do QA isolado, incluindo clique que abre o dossiê do negócio no funil certo e mobile em espanhol. Provas selecionadas: `evidence/comunidade-360/task5-desktop.png` e `evidence/comunidade-360/task5-mobile.png`, com medidas JSON ao lado. Comandos, logs e limites em `.superpowers/sdd/comunidade-360/task-5-report.md`.

### Central de avisos — um assunto por linha (2026-12-06)

[P1] A aba de abertos mostra um assunto por linha (pior gravidade, quantos, desde quando); os avisos de um assunto só entram na página quando ele abre (10 de cada vez; acima de 50 abertos são buscados com `?kind=`, até 50 saem da leitura que a tela já fez), cada aviso com a sua gravidade, e o assunto inteiro pode ser resolvido de uma vez (`resolve-all` com `{ kind, ate }`: fecha o que a tela mostrava e grava `resolved_at`; o aviso que chegou depois da leitura continua aberto). Até 20 abertos tudo vem aberto e inteiro, que é o caso de toda instalação nova. Medido em 2026-12-06 em banco fresco (Supabase local com `baseline.sql`, `pnpm e2e:build` + `next start`), organização com 130 abertos: `tests/e2e/central-avisos-por-assunto.spec.ts` passou (assuntos fechados e nenhum aviso na página antes do clique, sino "130", o lote fecha só aquele tipo daquela organização, o aviso gravado depois da leitura fica; em 375 px nada passa da borda) e ficou vermelha com o corte `ate` retirado da rota. As onze specs que abrem a Central (`central-avisos-destino`, `central-avisos-resolver-em-lote`, `central-de-avisos-capacidades`, `roteamento-por-canal`, `cadastro-incorporado`, `agenda-clinicorp`, `agenda-presenca-recuperacao`, `encerramento-atendimento`, `aviso-de-credito-do-provedor`, `agenda-google-meet`, `sons-dos-avisos`) passaram no mesmo banco: 33 casos, um worker, exit 0. A tela de verdade, com esse banco, foi medida no Safari 27.2 em 1440 e 375: sem rolagem lateral, 10 avisos ao abrir o assunto e cada um com a gravidade, o "Ver mais" leva o foco ao primeiro aviso novo e nada salta nos segundos seguintes, a confirmação do lote cabe na tela, aba e sino vão de 130 a 104. Em 375 o único elemento além da borda é a última aba da faixa da seção, que rola de lado por desenho e é anterior a esta mudança. Com página de prova de dados fictícios (421 abertos em 10 tipos) a página caiu de 6.068 px para 793 px em 1440. Regras presas em `tests/unit/central-avisos-por-assunto.test.tsx`, `tests/unit/api-central-avisos-por-assunto.test.ts`, `tests/unit/central-avisos-resolver-em-lote.test.ts` e `hooks/ui/useFocoNaPrimeiraNova.test.tsx`. **Não medido:** acima de 1000 abertos (teto de leitura, declarado no código: a soma dos assuntos fica menor que o real); a largura 768 no Safari de verdade.

O link vem da projeção autenticada `lib/ai/inbox-destino.ts`; não muda o status do aviso. Modelos de canal abrem a área de templates de Conexões/Parceiro, e referências técnicas sem tela recebem orientação. O recorte humano do Radar passa a usar a RLS de lead/conversa na Task6, conforme contrato em `docs/architecture/ponte-agendamento-followup.md`.

## Comunidade 360 — Agenda, presença e recuperação (Task6)

Executado em 2026-09-06 no QA isolado, build de produção do produto `bfa2ab2f`, baseline fresco preservado e migrations até0224: **7 casos passaram em1,2min**, um worker e nenhum retry, na spec `tests/e2e/agenda-presenca-recuperacao.spec.ts` (basename registrado no CI). Originais e sete traces permanecem em `.superpowers/evidence/comunidade-360/task6-browser-r3/`; as duas rodadas anteriores não foram sobrescritas.

| Jornada | Prioridade | Prova executada |
|---|---|---|
| Inbox → compromisso → Central → detalhe antigo | P0 | Contato/conversa vinculados pela tela; cron abre aviso; snooze e presença humana com mensagem/ator persistidos |
| Datas PT/ES em navegador inglês/Honolulu | P1 | GET traz São Paulo; intervalo29/08 23h30→30/08 00h30 contrasta com29/08 16h30→17h30 do browser; seletor real troca idioma sem mudar instantes/autoria/revisão |
| Gestão configura prazos e falta recuperável | P0 | Configuração persistida; Faltou → evento pending → cron drain → done/recibo started → UI; replay conserva inscrição e inbound interrompe |
| Ausência de configuração e outro fluxo ativo | P0 | Impedimento terminal legível, sem começar recuperação tardia quando a vaga abre |
| Receiver com inline/daemon e interrupção no preparo | P0 | Nos dois sentidos, um recebimento e um avanço por intenção mesmo após callback indisponível; aquisição antiga não envia;1001 pendências antes do protetor não escondem proteção; PG/Supabase concordam e nenhum envio novo ocorre |
| Radar com RLS real | P0 | Lead fora do pool frio, demanda sem lead com conversa visível, own/own_and_unassigned e gestão/suporte; contagens respeitam acesso |
| Duas sessões e rascunho antigo | P0 | Outra sessão remarca; polling bloqueia cancelamento até descarte/revisão; confirmação atual cancela; cleanup termina sem erro |

Achado visual da primeira rodada: detalhe PT usava idioma/fuso do navegador. FIX4 usa idioma canônico e fuso existente do compromisso, incluindo dia final; três controles de draft/CAS permanecem. As seis capturas carregadas finais foram abertas pelo autor/controlador, e o controlador confirmou ausência de novo defeito no recorte. Painel desktop:384px dentro de viewport1280, scrollWidth=clientWidth=383; mobile:292,5px dentro de390, scrollWidth=clientWidth=292; visibility=visible em todas.

Evidências selecionadas, copiadas sem edição dos originais:

- Presença: `evidence/comunidade-360/task6-presenca-desktop.png` e `evidence/comunidade-360/task6-presenca-mobile.png`.
- Datas em português: `evidence/comunidade-360/task6-datas-pt-BR-desktop.png` e `evidence/comunidade-360/task6-datas-pt-BR-mobile.png`.
- Datas em espanhol: `evidence/comunidade-360/task6-datas-es-desktop.png` e `evidence/comunidade-360/task6-datas-es-mobile.png`.
- Medidas, origem e SHA256 das seis capturas: `evidence/comunidade-360/task6-medidas.json`.

Prova DB integral preservada:166 arquivos/1310 casos passaram, mais1expected fail/1skip, com INSTALL/UPDATE PG15 e teardown. Cobre desfecho/CAS/recibo privado, inbound fora de ordem, transação anterior à confirmação, loop/callback velho, retenção, lease/retry/aviso e isolamento/ACL. Nenhum SQL mudou no FIX4. Receiver HTTP é real e local; não prova pareamento/entrega de WhatsApp real, consentimento Google ou convite entregue. Logs e reconciliação em `.superpowers/sdd/comunidade-360/task-6-report.md`.

## Comunidade 360 — Seleção de agendas e reconciliação Google (Task7)

**Jornada executada:2casos PASS em25,0s,exit0**, output local `task7-browser-r2`, build de produção6726941e e Supabase55431/55432. `tests/e2e/agenda-google-sync.spec.ts` está registrada no CI. Usa sessão real do produto e receiver HTTP controlado, sem conta Google externa. O controlador abriu as nove capturas finais e medidas, sem novo achado visual; validação concluída, aguardando re-review FIX4/aprovação da Task7.

| Jornada | Prioridade | Resultado observado |
|---|---|---|
| Selecionar fontes e destino entre contas | P0 | PASS — salva pela tela e espera PATCH200/refetch; um destino na segunda conta, reader sem escrita. Cartão/10h bloqueados e12h disponível → fonte desmarcada → cartão some,10h abre confirmação e12h/cache permanecem; desktop/mobile medidos |
| Retentar publicação indisponível | P0 | PASS — botão do detalhe → RPC autenticada → mesma consulta de candidatos do cron contra PostgREST, após50 vínculos anonimizados → executor com receiver HTTP → sucesso visível |
| Horários divergentes | P0 | PASS — intenção local usa slot oferecido pela rota canônica; mudança remota gera comparação → escolha pela tela aplica horário Google e conserva título e tupla original, apesar da troca de destino; sem PATCH remoto adicional |

Capturas versionadas, sem edição e idênticas aos originais:

- Fonte ocupada: `evidence/comunidade-360/task7-fonte-ocupada-grade.png` e `evidence/comunidade-360/task7-fonte-ocupada-horarios.png` —12h enquadrado no painel.
- Seleção salva: `evidence/comunidade-360/task7-selecao.png` e `evidence/comunidade-360/task7-selecao-mobile.png`.
- Fonte retirada: `evidence/comunidade-360/task7-fonte-retirada-grade.png` e `evidence/comunidade-360/task7-fonte-retirada-horarios.png` —10h selecionado e12h preservado.
- Publicação e decisão: `evidence/comunidade-360/task7-publicado.png`, `evidence/comunidade-360/task7-conflito.png` e `evidence/comunidade-360/task7-resolvido-mobile.png`.

`evidence/comunidade-360/task7-medidas.json` registra origem, SHA256 e medidas das nove capturas, sem overflow horizontal. O controle12h tem altura44 e interseção integral com a viewport nos dois painéis. A r1 e seus dois diagnósticos de fixture/espera foram preservados, com reconciliação em `.superpowers/sdd/comunidade-360/task-7-report.md`; nenhuma assertion ou regra de produto foi relaxada para fechar a r2.

Gates de produto preservados: unit integral706arquivos/7622PASS+1expected fail; DB integral169arquivos/1348PASS+1expected fail+1skip, INSTALL/UPDATE PG15; typecheck/lint/cercas/build verdes. Claims, callbacks tardios, escrita aceita sem resposta, edição local concorrente, RSVP/412, cursor e redação são exercitados contra banco e receiver. FIX4 passou typecheck/lint da spec e browser no mesmo build. AfterAll e sonda0|0 confirmaram limpeza; app/receiver efêmeros encerrados.0224/0225 aplicadas e imutáveis no QA. Receiver local comprova transporte/estados; não comprova consentimento Google real, pareamento WhatsApp ou convite entregue.

## Comunidade 360 — Google Meet e entrega transacional (Task8)

Browser r3 passou **2 jornadas/30,0s**, appprodução3013, sessão e PostgREST reais no QA55431/55432, com receivers HTTP locais. Produto8539a815 e spec b73cc573. Root abriu e aprovou as nove capturas e suas medidas; os defeitos de consulta de telefone e destino da Central encontrados em r2 foram corrigidos e receberam regressões. Não se alega conta Google real, OAuth, convite externo ou entrega na rede WhatsApp.

| Caminho | Prioridade | Prova atual |
| --- | --- | --- |
| Link pendente, pronto, copiar/abrir e falha/retry | P0 | UI cria por slot oferecido, mostra pending sem URL, recebe ready do executor, expõe href válido e copia para clipboard real; failure/retry chega pela Central e preserva identidade Google |
| Autorização de entrega com destino visível | P0 | UI mostra Maria Meet antes do clique; consumer real entrega ao chat e à sessão da fixture, revision/request observados conferidos. SQL prova owner/ator/org/suporte/MFA negativos, sem ampliar o browser |
| Canal indisponível e replay | P0 | Consumer/gates/ledger/handler/adapter reais com SQL e receiver HTTP local; queued não significa sent; aceite anterior reconcilia mesmo após expirar/remover autorização de IA, sem HTTP novo, enquanto ausência de aceite continua bloqueada |
| Atendimento encerra/reabre | P0 | UI fecha; inbound canônico reabre MESMO UUID; novo clique cria outra intenção/job e segundo POST. Ledger accepted real e job done antigos permanecem byte-equivalentes em seus snapshots; fronteira original preserva no-op |
| Link solicitado por humano em conversa sob controle humano | P0 | UI autoriza e HTTP chega com assignee user, silêncio, force_human e allowlist preservados. Dois payloads medem texto, destinatário e sessão. Booking automático bloqueado e demais negativos seguem medidos em DB |
| Aquisição antiga/cancelamento/redação concorrente | P0 | Reclaim e cancelamento antes do sink barram POST; redação durante POST aceito impede callback reidratar link/prévia |
| Solicitação Google incerta | P0 | POST aceito sem resposta conserva requestId; GET reconhece recibo sem reconhecer remarcação ainda não enviada |
| Acesso LGPD aos novos dados | P0 | Coletor paginado com tenant/titular/referência validada; testes renderizam PDF real, extraem entregas/avisos em múltiplas páginas e preservam controlador/DPO, sem payload/claim/marca |

| Captura inspecionada | Evidência |
| --- | --- |
| Pending desktop | `evidence/comunidade-360/task8-pending-desktop.png` |
| Pending mobile | `evidence/comunidade-360/task8-pending-mobile.png` |
| Ready/copiar desktop | `evidence/comunidade-360/task8-ready-desktop.png` |
| Ready mobile | `evidence/comunidade-360/task8-ready-mobile.png` |
| Envio concluído | `evidence/comunidade-360/task8-sent-desktop.png` |
| Nova autorização após reabrir | `evidence/comunidade-360/task8-reopened-mobile.png` |
| Falha desktop | `evidence/comunidade-360/task8-failure-desktop.png` |
| Falha mobile | `evidence/comunidade-360/task8-failure-mobile.png` |
| Retry concluído mobile | `evidence/comunidade-360/task8-retry-ready-mobile.png` |
| Prévia do PDF LGPD | `evidence/comunidade-360/task8-lgpd-export-preview.png` |

`evidence/comunidade-360/task8-medidas.json` contém origem, hashes e medidas reais. Seção Meet com335px no desktop1440 e243,5px no mobile390; sem overflow horizontal, controles na viewport. A aquisição do job no browser é SQL manual restrita à fixture: prova consumer/ledger/HTTP, não o scheduler completo. Incerteza, opt-out, revogação, claim antigo, cancelamento e redação durante HTTP permanecem nas provas DB/receiver; não são atribuídos às duas jornadas UI.

Testes: `tests/e2e/agenda-google-meet.spec.ts`, `tests/invariants/agenda-meet.test.ts`, `tests/invariants/agenda-meet-export.test.ts`, `tests/unit/agenda-meet*.test.ts*` e `tests/unit/lgpd-pdf-meet.test.ts`. Unit integral710arquivos/7671PASS+1expectedfail; DB integral171arquivos/1386PASS+1expectedfail+1skip, INSTALL/UPDATE PG15. Após o reparo runtime,75casos focados/type/lint e novo build/browser passaram; sem repetição do DB sem delta SQL.0226 aplicada/imutável no QA, junto com0224/0225. Limpeza0organizações/0usuários meet-ui, app/receivers/pools encerrados e namespace demo preservado. Histórico e limites completos em `.superpowers/sdd/comunidade-360/task-8-report.md`.

### Autonomia e revisão de respostas (Task9)

- [P0] Agente sem publicação: salvar versão, testar cenário e ver candidata/propostas sem mensagem operacional. Mesmo ritual de abertura, compactação e fechamento; provedor controlado deve ser identificado como tal.
- [P0] Recuperação do agente legado: escolher canal/modelo/credencial explicitamente; preservar prompt/RAG e qualquer versão humana existente. Falta de configuração mostra reparo, nunca “no ar”.
- [P1] Assistido: inbound gera sugestão; editar/aprovar/rejeitar na conversa. Aprovação autoriza só texto e preserva autonomia/assignment/silêncio; mudanças de contexto tornam a sugestão obsoleta.
- [P1] Pausar e retomar: ponteiro publicado permanece; assistência manual continua. Troca de modo em voo impede efeitos automáticos obsoletos.
- Provas Task9 em preparação: `tests/invariants/autonomia-replies.test.ts`, `lib/agent-engine/agent/preview.test.ts`. Evidência browser será registrada após revisão e aplicação da migration0227 no QA.


## Comunidade 360 — aceite integrado de 2026-09-06

Produto `7f1d0f3e`, integrado à main `ca895850`: as dez specs de organizações, suporte, interface por vínculo, encerramento, Central, presença/recuperação, Calendar, Meet, autonomia assistida e roteamento passaram juntas: **22 casos em 3,7 minutos**. A execução usa build de produção `F0cVqvOg8JuwVlWss4ijk`, banco QA local e receivers HTTP controlados; não comprova OAuth externo, WhatsApp pareado ou qualidade de modelo externo.

Evidência local preservada em `.superpowers/evidence/comunidade-360/final-qa-targeted-r4/` e log `.superpowers/sdd/comunidade-360/final-qa-targeted-r4.log`. A rodada inclui atualização concorrente da interface sem perder formulário, sugestão obsoleta sem confirmação antiga de sucesso e encerramento de suporte com retorno ao contexto original.

Validação integral do mesmo produto: 733 arquivos unitários / 7.911 casos aprovados + 1 falha esperada; 184 arquivos de banco / 1.466 casos aprovados + 1 falha esperada e 1 ignorado, com INSTALL e UPDATE; tipos, lint (0 erros, 344 avisos) e build aprovados. `lint:channels`, validadores shell e conferência de release também passaram. Os checks remotos continuam sendo condição do merge pelo revisor da PR #613.

## J23 — Clientes pela agenda: o administrador liga, e quem tem horário vira cliente `[P1]` (2026-09-15)

Contribuição de @423313 (PR #867), com a decisão do dono: a regra nasce
**desligada** em toda organização, e só um administrador a liga, em
Configurações › Tipos de agendamento (migration 0262). A porta secundária é o
rodapé da tela de Funis, que diz onde ligar enquanto estiver desligada.

Spec: `tests/e2e/cliente-pela-agenda.spec.ts` (organização e admin próprios,
criados e apagados pela spec — ligar a regra na organização compartilhada do CI
etiquetaria os contatos das outras specs). Banco: `tests/invariants/cliente-nasce-do-agendamento.test.ts`.

| Caso | Prioridade | Resultado |
|---|---|---|
| J23.1 Marcar horário para um contato PELA AGENDA com a regra desligada: a lista de Contatos não mostra selo "Cliente", a célula Tags da linha não tem "cliente" e a ficha não tem o chip nem "Cliente desde" | `[P1]` | **PASS** — `evidence/cliente-pela-agenda/1-contatos-regra-desligada.png` |
| J23.2 Configurações › Tipos de agendamento (pelo hub) mostra "Desligado: …"; ligar abre a confirmação que diz que religar tira a etiqueta de quem ficou sem horário e que desligar não tira a etiqueta | `[P1]` | **PASS** — `evidence/cliente-pela-agenda/2-regra-desligada.png`, `evidence/cliente-pela-agenda/3-confirmacao.png` |
| J23.3 Confirmar: "1 contato ganhou a etiqueta “cliente”."; o interruptor fica `aria-checked=true`, habilitado e com opacidade 1 (medido por `getComputedStyle`) | `[P1]` | **PASS** — `evidence/cliente-pela-agenda/4-regra-ligada.png` |
| J23.4 Ligada: selo "Cliente" na lista, filtro "cliente" acha o contato, ficha mostra "Cliente desde" com a data do primeiro horário que conta — o dia em que se combinou, ou o dia do atendimento quando ele for mais antigo —, nunca uma data futura, Funis oferece "Funil de clientes" | `[P1]` | **PASS** — `evidence/cliente-pela-agenda/5-contatos-filtro-cliente.png`, `evidence/cliente-pela-agenda/6-ficha-cliente-desde.png` |
| J23.5 Marcar o funil de clientes, RECARREGAR: o selo "Clientes" e o botão "Deixar de ser funil de clientes" continuam | `[P1]` | **PASS** — `evidence/cliente-pela-agenda/7-funis-com-funil-de-clientes.png` |

Execução (2026-09-15): build de produção (`pnpm e2e:build`) da árvore
`f1fa08a19` + a spec, Supabase local próprio com o `baseline.sql` aplicado
(`ON_ERROR_STOP=1`, 0 erros), Chromium real, `next start`. 1 passed.

**Controle da spec:** com o trigger sabotado para ignorar o interruptor (no
banco do teste, restaurado depois), a spec reprova — em J23.3, e não em J23.1
como eu previra: o selo da lista é escondido pela própria regra desligada
(`ActiveOrg.cliente_pela_agenda`), então o contato etiquetado indevidamente só
aparece quando ligar diz "Nenhum contato tinha horário marcado ainda".

**Achado da própria spec, não do produto:** a primeira versão conferia o botão
de Funis com `toContainText`, que não exige visibilidade — passou com a tela
ainda no esqueleto do `loading.tsx` (o conteúdo chega num `<div hidden>` do
streaming), e a evidência capturada era o esqueleto. Agora a spec espera
`toBeVisible` antes do texto. Uma rodada caiu por 504 do GoTrue local sob carga
da máquina (`AuthRetryableFetchError`, média de carga 24); a seguinte passou sem
nenhum 504.

O que a tela NÃO prova, e onde está provado: cancelado e falta não contam, a
etiqueta tirada à mão não volta, o `contact.tag_added` no formato do app, a
classificação do histórico só da organização que liga e sem evento, e quem pode
ligar (admin, MFA, suporte) — todos no invariante acima, contra Postgres real.

**Rodada 2 (2026-09-15), sobre os achados da revisão.** Execução: build de
produção da árvore `88461bda5`, Supabase local próprio (project `fx867-e2e`,
portas 556xx) com o `baseline.sql` aplicado (`ON_ERROR_STOP=1`, 0 erros),
Chromium real, `next start` na 3867. 1 passed (23s). A evidência 6 agora mostra
"Criado em 15/09/2026 · Cliente desde 15/09/2026" — a da rodada 1 mostrava
"Cliente desde 21/09/2026", o dia do horário, que ainda não tinha chegado.

Controles, cada um com a previsão escrita antes:

- **E2E-S1** (o trigger ignora o interruptor, no banco do teste, restaurado
  depois): reprova no **J23.1**, na célula Tags (`toHaveCount(0)`, recebido 1).
  Na rodada 1 esse passo não reprovava, porque só olhava o selo que a tela
  esconde por `ActiveOrg`.
- **E2E-S2** (`/app/kanban` sem `is_client_pipeline` no select, build
  refeito): reprova no **J23.5**, depois do reload ("Funil de clientes" onde
  devia estar "Deixar de ser funil de clientes"). Sem o reload, passava.

Duas rodadas caíram antes da verde por carga da máquina (média 25–42, de outras
sessões): um 502 do Kong em `fn_support_context` (`recv() failed (104:
Connection reset by peer)` do PostgREST), que a rota do funil devolve como 503
`upstream_unavailable`, e 504 do GoTrue em `/auth/v1/user`. Nenhuma das duas
falhas tocou código desta feature; a terceira rodada, com a carga em 12, passou.

**Rodada 3 (2026-09-15), sobre os achados da segunda revisão.** Três defeitos
achados executando, nenhum deles alcançável pela spec atual — e é isso que os
torna interessantes de registrar aqui:

- **A frase da tela sobre a agenda que só tem cancelamento.** Organização cujo
  único contato TEM horário marcado, todos cancelados: o corpo da RPC era
  `{ganharam: 0, perderam: 0, clientes: 0}` — três números idênticos aos de uma
  agenda vazia — e a tela dizia "Nenhum contato tinha horário marcado ainda".
  Numa clínica com cancelamentos é a primeira frase depois de ligar. Provado e
  guardado em `components/agenda/ClientePelaAgenda.test.tsx` (o corpo agora tem
  um quarto número) e no invariante I38. **A spec não alcança**: ela monta uma
  organização com um horário que CONTA, e montar a agenda só de cancelamento
  seria uma segunda organização inteira pela tela.
- **A etiqueta que a equipe repõe à mão.** O sistema a tirava no cancelamento
  seguinte, porque o dono só era reconciliado quando a data mudava. Invariante
  I34 (e I34b, o par). **A spec não alcança**: são quatro edições de etiqueta
  pela tela de Contatos, com um cancelamento no meio.
- **As três colunas gravadas por sessão.** Um `viewer` da própria organização
  gravava `first_service_at = '2019-01-01'` com `UPDATE 1`. Invariante I36 (e
  I37, o par). **A spec não alcança**: nenhuma tela oferece essa escrita — o
  caminho é a API/PostgREST, e o que a fecha é um trigger.

Não houve rodada nova de Playwright nesta rodada 3: nenhuma das três mudanças de
comportamento é alcançável pela jornada da spec, e a única mudança de TEXTO na
tela (a frase nova e a das automações) é medida pelo teste de componente. O que
a rodada 2 provou pela tela continua valendo — a árvore mudou o corpo da RPC,
não o caminho que a spec percorre.


## J23b: Pacientes pelo cadastro, quem já tem cadastro entra pelo funil de clientes `[P1]` (2026-10-13)

Segunda regra de cliente (migration 0360), independente da J23 e também
**desligada** por padrão: com ela ligada, o contato ligado a um paciente do
prontuário ou com CPF guardado nasce no funil de clientes ao escrever. A porta é
a mesma tela (Configurações › Tipos de agendamento), logo abaixo da J23. Não põe
etiqueta nem data em contato nenhum.

Spec: `tests/e2e/paciente-pelo-cadastro.spec.ts` (organização, admin, canal e
funil próprios; a mensagem entra pelo webhook do WhatsApp, o caminho de
produção). Banco: `tests/invariants/paciente-pelo-cadastro.test.ts`. Tela em
unidade: `components/agenda/PacientePeloCadastro.test.tsx` e
`tests/unit/cliente-pela-agenda-na-tela.test.tsx`.

| Caso | Prioridade |
|---|---|
| J23b.1 Desligada: contato com CPF ou vínculo com o prontuário não tem selo "Cliente" na lista | `[P1]` |
| J23b.2 Ligar mostra, ANTES de confirmar, quantos contatos têm cadastro, que nenhum é alterado e que não há funil de clientes marcado; a prévia não grava | `[P1]` |
| J23b.3 Confirmar: "Ligado: …", o aviso de funil ausente fica na tela, `settings.crm` ganha só a chave, nenhuma etiqueta entra e a auditoria registra a contagem | `[P1]` |
| J23b.4 Ligada: selo "Cliente" para quem tem cadastro, nenhum para quem não tem; a ficha diz "Pelo cadastro de paciente" e não mostra "Cliente desde" | `[P1]` |
| J23b.5 Funis: com só esta regra ligada dá para marcar o funil de clientes, e o rodapé fala do cadastro | `[P1]` |
| J23b.6 Mensagem pelo webhook: paciente com CPF e paciente do prontuário nascem no funil de clientes; quem não tem cadastro, no de entrada | `[P1]` |
| J23b.7 Desligar não pede confirmação; quem escreve depois nasce no funil padrão, e o card que já existia não se move | `[P1]` |

Para saber se a spec passa hoje, rode-a (o resultado de uma data envelhece):
`pnpm exec playwright test tests/e2e/paciente-pelo-cadastro.spec.ts`.

**Limite conhecido:** paciente que escreve de um número que não está no cadastro
é um contato novo para o CRM e entra pelo funil padrão. A regra não tenta casar
identidade.

## Lote 11 da triagem, em ambiente fresco estilo VPS (2026-09-15)

QA visual da integração `integracao/triagem-15set-l11` no SHA `d82366250`: os PRs
**#867** ("clientes pela agenda", @423313) e **#897** (o título do compromisso
pessoal do Google sai do alcance do colega, @webtecnica — issue #892). Provas e
receita completa do ambiente em `evidence/triagem-15set-l11/README.md`.

Ambiente: Supabase local pg **17.6** próprio (`qa-l11`, portas 6132x) montado **só
pelo `supabase/baseline.sql`** (`ON_ERROR_STOP=1`, exit 0), chave de cifra semeada
como o kit faz, dona por `scripts/bootstrap-owner.ts`, **onboarding concluído pela
tela**, `pnpm e2e:build` exit 0 (399 s) + `next start`, e **os envs opcionais
ausentes** — sem Resend, sem Google, sem chave de IA, sem Redis. Chromium real em
`America/Sao_Paulo`/`pt-BR`.

Esta rodada é complementar à J23 acima, que exercita a spec `cliente-pela-agenda`
numa organização própria: aqui o banco é o de uma **instalação recém-feita**, e o
que se mede é o que a spec não alcança — o caminho pela navegação, o ciclo
completo da automação com drenagem de cron de verdade, o papel `agent`, 400 px e
tema escuro, e a privacidade do #897 com dois logins distintos.

| Caso | Prioridade | Resultado |
|---|---|---|
| L11.1 O banco recém-instalado pelo baseline já traz as três colunas da 0262, os quatro gatilhos, as três funções, a view **sem** `title` e `has_column_privilege(authenticated, …, title, SELECT) = false` | `[P0]` | **PASS** — tabela no README |
| L11.2 `organizations.settings` de uma organização nova **não tem** `crm.cliente_pela_agenda`: a regra nasce desligada | `[P0]` | **PASS** |
| L11.3 Com a regra desligada, marcar horário pela Agenda para um contato não dá etiqueta, não dá "Cliente desde" e não escreve `first_service_at` | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-01-marcado-com-a-regra-desligada.png`, `evidence/triagem-15set-l11/867-02-ficha-sem-etiqueta-regra-desligada.png` |
| L11.4 Chegar ao interruptor **pela navegação**: barra lateral › Configurações › SUA EMPRESA › Tipos de agendamento | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-04-hub-de-configuracoes-tipos-de-agendamento.png`, `evidence/triagem-15set-l11/867-05-interruptor-nasce-desligado.png` |
| L11.5 Ligar como admin: confirmação antes, "2 contatos ganharam a etiqueta"; quem tinha horário que conta ganha etiqueta e "Cliente desde"; **quem só tinha horário cancelado não ganha** | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-06-confirmacao-antes-de-ligar.png`, `evidence/triagem-15set-l11/867-07-ligado-com-o-resultado.png`, `evidence/triagem-15set-l11/867-08-ficha-marina-cliente-desde.png`, `evidence/triagem-15set-l11/867-09-ficha-bruno-so-cancelado-sem-etiqueta.png` |
| L11.6 A equipe tira a etiqueta à mão e marca **outro** horário: a etiqueta não volta (`client_tag_by_system` vai a `null` e fica) | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-21-tirando-a-etiqueta-a-mao.png`, `evidence/triagem-15set-l11/867-22-helena-sem-a-etiqueta.png`, `evidence/triagem-15set-l11/867-23-a-etiqueta-nao-volta.png` |
| L11.7 Automação criada **pela tela** ("quando um contato ganhar a tag `cliente`, adicionar `recepcao-de-cliente`"), primeiro horário de um contato novo, **drenagem pelo endpoint de cron com o segredo** (`scanned 7, done 7`): a automação executa, aparece no histórico e o efeito chega à ficha | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-14-automacao-quando-ganhar-a-etiqueta.png`, `evidence/triagem-15set-l11/867-16-automacao-ligada.png`, `evidence/triagem-15set-l11/867-19-historico-da-automacao.png`, `evidence/triagem-15set-l11/867-18-diego-com-a-etiqueta-da-automacao.png` |
| L11.8 Desligar não tira etiqueta de ninguém (tabela idêntica antes/depois, sem diálogo); religar não repõe a que a equipe tirou | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-27-desligado-ninguem-perde-a-etiqueta.png`, `evidence/triagem-15set-l11/867-28-religado-a-etiqueta-tirada-a-mao-nao-volta.png` |
| L11.9 `agent` vê a seção mas o interruptor está **desabilitado**, com "Só um administrador pode mudar essa regra."; clique forçado não muda o banco | `[P1]` | **PASS** — `evidence/triagem-15set-l11/867-25-atendente-nao-liga-o-interruptor.png` |
| L11.10 A tela do interruptor em **400 px, tema escuro**: `scrollWidth` 400 = `clientWidth` 400, 0 elementos fora da tela | `[P2]` | **PASS** — `evidence/triagem-15set-l11/867-26-interruptor-400px-tema-escuro.png` |
| L11.11 **#897** Atendente criada 100% pela tela (convite › link copiável sem Resend › criar conta › confirmação na caixa local › Inbox) | `[P0]` | **PASS** — `evidence/triagem-15set-l11/897-02-link-do-convite-na-tela.png`, `evidence/triagem-15set-l11/897-06-atendente-dentro-do-sistema.png` |
| L11.12 **#897** Nenhuma tela da Atendente mostra o título do compromisso pessoal da dona — varrido em `innerText` **e** no `outerHTML` inteiro, nas visões Semana, Dia, Mês, na semana do evento e no painel de marcar | `[P0]` | **PASS** — `evidence/triagem-15set-l11/897-07-atendente-agenda-semana.png`, `evidence/triagem-15set-l11/897-08-atendente-semana-do-evento.png`, `evidence/triagem-15set-l11/897-09-atendente-segunda-21-sem-as-10h.png` |
| L11.13 **#897** Pela REST com o token de sessão da Atendente: `title` na tabela → `42501`; `title` na view → `42703`; `select=*` na view → a linha sem título. **Controle positivo**: a chave de serviço lê o título | `[P0]` | **PASS** — tabela no README |
| L11.14 **#897** Para a dona nada quebrou: 1 bloco "Ocupado" na semana, GET com `titulo: "Ocupado"`, painel sem 10:00/10:30 — e ela também não alcança o `title` | `[P1]` | **PASS** — `evidence/triagem-15set-l11/897-11-dona-semana-do-evento.png`, `evidence/triagem-15set-l11/897-12-dona-segunda-21-sem-as-10h.png` |
| L11.15 Regressão do lote 10: a Atendente não recebe 10:00/10:30 e o encaixe 10:15 é recusado com `422 agenda_horario_indisponivel`, sem citar o título | `[P1]` | **PASS** — `evidence/triagem-15set-l11/897-10-atendente-encaixe-1015-recusado.png` |
| L11.16 Regressão: "Outro horário" num encaixe livre (`201`, "Marcado.") e `/admin/meta` abre (`200`) | `[P2]` | **PASS** — `evidence/triagem-15set-l11/regr-01-encaixe-1515-marcado.png`, `evidence/triagem-15set-l11/regr-02-admin-meta-carrega.png` |

**Nenhum defeito no código do lote.** Dois achados anteriores a ele, com o detalhe
e as medidas no README:

1. O contato criado de dentro do painel de marcar leva alguns segundos para
   aparecer em "Quem será atendido", e nesse intervalo a tela exibe
   "Compromisso pessoal, sem cliente" **sem indicação de carregamento** — uma
   escolha de negócio legítima, mostrada como se fosse a escolhida. Medido: ~4 s
   com a máquina carregada, menos de 1,5 s com ela saudável, e **não consegui
   produzir um agendamento sem cliente** quando o ambiente estava saudável. O que
   está medido é o estado EXIBIDO, não um desfecho errado.
   `components/agenda/VinculoDaMarcacao.tsx`, não tocado pelo lote.
2. Todo agendamento emite `crm.activity_write_failed` com
   `origem: "agenda (sem negócio aberto para ancorar)"` — contato criado direto na
   Agenda não tem negócio para ancorar a atividade de timeline. Aparece também com
   a regra desligada, então é independente do #867.

**Duas armadilhas de ambiente**, para quem repetir: `supabase start` derruba o
stack inteiro (exit **137**, que lê como OOM e não é) quando um contêiner falha o
healthcheck, levando junto o `psql` do baseline — o log do CLI é que diz
`container is not ready: unhealthy`; e um Realtime unhealthy varrendo o WAL levou o
Postgres a `57014 statement timeout` e o GoTrue a `504`. **O Realtime não foi
exercitado nesta rodada.**

---

## J24 — O vocabulário de etiquetas da organização `[P1]` (2026-09-15)

Tela nova de Configurações › Tags (PR #955, issue #852 fatia S4): a lista das
etiquetas com o peso de cada uma e as três operações — renomear, juntar, excluir.

**As três ações são irreversíveis na prática** (não há desfazer) e uma delas é
destrutiva. Registrado aqui porque a tela foi para o lote **sem ninguém ter
clicado nos botões uma vez**: o autor declara no PR "a tela não foi aberta em
navegador nem coberta por Playwright", e o aceite da própria issue #852 pedia
Playwright.

Regra no banco: `tests/invariants/tags-vocabulario.test.ts` (`pnpm test:db`).
Contrato da rota, sem banco: `tests/unit/tags-vocabulario-rota.test.ts`.

| # | Caso | Resultado |
|---|---|---|
| J24.1 | Renomear uma etiqueta que está numa regra de automação de DOIS tipos de ação deixa a regra com as duas | **PASS por invariante** (`renomear preserva TODAS as ações da regra`). Era o defeito BLOQUEADOR achado na triagem: o `group by (regra, tipo)` truncava a regra ao subconjunto de um tipo, em toda organização, mesmo numa regra que nunca citou a etiqueta. Medido num Postgres real antes do conserto: regra com `add_tag` + `assign_owner` ficava com 1 ação |
| J24.2 | Juntar duas etiquetas de chaves diferentes não deixa a etiqueta repetida no array | **PASS por invariante** (`juntar duas etiquetas de chaves DIFERENTES…`). Medido antes do conserto: `{VIP, obra}` juntando `obra` em `VIP` devolvia `{VIP, VIP}` — e a leitura conta OCORRÊNCIAS, então o registro passava a pesar 2 na tela que deveria arrumá-lo |
| J24.3 | A lista carrega com as contagens, pela tela | **NÃO COBERTO** — falta Playwright e evidência visual |
| J24.4 | Excluir mostra o aviso de quantas regras continuam escrevendo a etiqueta | **NÃO COBERTO pela tela** — a regra está no invariante (`excluir … NÃO apaga a regra`), o AVISO não foi visto por ninguém |
| J24.5 | Quem é `viewer`/`agent` não chega à tela | **PASS por leitura de código + invariante** (`viewer é recusado antes de qualquer escrita`). O atalho de platform admin saiu da página e da rota na triagem: `fn_role_at_least` não conhece platform admin, então a tela oferecia três botões que todos voltavam 403 |
| J24.6 | O painel em espanhol | **CORRIGIDO na triagem, sem prova de tela** — seis chamadas `t()` recebiam template literal com interpolação, que `traduzir()` nunca casa: o diálogo inteiro e os dois toasts saíam em português para quem escolheu espanhol, e o guarda de i18n não vê `TemplateExpression` |
| J24.7 | O +N das etiquetas na lista diz no title quais ficaram de fora | spec escrita, ainda não rodada — `tests/e2e/inbox-rotulo-de-origem.spec.ts` (o tooltip nativo não abre no toque) |
## Lote 12 · G2 — Inbox: painel do contato e leads recentes (PRs #909, #944, #946)

**PENDENTE POR EXECUÇÃO — nenhuma linha desta seção foi provada em tela.** Ela
existe porque a lacuna é de FERRAMENTA, não de descuido: os consertos do grupo
estão medidos em jsdom e em dublê de banco, e um deles jsdom e dublê são
estruturalmente incapazes de alcançar.

| Caso | Prioridade | Estado |
|---|---|---|
| L12.G2.1 `GET /api/v1/contact-tags` responde **200** (e não um 400 de parse do PostgREST) numa organização com pelo menos um contato SEM tag e um COM tag. Abrir o painel do Inbox › "Tag" e conferir a resposta pelo DevTools; anexar em `evidence/` | `[P1]` | **NÃO MEDIDO** |
| L12.G2.2 O rótulo "Novo Lead" cabe na fileira de botões do painel (`flex flex-wrap gap-2`, `components/inbox/CRMSidePanel.tsx`) sem quebrar a fileira nem sumir, em 400 px e no tema escuro | `[P2]` | **PARCIAL** — a PRESENÇA do botão está inscrita em `tests/e2e/encerramento-atendimento.spec.ts` (`SPECS_PARTE_3`), que o CI roda a cada PR; o ENCAIXE em 400 px continua sem medida |
| L12.G2.3 A linha "Funil · Etapa" com nome longo de funil: medir `getBoundingClientRect().width` contra `scrollWidth` do `div.line-clamp-2`, e o mesmo em celular, onde não há hover para o `title` | `[P2]` | **NÃO MEDIDO** |

**Por que L12.G2.1 não tem substituto unitário.** `app/api/v1/contact-tags/route.ts`
filtra com `.neq("tags", "{}")` sobre uma coluna `text[]`, e quem decide se essa
sintaxe é aceita é o PostgREST — não o Postgres, e muito menos o dublê de
`tests/unit/tags-do-contato-rota.test.ts`, que trata `"{}"` como caso especial
escrito à mão. Um dublê não pode reprovar uma sintaxe que ele mesmo define. É a
ÚNICA `.neq()` sobre coluna de array no repositório; para conferir em vez de
acreditar nesta linha (o número envelhece, o comando não):

```bash
grep -rn '\.neq(' app lib workers --include='*.ts' --include='*.tsx' \
  | grep -v '\.test\.' | grep -v ': *//' | sed 's/.*\.neq(/.neq(/'
```

O repositório já pagou o preço de um dublê de `.neq()` que no-opava: está
escrito, com o desfecho em produção, no comentário de `upsertConversation`, em `lib/channels/zernio/ingest.ts`.

A favor de a sintaxe estar certa, e é o que sustenta `[P1]` em vez de `[P0]`: o
schema não deixa NULL na coluna (`supabase/baseline.sql:1343`, tabela
`contacts` — `"tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL`), então não há o
terceiro valor que fez o `<>` do zernio devolver desconhecido. E o desfecho de
falha é contido: a rota alimenta SUGESTÃO de tag, e o editor segue gravando o
que se digita.

---

## Lote 12 · QA visual em tela — 16/set/2026 `[P0]` (funil) / `[P1]` (resto)

Prova em tela de dezesseis PRs, no SHA `778d1dcb2` da
`integracao/triagem-15set-l12`, em banco montado **só pelo `supabase/baseline.sql`**
num Supabase pg17 próprio, com **WhatsApp, IA, Resend, Google e Redis ausentes** —
o estado de um primeiro deploy. Evidência, medições e ressalvas de ambiente em
`evidence/triagem-16set-l12/README.md`; as specs desta sessão são
`tests/e2e/qa-l12-*.spec.ts`.

**O que esta seção NÃO é.** Nenhuma spec daqui está em `SPECS_PARTE_*` do
`e2e.yml`: são o instrumento de UMA sessão de QA, não um gate. O que vigia cada
conserto a cada PR continua sendo o teste de unidade/invariante que o próprio
grupo trouxe.

| # | Caso | Resultado |
|---|---|---|
| L12.QA.1 | **#938** · a janela de perder oferece os motivos DO FUNIL e grava o escolhido | **PASS pela tela** — os `value` dos rádios são `["Sem orçamento","Fora do perfil","other"]` num funil que cadastrou os dois primeiros; "Falha no pagamento" tem contagem 0; `POST /lose` = 200 e o banco grava `lost_reason="Sem orçamento"`. Evidência: `evidence/triagem-16set-l12/938-01-menu-motivos-do-funil.png`, `evidence/triagem-16set-l12/938-02-menu-card-perdido.png` |
| L12.QA.2 | **#938** · "Outro" com e sem detalhe | **PASS pela tela** — com texto fora da lista, `role="alert"` e `Confirmar` desabilitado ANTES do clique; sem detalhe, `Confirmar` habilitado, `POST` = 200 e `lost_reason="other"`. Evidência: `evidence/triagem-16set-l12/938-03-outro-texto-recusado.png`, `evidence/triagem-16set-l12/938-04-outro-vazio-gravado.png` |
| L12.QA.3 | **#935** · os TRÊS caminhos para a etapa de perda | **PASS pela tela** — menu grava; **arrasto** (teclado do `@hello-pangea/dnd`, mesmo `onDragEnd` do mouse) responde **422 `lost_reason_required`**, o card volta e o banco fica intacto; **lote** responde 422 **nomeando os dois cards** em `details.lead_ids`. Evidência: `evidence/triagem-16set-l12/935-05-arrasto-recusado-com-aviso.png`, `evidence/triagem-16set-l12/935-06-lote-dois-selecionados.png`, `evidence/triagem-16set-l12/935-07-lote-recusado.png` |
| L12.QA.4 | ⚠️ **#935** · a recusa diz o QUE FAZER? | **FALHOU** — a tela mostra só *"Informe o motivo da perda."* (+ `ID: <requestId>`). O fragmento `.changes/etapa-de-perda-exige-motivo.md` promete a recusa *"com o que fazer"* e nomeia o caminho ("use 'Marcar como perdido' no menu do próprio card"); **esse complemento não está na tela**. **Consertado na integração** (`fix(leads): a recusa do arrasto para a perda diz a saída`): a recusa do arrasto e do lote passa a nomear “Marcar como perdido” no menu do card, a rota `/lose` (o próprio menu) mantém o texto curto, e um teste prende a frase ao rótulo real do menu. A prova de tela do conserto é esta mesma spec, `qa-l12-funil.spec.ts`, que agora afirma a saída e roda no `e2e` do CI |
| J4.41 | **#919** · arrastar o mesmo card duas vezes seguidas | **PASS pela tela, reexecutado aqui** — `tests/e2e/kanban-owner-filter.spec.ts`, com o refetch do quadro segurado em 15 s (sem isso o teste fica verde mesmo com o conserto revertido) |
| J4.38 | **#911** · excluir pelo menu do card, inclusive no toque | **PASS pela tela** — o menu traz "Excluir", o `AlertDialog` nomeia o card e diz que não dá para desfazer, o `POST` é `{"action":"delete",…}` = 200 e o banco devolve `[]`. Em 390×844 com `hasTouch` e **sem hover**, a opacidade COMPUTADA do botão é `1`. Evidência: `911-11`…`911-15` |
| J4.39 | **#948** · tag em lote oferece as tags que já existem | **PASS pela tela — o caso que faltava** — quadro com **13 tags distintas**, menu oferece **10** (o teto), e digitar `verão` com `vip` na lista deixa o campo com **`"verão"` inteiro**; o `Enter` envia `params.add=["verão"]` e a tag do MENU não vai para ninguém. Evidência: `948-08`…`948-10` |
| L12.QA.5 | **#936** · levar o negócio para outro funil | **PASS nos EFEITOS** — não há botão (o próprio fragmento declara "por enquanto pela API"). `POST /clone` = **201** do navegador logado; o clone chega ao destino com `custom_fields` inteiro (lido pelo `value` dos `<input>`, não pelo `innerText`), a linha do tempo dele diz "Veio de outro funil · Veio do funil X" e a origem fica `lost` com a atividade que nomeia o destino. Evidência: `936-01`…`936-04` |
| L12.QA.6 | ⚠️ **#936** · a recusa de fronteira fala com desenvolvedor | **REPORTADO com ressalva** — `"Move cross-pipeline não é permitido. Use POST /api/v1/leads/[id]/clone…"` num campo que o `ApiErrorToast` mostra cru. A `main` já tinha o jargão; o lote acrescentou o verbo HTTP e a rota. **Não alcancei pela tela**: o quadro só desenha as etapas de UM funil. Vira defeito de tela quando o botão da fatia seguinte chegar |
| J4.25 | **#941** · radar sem leads de funil arquivado | **PASS pela tela** — dois funis (ativo e arquivado) com lead aberto e frio no mesmo contato: o do ativo aparece, o do arquivado não. Evidência: `evidence/triagem-16set-l12/941-10-radar-sem-funil-arquivado.png` |
| L12.G2.1 | **#946** · `GET /api/v1/contact-tags` responde 200 | **PASS — era NÃO MEDIDO** — 200 com corpo, numa organização com contato SEM tag e contatos COM tag; a rota é pedida quando o editor monta, no clique em "Tag". A `.neq("tags","{}")` sobre `text[]` é aceita pelo PostgREST |
| L12.G2.2 | **#909/#944** · o painel cabe em 400 px, tema escuro | **PASS** — `documentElement.scrollWidth` 400 × `clientWidth` 400. Evidência: `evidence/triagem-16set-l12/g2-06-inbox-400px-escuro.png` |
| L12.G2.3 | **#944** · a linha "Funil · Etapa" com nome longo | **PASS** — `scrollWidth` 245 × `clientWidth` 245 no `div.line-clamp-2`, com nome de funil de 40+ caracteres |
| L12.QA.7 | **#909** · o botão tem o nome do diálogo que abre | **PASS pela tela** — botão "Novo Lead", título do diálogo "Novo Lead". Evidência: `evidence/triagem-16set-l12/909-01-painel-com-botao-novo-lead.png`, `evidence/triagem-16set-l12/909-02-dialogo-mesmo-nome.png` |
| L12.QA.8 | **#944** · "Leads recentes" diz Funil · Etapa e Ganho/Perdido | **PASS pela tela** — dois leads de mesmo título aparecem distintos pela etapa; o desfecho lê **"Ganho"** e "Pago" tem contagem 0, **apesar** de o `crm_pipelines.vocabulary` daquele funil dizer `{"won":"Pago"}` no banco no mesmo instante; o lead de funil arquivado não aparece. Evidência: `evidence/triagem-16set-l12/944-03-leads-recentes-funil-e-etapa.png` |
| L12.QA.9 | **#946** · sugestão de tags com caixa mista e duplicata | **PASS pela tela** — `"VIP"`, `"vip "` e `"vip"` em contatos diferentes colapsam num chip só, em minúscula; `+ vip` **não** é oferecido porque o contato já a tem (e a rota conhece `vip`, o que separa "não oferece" de "não existe"); clicar grava a forma normalizada. Evidência: `evidence/triagem-16set-l12/946-04-sugestao-de-tags.png`, `evidence/triagem-16set-l12/946-05-tag-gravada-normalizada.png` |
| J24.3 | **#955** · a lista carrega com as contagens, pela tela | **PASS — era NÃO COBERTO** — a porta está em `/app/settings` (link para `/app/settings/tags`), e a linha da etiqueta traz 2 contatos e 1 regra de agente, com os três botões. Evidência: `evidence/triagem-16set-l12/955-01-porta-em-configuracoes.png`, `evidence/triagem-16set-l12/955-02-lista-com-contagens.png` |
| J24.1 | **#955** · renomear preserva as ações da regra | **PASS pela tela** — 200, contatos renomeados **e** a regra de automação reescrita na mesma operação, com todas as ações. Evidência: `evidence/triagem-16set-l12/955-03-renomear-formulario.png`, `evidence/triagem-16set-l12/955-04-renomeada-na-tela.png` |
| J24.2 | **#955** · juntar não duplica a etiqueta | **PASS pela tela** — o contato que tinha as duas fica com a de destino **uma vez**. Evidência: `evidence/triagem-16set-l12/955-05-juntar-formulario.png`, `evidence/triagem-16set-l12/955-06-juntadas.png` |
| J24.4 | **#955** · excluir avisa quantas regras continuam escrevendo | **PASS — era NÃO COBERTO pela tela** — o aviso lido por ferramenta traz "Atenção: 1 regra(s) de agente continuam escrevendo esta etiqueta…", e depois do 200 a regra **continua no banco**. Evidência: `evidence/triagem-16set-l12/955-07-excluir-aviso-de-regras.png`, `evidence/triagem-16set-l12/955-08-excluida.png` |
| J24.5 | **#955** · viewer e agent não chegam à tela | **PASS pela tela** — os dois param em `/403`, e a porta em `/app/settings` tem contagem **0** para ambos. Evidência: `evidence/triagem-16set-l12/955-09-viewer-recusado.png`, `evidence/triagem-16set-l12/955-09-agent-recusado.png` |
| J24.6 | **#955** · o painel em espanhol | **NÃO MEDIDO nesta sessão** — segue preso por `tests/unit/tags-vocabulario-painel-em-espanhol.test.tsx` |
| L12.QA.10 | **#955** · o aviso de teto com ≥500 etiquetas | **NÃO MEDIDO** — semear 500 etiquetas mede o `limit 500` da função, não o conserto do lote |
| J16.8 | **#931/#933** · a instalação SEM Google | **PASS pela tela** — nenhum botão "Conectar Google" (contagem 0) e o endereço de retorno impresso para registrar no console. Evidência: `evidence/triagem-16set-l12/931-01-agenda-sem-google.png` |
| J16.6 | **#933** · a URL com `prompt=consent select_account` | **NÃO MEDIDO nesta sessão** — exige `GOOGLE_CALENDAR_CLIENT_ID`/`SECRET`, e semeá-los mede a configuração, não o conserto. O `Location` de verdade segue preso por `tests/unit/agenda-google-connect-route.test.ts`. A dívida nº 1 do grupo G4 (ninguém abriu a tela do Google com duas contas) **continua de pé** |
| L12.QA.11 | **#915** · o compromisso que atravessa a meia-noite | **PASS pela tela** — o bloco aparece como **"Ocupado"** e o título sensível não chega nem à tela nem à rota. ⚠️ **O RECORTE não foi exercitado**: a tela abre na visão Semana (`de=13/09 03:00Z` `ate=20/09 03:00Z`) e o evento cai inteiro dentro. Medir o recorte exige a visão **Dia**. Evidência: `evidence/triagem-16set-l12/915-04-agenda-com-bloco-ocupado.png` |
| L12.QA.12 | **#907** · o nome editado vence o do WhatsApp | **PASS pela tela** — depois de editar em "Editar contato", o Inbox (lista, cabeçalho e painel) mostra só o nome escolhido, o radar idem, e `GET /api/v1/conversations` — a MESMA linha de onde a notificação tira o título — traz as duas colunas, com `name` primeiro na precedência. Evidência: `907-05`…`907-07` |
| L12.QA.13 | ⚠️ `Display name` em inglês na ficha do contato | **REPORTADO, anterior ao lote** — a ficha mostra "NOME" e "DISPLAY NAME" lado a lado, a segunda crua, sem `t()`, num produto que serve pt-BR e es (`app/app/contacts/[id]/_client.tsx:148`). Está igual na `main` |
| L12.QA.14 | **#942** · a ferramenta que confere e marca | **PARCIAL** — a CONFIGURAÇÃO está provada na tela: o pacote "Vender e mover o funil" aparece, a capacidade "Ver se o horário está livre e já marcar" mora atrás de "Escolher uma a uma (modo avançado)", nasce **desligada** e, como `admin`, o clique a liga. **O COMPORTAMENTO é NÃO MEDIDO: falta chave de IA** (`AI_GATEWAY_API_KEY`/`ANTHROPIC_API_KEY`/`OPENROUTER_API_KEY`) — sem ela o motor pula toda resposta com `reason='ai_gateway_key_missing'`. Evidência: `evidence/triagem-16set-l12/942-00-pacotes-do-agente.png`, `evidence/triagem-16set-l12/942-01-capacidade-na-tela-do-agente.png`, `evidence/triagem-16set-l12/942-02-capacidade-ligada.png` |
| L12.QA.15 | ⚠️ O papel que a tela do agente exige para ESCREVER | **medido, não é defeito** — a porta é `minRole: "manager"`, mas `app/app/ai/agents/[id]/page.tsx:68` faz `readOnly = ROLE_RANK[role] < ROLE_RANK.admin`: como `manager` a caixa aparece **desabilitada** com `0 de 25` do teto usado. Registrado porque foi o que fez a primeira medição de #942 parecer defeito do lote |

**A seção "Lote 12 · G2" acima deixa de estar PENDENTE POR EXECUÇÃO**: os três
casos dela (L12.G2.1, G2.2 e G2.3) estão provados nas linhas acima.

## J25 — Direct do Instagram no Inbox `[P1]`

Etapa 1 do Instagram Direct: o webhook do produto Instagram do app da Meta
(`app/api/v1/webhooks/instagram/route.ts`) grava contato, conversa, mensagem e
card no funil padrão — o mesmo caminho de entrada que o WhatsApp oficial, sem
resposta pelo CRM ainda (etapa 2). Seed dedicado
(`scripts/seed-e2e-instagram.ts`) grava o app da instalação (App Secret
cifrado) e uma conexão `meta_instagram` ativa com Origem padrão apontando
para um campo `select` do funil.

| Caso | Prioridade | Resultado |
|---|---|---|
| Um Direct assinado com o segredo real do seed vira mensagem no Inbox, com o texto, "via @clinica_e2e" e sem `"??"` no lugar do nome (perfil da Meta indisponível no e2e → fallback "Contato do Instagram") | `[P1]` | **PASS pela tela.** `tests/e2e/instagram-receber.spec.ts`. Evidência: `evidence/instagram-direct/01-inbox.png` |
| Uma assinatura errada (`x-hub-signature-256` inválido) é recusada com 401 | `[P1]` | **PASS** — medido na mesma spec, contra o mesmo corpo que a assinatura válida aceitou logo antes |
| O contato novo ganha a Origem padrão da conexão (`custom_fields.origem = "Instagram Dr. Otávio"`) e vira card no funil padrão | `[P1]` | **PASS.** `GET /api/v1/contacts` confere `custom_fields.origem`; `/app/kanban` mostra o card. Evidência: `evidence/instagram-direct/02-kanban.png` |

**NÃO MEDIDO nesta etapa (fora de escopo — etapa 2):** responder pelo CRM,
janela de 24h/7d, follow-up automático em canal `etiqueta_humana_7d`,
Messenger. Ver `.superpowers/sdd/2026-09-24-instagram-direct-etapa-1/task-10-brief.md`.

### J25.2 — Responder o Instagram pelo Inbox (etapa 2) `[P1]`

A Graph API é um receptor HTTP local na porta 47811
(`INSTAGRAM_GRAPH_BASE_URL` no `.env.e2e`, gerado por `scripts/gerar-env-e2e.sh`),
que responde como a Meta e guarda o que o app mandou. O seed
(`scripts/seed-e2e-instagram.ts`, passos 5 e 6) grava uma conversa do Instagram
recente, uma de 8 dias e uma de WhatsApp.

| Caso | Prioridade | Resultado |
|---|---|---|
| Filtro "Só Instagram" deixa só conversas com selo Instagram; "Só WhatsApp", só com selo WhatsApp | `[P1]` | **PASS pela tela.** `tests/e2e/instagram-responder.spec.ts`. Achou bug: a rota `GET /api/v1/conversations` não lia `canal` e o Inbox não o repassava; a lista voltava com todos os canais. Corrigido na causa, com teste de rota. Evidência: `.superpowers/evidence/instagram-responder/01-filtro-so-instagram.png`, `.superpowers/evidence/instagram-responder/02-filtro-so-whatsapp.png` |
| Conversa recente: o "+" mostra só "Fotos", sem microfone, contador 0/1000 | `[P1]` | **PASS.** Evidência: `.superpowers/evidence/instagram-responder/03-anexar-so-fotos.png` |
| "Olá, tudo bem?" enviado pela tela chega à Graph com `{ recipient: { id: <IGSID> }, message: { text } }`, sem `tag`, com o token decifrado; a bolha aparece como enviada | `[P1]` | **PASS.** Evidência: `.superpowers/evidence/instagram-responder/04-resposta-enviada.png` |
| Conversa de 8 dias: compositor e "+" desabilitados, texto dos 7 dias verbatim, selo "Fora do prazo do Instagram"; nada chega à Graph | `[P1]` | **PASS.** Evidência: `.superpowers/evidence/instagram-responder/05-fora-do-prazo.png` |

**NÃO MEDIDO:** envio entre 24h e 7 dias com `tag: HUMAN_AGENT` (coberto por
`tests/unit/mensagens-envio-instagram.test.ts`, não pela tela), envio de foto
e a aceitação real da tag pela Meta (prova manual depois do deploy).

### J25.3 — Instagram no contato único (etapa 3) `[P1]`

Seed: `scripts/seed-e2e-instagram.ts`, passo 7 (segundo perfil conectado,
contato com WhatsApp e Instagram, par de mesmo @ em perfis diferentes, par de
mesmo nome Instagram × WhatsApp). O seed separa o par de mesmo @ de novo a cada
rodada, então a spec passa duas vezes no mesmo banco (medido: 3 rodadas seguidas).

| Caso | Prioridade | Status |
|---|---|---|
| Ficha do contato mostra "Canais" com uma linha WhatsApp e uma Instagram (selo, @, "via"); a do Instagram abre ESSA conversa no Inbox (id na URL, compositor 0/1000) | `[P1]` | **PASS pela tela.** `tests/e2e/instagram-contato-unico.spec.ts`. Evidência: `.superpowers/evidence/instagram-contato-unico/01-ficha-com-dois-canais.png`, `.superpowers/evidence/instagram-contato-unico/02-inbox-na-conversa-do-instagram.png` |
| Mesmo @ (grafias diferentes) nos dois perfis: 2 contatos na lista; `POST /api/v1/cron/instagram-token-refresh` confere o @ VIVO de cada IGSID na Graph (receptor local na 47811) e junta; a lista mostra 1 e a ficha, as duas conversas (via cada perfil). Controle: com o receptor sem perfil, a rodada junta 0 | `[P1]` | **PASS.** Evidência: `.superpowers/evidence/instagram-contato-unico/03-antes-dois-contatos.png`, `.superpowers/evidence/instagram-contato-unico/04-depois-um-contato.png`, `.superpowers/evidence/instagram-contato-unico/05-ficha-com-as-duas-conversas.png` |
| "Duplicados" sugere o par Instagram × WhatsApp de mesmo nome com o rótulo "mesmo nome no Instagram e no WhatsApp", e "Este fica" no cadastro com telefone | `[P1]` | **PASS.** Evidência: `.superpowers/evidence/instagram-contato-unico/06-duplicados-instagram-whatsapp.png` |

**NÃO MEDIDO pela tela:** a junção na ingestão (depois da busca de perfil na
Graph; coberta por `lib/channels/instagram/ingest.test.ts`) e o follow-up
dentro das 24h do Instagram / preferência pelo WhatsApp (testes de unidade de
`lib/followup/`).

### J25.4 — Comentários do Instagram (task 9 de 9) `[P0]`

Task final da feature: comentário casa uma regra de palavra (por mídia) →
Direct privado e resposta pública saem pela Graph, sem toque humano; sem
regra, um classificador determinístico (`lib/comentarios/seguranca.ts`) decide
se é seguro publicar sozinho. O comentário chega pelo MESMO webhook assinado
do Direct (`field: "comments"`), o worker é drenado pelo cron real
(`app/api/v1/cron/comentarios-worker`), e o mesmo receptor local da porta
47811 prova o que saiu (ou não saiu) para a Graph.

| Caso | Prioridade | Resultado |
|---|---|---|
| Comentário que casa a regra ("...detalhes...", mídia com regra ativa): o Direct sai para o IGSID do autor (`{ recipient: { comment_id }, message: { text } }`), a frase pública é publicada (`{ message }` em `/{commentId}/replies`), e a linha grava `respondido_pela_regra` | `[P0]` | **PASS pela tela e pelo receptor.** `tests/e2e/comentarios-do-instagram.spec.ts`. Evidência: `.superpowers/evidence/comentarios-do-instagram/01-regra-atendida.png` |
| A aba "Comentários" mostra o comentário atendido sem "Motivo:" nem botão "Publicar" (só `esperando_voce` ganha os dois) | `[P0]` | **PASS.** Mesma evidência acima |
| "quanto custa" sem regra casando: o classificador acha o gatilho "preço", **exatamente uma** chamada chega ao receptor e é a PRIVADA (abertura de conversa), **zero** públicas, e a linha vai para `esperando_voce` com o motivo dizendo que a mensagem privada saiu. O que protege o dono (médico, CFM, sem RQE) é a metade pública ser zero: preço no privado é negócio dele, preço em público assinado como médico não | `[P0]` | **PASS.** Evidência: `.superpowers/evidence/comentarios-do-instagram/02-preco-esperando-voce.png` |
| A aba mostra "Motivo: preço" e a caixa de Editar/Publicar só para o comentário `esperando_voce` | `[P0]` | **PASS.** Mesma evidência acima |
| Assinatura HMAC errada no webhook de comentário é recusada com 401 | `[P0]` | **PASS** — medido contra o mesmo corpo que a assinatura válida aceitou logo antes |
| Marcação de perfil (`@fulano`) deixou de derrubar o comentário para a fila: a trava julga o resto da frase, e palavra liberada pelo dono em "Palavras da IA" faz a IA responder; gatilho (preço, saúde, agendamento) nunca é oferecido. Essas regras são provadas em unit, co-localizadas: `lib/comentarios/seguranca.test.ts` (blocos "marcação de perfil sai da análise" e "palavras aprovadas pelo dono") e `lib/comentarios/candidatos.test.ts`. O caso de tela só abre o painel | `[P0]` | **NÃO EXECUTADO localmente.** O spec foi tipado e passou no guard de cobertura; quem o executa é o CI, em ambiente fresco. O caso prova apenas que o painel abre e mostra a lista ou o estado vazio. |
| "Médico sem RQE" na aba Comentários: o administrador desliga a chave, a tela confirma "Regra salva.", o banco guarda `settings.medico_sem_rqe = false` (booleano) e, depois de recarregar, a chave continua desligada; o gerente não vê a chave. O efeito no atendimento (especialidade deixa de ser trava, prompt sem a frase do CFM) é provado em unit: `lib/comentarios/seguranca.test.ts`, `tests/unit/comentarios-worker.test.ts` e as rotas | `[P1]` | **NÃO EXECUTADO localmente.** Quem executa é o CI (job e2e), em ambiente fresco. `tests/e2e/comentarios-do-instagram.spec.ts`. |

**NÃO MEDIDO nesta task:** a tela de criação de regra pela UI (`FormularioDeRegra`,
provada na Task 8) e o botão "Publicar" da fila humana (idem) — esta task prova
a integração ponta a ponta dos dois casos que protegem o produto, não repete a
prova unitária dos componentes. `instagram_business_manage_comments` (escopo
OAuth novo) e o Acesso Avançado da Meta para `comments` são pré-condição de
produção que só o dono resolve pelo painel da Meta — sem eles, esta jornada
não roda fora do e2e local (ver `.changes/comentarios-do-instagram.md`).

## Integração opcional com financeiro Eva
- Entrada: Contatos → contato → aba Financeiro (gerente/admin, contato não anonimizado).
- Testes de rota: `tests/unit/integracao-financeiro-rotas.test.ts`, organização errada, anonimização, perfil insuficiente, indisponibilidade.
- Componente real: `tests/unit/financeiro-do-contato.test.tsx`, erro/retentativa e valores em centavos.
- Jornada de vínculo/proposta: Playwright no projeto financeiro, `tests/e2e/integracao-crm.spec.ts` com banco descartável e CRM HTTPS fictício.
- Pendente: prova autenticada dos dois sistemas publicados e configuração das credenciais pelo operador.

## J26 — Entrar pelo EvaLink, e perder o acesso quando a Conta desliga `[P0]` (2026-09-27)

Login opcional pela Conta EvaLink (migration 0287). Só aparece com as cinco
variáveis `EVALINK_*` válidas; sem elas o CRM segue só com senha. Mapa:
`docs/architecture/login-evalink.architecture.json`.

| Caso | Prioridade | Resultado |
|---|---|---|
| Primeira entrada pelo botão "Entrar com o EvaLink": `/evalink/volta` responde 200 com o cookie de sessão e `/app` abre na organização padrão, com o papel da Conta | `[P0]` | **PASS pela tela.** `tests/e2e/entrar-com-evalink.spec.ts` |
| Aviso "desligado" da Conta: 200, as sessões somem do GoTrue e recarregar `/app` leva a `/login` | `[P0]` | **PASS**, mesma spec |
| Desligada, a senha não entra: o GoTrue recusa por banimento, e a tela mostra o erro de senha | `[P0]` | **PASS**, mesma spec |
| Entrar de novo pelo EvaLink levanta o banimento, na mesma organização | `[P0]` | **PASS**, mesma spec |
| Aviso com assinatura errada responde 401 | `[P1]` | **PASS**, mesma spec |
| Usuário que não está ligado segue entrando por senha, com o botão visível | `[P0]` | **PASS**, mesma spec |
| Quem tem TOTP verificado passa por `/login/mfa?next=/app` antes do `/app` | `[P0]` | **PASS em teste de rota**: `app/evalink/volta/route.test.ts`. NÃO MEDIDO pela tela |
| Sem a organização padrão ativa, a recusa chega à tela com `?evalink=sem_org_padrao` e mensagem própria, e é auditada com esse motivo | `[P1]` | **PASS em unit/rota**: `lib/evalink/entrada.test.ts`, `app/evalink/volta/route.test.ts` |
| Último admin ativo de alguma organização e admin de plataforma ativo não são banidos pelo aviso (perdem sessões e senha) | `[P1]` | **PASS em unit**: `lib/evalink/entrada.test.ts` |

## J27 — Conectar o WhatsApp oficial pelo botão, com o número no celular `[P0]`

**Por que P0:** é a primeira ação de quem conecta o número oficial numa
instalação com app de Tech Provider (ADR-0002). Sem o botão, o cliente cria app
na Meta e cola token.

| # | Caso | Resultado |
|---|---|---|
| J27.1 | Admin clica Conectar WhatsApp, escolhe manter o número no celular; a aba API Oficial mostra o canal Conectado (`WORKING`) e o CRM pede contatos e depois histórico | `tests/e2e/cadastro-incorporado.spec.ts` — SDK do Facebook simulado por `addInitScript`, Graph num receptor local (porta 47813, `META_GRAPH_BASE_URL`). Prova só no CI (parte 1 do `e2e.yml`). Evidência: `.superpowers/evidence/cadastro-incorporado/conectado.png` |
| J27.2 | Instalação sem App ID / Configuration ID | **NÃO PROVADO EM TELA** — o componente mostra o cartão `cadastro-incorporado-indisponivel` com o que falta e o formulário manual continua; nenhuma spec cobre ainda |
| J27.3 | Webhook de histórico assinado + drain: a conversa nasce encerrada, sem não-lida, com "oi" e "olá" (rótulo "WhatsApp (fora do CRM)"); a barra da aba mostra 20% | `tests/e2e/cadastro-incorporado.spec.ts` — prova só no CI. A não-lida é provada por dado (`/api/v1/conversations`), não por selo na tela |
| J27.4 | Desconectar pelo celular (`PARTNER_REMOVED`) põe a sessão em `FAILED` e abre o aviso "foi desconectado pelo celular" na Central; `ACCOUNT_RECONNECTED` volta a `WORKING` e o aviso some | mesma spec — prova só no CI |

### Os sons dos avisos `[P1]` (2026-10-05)

Porte do DeskcommCRM original (PR #1814). Migration 0313. Spec: `tests/e2e/sons-dos-avisos.spec.ts` (job e2e). O som é medido trocando, antes de a página carregar, `HTMLMediaElement.prototype.play` e `AudioContext.prototype.createOscillator` por versões que anotam a chamada — a decisão de tocar, qual som e quando são do produto.

Neste fork só o pedido de pessoa (`handoff`) toca: a etapa que avisa e a IA sem saldo no provedor, que o original também faz tocar, não existem aqui.

| Caso | Esperado |
|---|---|
| AV.6 | A gestora vê «Sons dos avisos» em Configurações › Notificações, com «Precisa de uma pessoa» no som do sistema |
| AV.7 | Um arquivo de texto com nome `.mp3` é recusado («O som precisa ser MP3, OGG ou WAV.») e nada muda no banco |
| AV.8 | Um WAV entra: a tela diz «Som personalizado», o caminho fica em `settings.sons_de_aviso` sob a pasta da organização e o arquivo está no bucket `org-sounds` |
| AV.9 | «Usar o do sistema» tira a chave e apaga o arquivo |
| AV.10 | A visualizadora vê o som que vale e o botão «Ouvir», mas não vê «Trocar som» nem «Usar o do sistema» |
| AV.11 | Com o site aberto, o aviso antigo não toca; a passagem NOVA toca o arquivo da organização (URL assinada); um aviso novo que não pede gente (`job_dead`) não toca nada |

**NÃO coberto por esta spec:** o som saindo de um alto-falante de verdade, e o navegador que recusa áudio antes de a pessoa interagir (o hook cai no bipe e, se nem isso, o aviso segue visível).

### O push dos avisos no celular `[P1]` (2026-10-05)

Porte do DeskcommCRM original (PR #1815). Migration 0314. **Sem spec de tela, e é declarado:** o que muda é o que chega a um celular com o CRM fechado, e o CI não tem aparelho nem serviço de push de navegador. A regra (só a passagem para pessoa, texto no idioma da organização, sem dado do cliente, destino da Central) está em `tests/unit/push-dos-avisos.test.ts`; o anúncio do aviso no barramento, contra Postgres, em `tests/invariants/aviso-da-central-no-barramento.test.ts`.

**NÃO coberto:** a notificação aparecendo num celular de verdade (Android/iPhone), com o par VAPID configurado.

### Reiniciar teste na página do contato `[P1]` (2026-10-10)

Migration 0351 (`fn_reiniciar_teste_do_contato`), rota `POST /api/v1/contacts/:id/reiniciar-teste`, botão na página do contato. Invariantes: `tests/invariants/reiniciar-teste-do-contato.test.ts`.

| Caso | Esperado |
|---|---|
| [ ] RT.1 | O gestor abre um contato que está na lista de teste de um canal em pré-go-live, clica «Reiniciar teste» e a próxima mensagem desse número é tratada pela IA como conversa nova; mensagens, card e agendamentos continuam lá. **PROVA PELA TELA PENDENTE** |

### O roteador escolhe o agente pela agenda do contato `[P1]` (2026-10-12)

Sem migration. Leitura em `lib/agent-engine/agent/fatos-do-contato.ts`, entregue ao classificador por `resolve-turn-agent.ts`; teste de classificação com contato em `/app/ai/routers/[id]`. Unit: `lib/agent-engine/agent/{fatos-do-contato,intent-classifier,resolve-turn-agent,router-config}.test.ts` e `app/app/ai/routers/[id]/_client.test.tsx`. Invariante: `tests/invariants/roteador-fatos-do-contato.test.ts`.

- [ ] Roteador escolhe o agente pela agenda do contato (compromissos passados não cancelados e compromissos futuros; teste de classificação com contato e com o roteador inativo) — coberto por unit e invariante; prova pela tela pendente até a versão ser instalada

## J32 — Pedido de dados do titular (LGPD): do recebimento à entrega `[P1]` (2026-10-12)

Ambiente fresco estilo VPS: Supabase local próprio (pg15), `baseline.sql`, `next build` + `next start`, **sem** `RESEND_API_KEY`. Evidência em `.superpowers/evidence/lgpd-export/`.

| Caso | O que o operador faz | Resultado |
|---|---|---|
| J32.1 | Abre LGPD › Solicitações, vê o pedido "Recebido", abre, clica "Aprovar export", escreve a justificativa e confirma | **PROVADO NA TELA** (`tests/e2e/lgpd-pedido-sem-email-vira-revisao-pendente.spec.ts`, no CI). O pedido vai a "Processando" |
| J32.2 | Titular sem e-mail, instalação sem envio de e-mail: o dreno roda | **PROVADO NA TELA.** O pedido vai a "Revisão pendente", a página mostra "Baixar PDF" e o link baixa um PDF de verdade; a trilha mostra `lgpd.manually_approved` e `lgpd.export_generated`. Antes da migration 0356 o pedido ficava em "Processando" para sempre (o banco recusava o estado e ninguém lia o erro) |
| J32.3 | Titular com e-mail e envio configurado: o dreno roda | **PROVADO NA TELA, FORA DO CI** (`tests/e2e/lgpd-pedido-entregue-por-email.spec.ts`, com um receptor HTTP local no lugar da Resend). Um e-mail chega ao titular com o link do relatório, o link baixa o PDF, e o pedido vai a "Concluído" |

**O que esta jornada NÃO tem, e é achado, não cobertura:**

- ~~Não existe botão para CRIAR um pedido.~~ **Fechado na J33:** "Registrar pedido", em LGPD › Solicitações.
- ~~Não existe ação para ENCERRAR um "Revisão pendente".~~ **Fechado na J33:** "Marcar como entregue", na página do pedido.
- **Pedido "Falhou" não avisa ninguém pelo prazo:** o `lgpd-sla-watcher` ignora `failed`. O que avisa é o evento morto na Central (`event_dead`), depois de 5 tentativas do dreno.

## J33 — A equipe registra o pedido do titular pela tela e fecha a entrega em mãos `[P1]` (2026-10-12)

Ambiente fresco estilo VPS: Supabase local próprio (pg15), `baseline.sql`, `next build` + `next start`, **sem** `RESEND_API_KEY`. Evidência em `.superpowers/evidence/lgpd-registrar/`. Spec: `tests/e2e/lgpd-registrar-pedido-pela-tela.spec.ts` (no CI, parte 3).

| Caso | O que o administrador faz | Resultado |
|---|---|---|
| J33.1 | LGPD › Solicitações › "Registrar pedido": procura o contato, escolhe "Cópia dos dados", "Pessoalmente", a data de três dias atrás, escreve a observação e registra | **PROVADO NA TELA.** Aviso "Pedido registrado. Prazo: DD/MM/AAAA", com o prazo de 7 dias úteis contado do dia informado (não de hoje). No banco: `source = manual`, `received_at` no dia informado, canal e observação em `request_payload`. Nenhum evento emitido: nada começa a ser processado |
| J33.2 | Abre o pedido pela lista | **PROVADO NA TELA.** "Recebido" na lista; a página mostra "Vence em" com o mesmo dia do aviso, "Chegou por: Pessoalmente", a observação, e `lgpd.data_request_received` na trilha, com quem registrou |
| J33.3 | Tenta registrar de novo o mesmo pedido para o mesmo contato | **PROVADO NA TELA.** Recusado com "Este contato já tem um pedido igual em aberto." e a ligação "Abrir o pedido em aberto", que leva ao pedido existente |
| J33.4 | Aprova ("Aprovar export"), o dreno roda | **PROVADO NA TELA.** Processando, depois "Revisão pendente" com "Baixar PDF" (contato sem e-mail, instalação sem envio de e-mail). O PDF baixa |
| J33.5 | "Marcar como entregue": escolhe como entregou, escreve a observação, confirma | **PROVADO NA TELA.** O pedido vai a "Concluído"; a página mostra "Entregue: Em mãos, pessoalmente" e a observação, a trilha ganha `lgpd.export_delivered` com quem marcou, e o botão some. No banco: `completed_at` preenchido e `result.manual_delivery` com quem, quando e como. O vigia de prazo ignora `completed`, então o alarme para |
| J33.6 | Registra um pedido de APAGAMENTO e o dreno roda | **PROVADO NA TELA.** O formulário avisa "Registrar não apaga nada". Depois do dreno o pedido segue "Recebido" com 0 tentativas, o contato continua com o nome e sem anonimizar, e não há evento no `event_log`. A página do pedido oferece "Aprovar anonimização", com o aviso de irreversível |
| J33.7 | Com o pedido de apagamento ainda "Recebido", um evento `lgpd.redact_received` é emitido por fora da tela (com "aprovação" escrita no payload) e o dreno roda; depois o administrador abre o pedido, clica "Aprovar anonimização", escreve a justificativa e confirma, e o dreno roda de novo | **PROVADO NA TELA (2026-10-12, migration 0357).** Depois do evento sem aprovação: pedido segue "Recebido" com 0 tentativas, contato com o nome, evento consumido com o motivo `not_approved:not_approved` em `event_log.last_error`. Depois da aprovação: `request_payload.approval` guarda pedido, organização, contato, quem (administrador), quando e a justificativa; o pedido vai a "Concluído", o contato vira "Cliente Anonimizado #<8 primeiros do id>" com a faixa "Contato anonimizado (LGPD)", e a trilha mostra `lgpd.manually_approved`, `lgpd.redact_executed` e `lgpd.redact_completed`. Evidência em `.superpowers/evidence/lgpd-exclusao-exige-aprovacao/` |

**O que esta jornada NÃO tem, e é achado, não cobertura:**

- **A lista mostra o titular como `ctt:` + o começo do id do contato**, não pelo nome. Para achar o pedido de um paciente é preciso abri-lo (a página mostra o id inteiro) ou reconhecer pela data. Não foi mexido aqui.
- **A coluna "Vence" da lista e a linha do tempo da página do pedido seguem contando em milissegundos e dias corridos** (dívida declarada em `tests/unit/lgpd-prazo-e-dia-civil.test.ts`). O que passou a estar certo é o "Vence em DD/MM/AAAA" do cabeçalho da página do pedido e o aviso de "Pedido registrado. Prazo:".
- **Pedido sobre quem não é contato não tem campo próprio.** O formulário deixa criar o contato ali mesmo ("Criar contato"); esse caminho não foi dirigido pela spec.
- ~~A anonimização aprovada de um pedido registrado pela tela não foi executada nesta prova.~~ **Fechado na J33.7.**
- **O pedido de apagamento que chega pelo webhook da loja (Nuvemshop) não foi dirigido pela tela:** não há loja neste ambiente. Que ele espera aprovação está provado no worker e no banco (`tests/unit/lgpd-redact-so-com-aprovacao.test.ts`, `tests/invariants/lgpd-anonimizacao-exige-aprovacao.test.ts`), não com um webhook de verdade.
- **Dois registros no mesmo instante** (duas pessoas, mesmo contato, mesmo tipo) podem passar os dois: a regra de duplicata é conferida na aplicação, sem trava no banco.

### O agente passa a conversa para outro assunto do roteador `[P1]` (2026-10-12)

Sem migration e sem tela nova: o modo é ligado em `ai_routers.config` (`permanencia: 'agente'`, `interrompe: [...]`). Regra de troca em `lib/agent-engine/agent/resolve-turn-agent.ts` (`mudouDeAssunto`), conversa recente em `historico-recente.ts`, ferramenta `transfer_to_subject` em `passagem-de-assunto.ts` e `inbound-turn.ts`, teste com conversa simulada em `POST /api/v1/ai/routers/:id/test`. Unit: `lib/agent-engine/agent/{router-config,resolve-turn-agent,historico-recente,intent-classifier,passagem-de-assunto}.test.ts` e `app/api/v1/ai/routers/[id]/test/route.test.ts`. Invariantes: `tests/invariants/roteador-historico-recente.test.ts` e `tests/invariants/agent-transfer-to-subject-turn.test.ts`.

- [ ] Com o modo ligado, resposta curta no meio de um atendimento não troca de agente; assunto marcado em `interrompe` troca na mesma mensagem; o agente em atendimento passa a conversa e o agente de destino responde a mesma mensagem, uma vez só. Coberto por unit e invariante; **prova pela tela e em conversa real pendentes** até a versão ser instalada
- [ ] Teste do roteador com conversa simulada (`history` e `current_intent` pela API) dá a mesma decisão do turno real. Coberto por unit; o campo na tela não existe ainda
- [ ] A passagem aparece na linha do tempo do negócio ("Atendimento passou para outro assunto", com os dois assuntos, os dois agentes e o motivo). Coberto por invariante; **prova pela tela pendente**
- [ ] No modo ligado, conversa sem turno há mais de 24 horas (`permanencia_expira_horas`) volta a ser classificada do zero. Coberto por unit; **prova em conversa real pendente**
- [ ] Resposta do agente de destino que falha depois da primeira bolha é completada no retry, sem repetir a bolha entregue. Coberto por invariante com modelo simulado; **falha real de envio no canal não foi exercitada**

## J34 — Tarefas dentro do card do negócio e selo de pendências no quadro `[P1]` (2026-10-13)

Porte do upstream melgarafael/DeskcommCRM#2760. Ambiente fresco estilo VPS: Supabase local próprio (pg15), `baseline.sql` (com a migration 0359), `next build` + `next start`, sem chave de IA e sem `RESEND_API_KEY`. Evidência em `.superpowers/evidence/tarefas-no-card/`. Spec: `tests/e2e/tarefas-no-card-do-negocio.spec.ts` (no CI, parte 4).

| Caso | O que a pessoa faz (gestor) | Resultado |
|---|---|---|
| J34.1 | No funil, clica no card do negócio; na seção "Tarefas" clica "Nova tarefa", escreve o título e salva | **PROVADO NA TELA** (Chrome e Safari 26). A tarefa aparece na seção, o cabeçalho diz "1 aberta", a linha do tempo ganha "Tarefa combinada". No banco a tarefa tem o negócio, o contato e quem criou como responsável |
| J34.2 | Fecha o painel | **PROVADO NA TELA.** O card mostra o selo "1 tarefa aberta" em cinza, e a altura do card não muda (medida antes e depois) |
| J34.3 | Cria outra tarefa só com o teclado (Enter no botão, digita, Enter), com prazo de ontem | **PROVADO NA TELA.** Cabeçalho "2 abertas · 1 atrasada"; no card o selo fica vermelho, com o aviso e o número das vencidas. O selo não cobre o dono nem o tempo na etapa (medido; ver o achado abaixo) |
| J34.4 | Abre a tela de Tarefas | **PROVADO NA TELA.** As mesmas duas tarefas, cada uma com o nome do negócio e o atalho para ele |
| J34.5 | Volta ao card, conclui as duas (uma com a barra de espaço) e fecha | **PROVADO NA TELA.** O selo some; a linha do tempo ganha "Tarefa concluída"; a auditoria tem `crm_task.created` e `crm_task.updated` |
| J34.6 | Mesma jornada em tela de toque de 390 px | **PROVADO NA TELA** (Chrome com toque emulado; no Safari, janela de 390 px). Nada estoura a largura, "Nova tarefa" tem 32 px de altura de toque, editar e apagar ficam à vista sem hover, o formulário cabe |

**Achado desta prova, consertado:** com dono, selo e uma etapa de nome comprido ("Avaliação agendada") na mesma linha do rodapé do card, o selo ficava POR CIMA do tempo na etapa (41 px de sobreposição, medidos no Safari e reproduzidos no Chrome). Agora quem cede espaço é o tempo na etapa, que encurta com reticências (o texto inteiro fica na dica do mouse).

**O que esta jornada NÃO tem, e é achado, não cobertura:**

- **Quem vê o quê (migration 0359) não foi dirigido pela tela.** Está medido no Postgres de verdade, papel por papel e com duas organizações (`tests/invariants/tarefas-seguem-a-visibilidade-do-negocio.test.ts`), mas ninguém entrou como prestador ou como atendente em modo "só os seus" para olhar a tela de Tarefas.
- **O selo não se atualiza sozinho quando OUTRA pessoa cria ou conclui a tarefa.** Ele muda na hora para quem mexeu e, para os demais, na próxima releitura do quadro (qualquer mudança num negócio, ou voltar à aba). `crm_tasks` não está na assinatura em tempo real do quadro.
- **"Atrasada" no selo é calculada na hora em que o quadro é lido.** Uma tarefa que vence com o quadro aberto e parado só fica vermelha na próxima releitura.
- **Escolher o negócio ao criar a tarefa pela tela de Tarefas** continua não existindo (lá a tarefa nasce avulsa). O upstream também deixou para depois.
- **iPhone de verdade não foi testado**, só a largura de 390 px no computador.

## J35 — Visão Calendário do funil `[P1]` (2026-10-13)

Porte do upstream melgarafael/DeskcommCRM#2790. Sem migration, sem rota nova e sem dependência nova: o calendário recebe a mesma lista que o quadro já carregou (`useBoard` + filtros da barra) e a regra de dia mora em `lib/kanban/calendario-do-funil.ts`. A escolha da visão fica no navegador (`lib/kanban/visao-do-funil.ts`).

- [x] No funil, trocar de Quadro para Calendário mostra o negócio na célula do dia do campo de data; mudar de mês mostra o negócio do outro mês; mês sem ninguém diz isso; quem não tem data é contado e listado; a semana tem 7 dias a partir do domingo; recarregar mantém a visão; voltar ao Quadro mostra os cards de sempre (`tests/e2e/funil-visao-calendario.spec.ts`, pela tela, banco do `baseline.sql`)
- [x] Na largura de um celular (375 px) o dia mostra a contagem, a lista abre embaixo, a semana vira uma coluna e a página não rola para o lado (mesma spec, medido por `getBoundingClientRect`)
- [x] O dia é o da organização: negócio criado às 23:30 em São Paulo fica no dia de São Paulo com o processo em UTC, São Paulo ou Tóquio (`tests/unit/calendario-do-funil-dias.test.ts`)
- [x] O calendário recebe exatamente a lista do quadro, com os mesmos filtros; a escolha sobrevive à recarga e um navegador sem `localStorage` não quebra a tela (`tests/unit/visao-do-funil-quadro-ou-calendario.test.tsx`)
- [ ] Papel "próprio" (`provider`, ou `agent` em modo próprio) vendo só os seus negócios no calendário: vale por construção (a lista é a do quadro, cortada pela RLS `crm_leads_select`), mas **não foi dirigido pela tela com esse papel**
- [ ] Arrastar o negócio para outro dia: **não existe** (o upstream não tem). A data se muda pela ficha do negócio, como antes
- [ ] Ganhos e perdidos fechados há mais de 30 dias só entram no calendário depois de "Ver mais", como no quadro: mês antigo pode parecer mais vazio do que foi

## J40 — Reenviar uma mensagem que falhou `[P0]` (2026-10-23)

Porte do upstream melgarafael/DeskcommCRM#3192 (F2 da ADR-0006 de lá). Antes, a bolha que falhava mostrava só «Falhou», com o motivo num Tooltip que o dedo não abre, e não havia como enviar de novo sem redigitar (e arriscar mandar em dobro). Agora a bolha diz o motivo em frase de tela e, quando a regra permite, oferece «Tentar de novo». P0 porque o atendente no celular não tem outra saída, e mandar em dobro ao cliente é o pior erro que a tela pode induzir.

Regra única em `lib/messaging/reenvio.ts` (lida pela rota e pela bolha): `seguro` quando nada saiu, `confirmar` quando pode ter saído (o desconhecido cai aqui), `nenhum` em voo, já saída, IA, ou quando reenviar não resolve. A rota `POST /api/v1/messages/{id}/retry` reenvia na MESMA linha, travada pelo `updated_at` lido (dois toques = um envio), e audita `message.retried`.

- [x] A bolha que falhou diz o motivo em frase, sem o texto cru do canal; código sem frase cai na genérica (`components/inbox/MessageBubble.falha.test.tsx`)
- [x] «Tentar de novo» quando nada saiu; confirmação quando pode ter chegado (`send_timeout`, código desconhecido); a rota pedindo confirmação abre o mesmo aviso (mesmo arquivo)
- [x] Parada sem conexão: a da IA diz «Aguardando conexão» (o watchdog a reenvia); a do atendente diz «Não enviada: sem conexão» e fica com o botão (mesmo arquivo)
- [x] Rota: autorização antes da validação, 403 da regra, 409 da confirmação, 422 da janela de 24h, 409 do compare-and-swap, devolução do estado lido em qualquer erro, filtro de organização e audit (`tests/unit/mensagem-retry-rota.test.ts`)
- [x] O eco do reenvio no WhatsApp não pausa a IA (`tests/unit/eco-do-envio-nao-silencia-o-bot.test.ts`)
- [ ] **Pela tela, em e2e: não portado.** A spec do upstream (`reenvio-pelo-celular.spec.ts`) produz a falha desativando o canal, e o fork não tem canal desativado
- [ ] O composer reaproveitar a chave de idempotência depois de um erro de rede (parte do #3192): **não portado**, porque o `POST /api/v1/messages` do fork não honra `Idempotency-Key`
- [ ] Que o canal de verdade entrega o reenvio, e o toque num iPhone e num Android reais

## J41 — Bônus da equipe `[P1]` (2026-10-24)

Análise › Bônus. O dono da organização liga o programa e escolhe participantes, valores e metas; só o aprovador gravado vê a configuração; cada participante vê o próprio placar e a fila do dia. Spec: `tests/e2e/bonus-da-equipe.spec.ts` (no CI, parte 6), dirigida pela tela com nomes fictícios. Evidência em `.superpowers/evidence/bonus-da-equipe/`. As consultas das rotas contra o PostgREST de verdade estão em `tests/e2e/bonus-consultas-banco-real.spec.ts`.

Rodada local: stack próprio (Postgres da imagem Supabase 17, GoTrue, PostgREST e Storage em portas 553xx), `baseline.sql` com `ON_ERROR_STOP=1`, `seed-e2e-credentials.ts`, `next build` + `next start`, sem `RESEND_API_KEY`, sem chave de IA e sem Redis de pé. Quatro casos verdes, duas rodadas seguidas (a segunda prova que a limpeza e o telefone aleatório não colidem).

| Caso | O que a pessoa faz | Resultado |
|---|---|---|
| J41.1 `[P1]` | O dono clica "Ligar o programa", abre Configuração, marca dois participantes, preenche o valor das tarefas e salva | **PROVADO NA TELA.** "Configuração salva."; no banco o aprovador é quem ligou, os participantes são os dois marcados e o valor está em centavos |
| J41.2 `[P1]` | A participante abre "Meu bônus", acha o paciente para ligar, clica "Registrar ligação", escolhe "Atendeu", escreve o resumo e salva | **PROVADO NA TELA.** O diálogo abre com altura medida maior que zero; o item mostra "Atendeu" e o contador "Pacientes para ligar" sobe um. A fila é montada pela mesma `fn_bonus_montar_fila` que o cron chama |
| J41.3 `[P1]` | A participante não vê as abas "Bônus da equipe" nem "Configuração"; um gerente que não aprova tenta mudar a configuração pela API | **PROVADO.** Abas ausentes na tela; o PUT responde 403 e o GET devolve `programa: null` |
| J41.4 `[P1]` | O aprovador sai da equipe (vínculo revogado); o dono abre a tela, vê o aviso e clica "Assumir aprovação" | **PROVADO NA TELA.** O aviso aparece com o botão; depois do clique o aviso some, a aba Configuração aparece e no banco o aprovador passa a ser o dono |
| J41.5 `[P2]` | O aprovador lança à mão os stories do dia | Coberto por `app/api/v1/bonus/stories/route.test.ts` e pela régua de `bonus-consultas-banco-real.spec.ts`; **não dirigido pela tela** |

**O que esta jornada NÃO tem:**

- **Safari de verdade:** o diálogo "Registrar ligação" e o `<input type="month">` das metas não foram abertos no Safari nesta rodada. Fica para depois do deploy.
- **O cron às 7h de verdade** não foi esperado: a fila foi montada pela função que ele chama, no dia de hoje.
- **O envio pela conversa com o ritmo mínimo** (`lib/bonus/ritmo.ts`) não foi dirigido pela tela; está nos testes de unidade da rota de mensagens.


## J42 — Enviar ao Prontuário o exame que chegou pelo WhatsApp `[P1]` (2026-11-04)

A recepção abre a conversa do paciente e, numa mensagem recebida nos últimos 60 dias com PDF, JPG ou PNG de até 10 MB, clica "Enviar ao prontuário". O CRM chama o Prontuário, que busca a lista e o arquivo de volta no CRM com a chave `prontuario:media:read`; a mensagem ganha o selo "No prontuário" com quem enviou e quando. Spec: `tests/e2e/inbox-enviar-exame-ao-prontuario.spec.ts` (no CI, parte 6), com um **Prontuário falso de verdade** (receptor HTTP na porta 47814) que valida cada item da lista com as regras do Prontuário e confere o SHA-256 do arquivo baixado. Organização própria da spec, com a integração ligada só nela; nomes fictícios. Evidência em `.superpowers/evidence/exames-whatsapp/`.

**Spec escrita, ainda não rodada localmente** (roda no `e2e` do CI): o stack local do Supabase deste repositório não estava de pé na sessão que a escreveu. Os casos abaixo dizem o que a spec prova quando rodar; trocar para `PROVADO NA TELA` só depois do primeiro verde.

| Caso | O que a pessoa faz | Resultado esperado |
|---|---|---|
| J42.0 `[P1]` | O admin cria pela tela a chave só `prontuario:media:read` | A chave sai uma vez, com o rótulo do Prontuário |
| J42.1 `[P1]` | A recepcionista abre a conversa | PDF e JPEG com o botão; HEIC com "Peça ao paciente um PDF ou foto comum"; PDF que não chegou com "O arquivo não chegou inteiro ao CRM…"; PDF enviado pela clínica sem nada |
| J42.2 `[P1]` | Clica no PDF | "Enviando…" com `aria-busy`, depois o selo com "por {nome} · {data}" visível (12 px); o falso recebeu 1 pedido com o nome, listou com `dias=60`, validou os itens e baixou bytes idênticos; recarregar mantém o selo |
| J42.3 `[P1]` | Repete o POST pela sessão | 200 sem pedido novo ao Prontuário |
| J42.4 `[P1]` | Envia de contato não vinculado, de segredo recusado e de vínculo não confirmado | Toast e a MESMA frase embaixo do botão, ainda visível depois de 5 s; sem selo |
| J42.5 `[P1]` | Envia quando o Prontuário oscila (503 `crm_indisponivel` na 1ª) | Selo; o falso recebeu 2 pedidos com a mesma `Idempotency-Key` |
| J42.6 `[P1]` | Envia o exame que o clínico já trouxe | "já estava lá · conferido por {nome} · {data}", nunca "por {nome}" |
| J42.7 `[P1]` | A recepcionista envia com o admin olhando a mesma conversa | O selo aparece para o admin em menos de 10 s, sem recarregar |
| J42.8 `[P1]` | Quem só lê abre a conversa | Vê o selo e nenhum botão |
| J42.9 `[P1]` | O admin abre a auditoria | `prontuario.exam_sent` e `prontuario.exam_send_failed`; a lista de mensagens não tem `exam_id` |
| J42.10 `[P1]` | Chave de outra organização pede a lista e o arquivo | `{data: []}` e o mesmo 404 de um id aleatório |
| J42.11 `[P0]` | Instalação sem a integração (a organização do seed) | PDF recebido sem botão nem dica |
| J42.12 `[P1]` | Medidas | Botão ≥ 44 px a 390×844 e ≥ 36 px a 1366×768, sem rolagem horizontal, claro e escuro |

**O que esta jornada NÃO tem:**

- **Prontuário real:** o falso imita o contrato e as regras de `itemDoCrm`; a integração de verdade só se prova na ativação (runbook em `docs/integrations/prontuario-exames.md`).
- **Safari de verdade:** botão, selo e erro no balão não foram abertos no Safari.
- **Configuração pela metade** (estado inválido): coberta nos testes da rota e do cliente, não pela tela — trocar variável no meio da spec exigiria outro `next start`.
- **Mídia que fica pendente para sempre:** sem botão e sem aviso; só a que o worker marcou como falha ganha a dica.

## J44 — Campanhas: público e envio certos `[P0]` (2026-11-18)

Lote 2 da auditoria de 17/11/2026 (itens 13 a 27). A gerente cria, edita, prepara, testa, inicia e duplica uma campanha pela tela, numa organização fictícia própria ("Clínica Fictícia A2") no Supabase local com o `baseline.sql`, app em `next build` + `next start`, sem WAHA e sem Redis. Rodado em Chromium 1440, WebKit 1440 e WebKit 390. Evidência (capturas, medidas e o filtro no banco antes e depois da edição) em `.superpowers/evidence/a2/`.

| Caso | O que a pessoa faz | Resultado esperado | Situação |
|---|---|---|---|
| J44.1 `[P0]` | Cria rascunho com "com negócio no funil / na etapa" e salva uma edição do nome | A edição mostra funil e etapa; no banco, `funis` e `etapas` do `audience_filter` iguais antes e depois | PROVADO NA TELA + banco; rota e tela com teste |
| J44.2 `[P1]` | Abre "Enviar teste" | Nada listado antes de 2 letras; "Enviar para este" pede "Enviar teste para {nome}?" | PROVADO NA TELA (envio real sem WAHA não provado; aviso de sucesso só em teste de tela) |
| J44.3 `[P1]` | Prepara e clica "Voltar para rascunho" | Volta a Rascunho, lista descartada (0 destinatários), "Editar" reaparece | PROVADO NA TELA + banco |
| J44.4 `[P1]` | Abre "Nova campanha" com padrões salvos | Ritmo já preenchido com os padrões da organização | PROVADO NA TELA |
| J44.5 `[P1]` | Duplica | Abre a cópia com aviso; cópia com o funil do card e o número extra do rodízio | PROVADO NA TELA + banco |
| J44.6 `[P1]` | Preenche "a partir das" sem "parar às" | Frase embaixo do campo e Salvar desligado (criar, ritmo da campanha e padrões) | PROVADO NA TELA |
| J44.7 `[P1]` | Campanha com mais de 1.000 pessoas | Números contados no banco | UNIT (dublê cortando em 1.000 linhas) |
| J44.8 `[P2]` | Usa texto salvo e variável | Texto salvo entra na mensagem; balão com "Ana" no lugar de `{{primeiro_nome}}`; variável entra no cursor | PROVADO NA TELA (cursor em teste de tela) |
| J44.9 `[P2]` | Conta o público e muda um critério | O número antigo some | PROVADO NA TELA |
| J44.10 `[P2]` | Inicia com janela 20–22 às 7h | "Só sai entre 20h e 22h" na confirmação; "Aguardando o horário de envio. Volta às 20h." | PROVADO NA TELA |
| J44.11 `[P2]` | Prepara com recorte vazio e depois com recorte certo | Frase "A última preparação não achou ninguém…" aparece sem F5 e some depois | PROVADO NA TELA |
| J44.12 `[P2]` | Olha a campanha | Rascunho sem os quatro zeros, um botão cheio, cancelar em cor de perigo; sem rolagem lateral a 390 px; alvos de 44 px no celular | PROVADO NA TELA + medidas |
| J44.13 `[P2]` | Escolhe etiquetas do público | Menu com as etiquetas dos contatos, sem campo "separe por vírgula" | PROVADO NA TELA |
| J44.14 `[P1]` | Duplica uma campanha que já enviou (envio simulado no banco fictício) | A cópia diz "2 pessoas que já receberam a original ficam de fora"; a contagem mostra "Já recebeu a campanha original" | PROVADO NA TELA (Chromium 1440 e WebKit 390) |

**O que esta jornada NÃO tem:** envio real (sem WAHA), lista de destinatários andando durante um envio de verdade (o recarregar e o filtro por carimbo têm teste) e Safari de verdade (só o WebKit do Playwright).

## J45 — Campanha pelo número oficial com modelo aprovado `[P1]` (2026-12-03)

Pedido da Ilha Odonto: no número oficial, texto livre só chega a quem escreveu nas últimas 24 horas, e a campanha de texto não chegava a ninguém. Migration 0454. **Ainda não provado na tela** (a máquina estava com carga acima de 120 e outras sessões usando o Supabase local); a cobertura abaixo é de teste de tela (Testing Library) e de rota/rodada.

| Caso | O que a pessoa faz | Resultado esperado | Situação |
|---|---|---|---|
| J45.1 `[P1]` | Escolhe o número oficial em "Nova campanha" | Aparece "Como a mensagem sai", já em "Modelo aprovado", com a lista dos modelos aprovados do número | TESTE DE TELA |
| J45.2 `[P1]` | Escolhe o modelo e deixa o campo `nome` como vem | Campo com "Primeiro nome do contato" e reserva "cliente"; balão com o texto do modelo e "Ana" | TESTE DE TELA |
| J45.3 `[P1]` | Apaga a reserva | Frase "quem não tiver nome no cadastro fica de fora da campanha, com o motivo na lista" | TESTE DE TELA |
| J45.4 `[P2]` | Abre um modelo com imagem | Opção desligada com "ainda não suportado na campanha" | TESTE DE TELA + UNIT |
| J45.5 `[P1]` | Escolhe o número por QR | Só texto livre, como antes | TESTE DE TELA |
| J45.6 `[P0]` | Inicia a campanha com modelo | Cada pessoa recebe `type: template` com o seu nome; quem não tem nome recebe "cliente"; o mesmo ator da campanha de texto (gate pré-go-live igual) | UNIT (rodada) |
| J45.7 `[P1]` | O modelo é pausado pela Meta depois de salvo | "Preparar" recusa com a frase e a campanha fica em rascunho | UNIT |

**O que esta jornada NÃO tem:** prova pela tela num build local, envio real à Meta e modelo com imagem.

## J46 — Avisos ao responsável pelo WhatsApp `[P1]` (2026-12-05)

Pedido do André: o atendimento que a IA abre tem de ter DONO, e o dono tem de ficar sabendo sem abrir o CRM. Migration 0456. Spec `docs/superpowers/specs/2026-12-05-avisos-ao-responsavel-design.md`. Prova pela tela: `tests/e2e/avisos-ao-responsavel.spec.ts` (banco do `baseline.sql`, `next build` + `next start`, receptor na porta do WAHA).

| Caso | O que a pessoa faz | Resultado esperado | Situação |
|---|---|---|---|
| J46.1 `[P1]` | Em Equipe, cadastra o WhatsApp de uma pessoa e clica "Enviar teste" | "WhatsApp salvo." e a linha mostra "WhatsApp para avisos: (27) 99000-1401"; o teste diz "Mensagem de teste enviada. Confira no celular." e a frase fixa chega ao número salvo | PROVADO NA TELA (receptor) |
| J46.2 `[P1]` | Em Distribuição de atendimento, escolhe a pessoa do assunto Clínico e o responsável padrão | "Responsáveis salvos." | PROVADO NA TELA |
| J46.3 `[P0]` | A IA abre um caso clínico | A pessoa recebe as quatro linhas pelo número da clínica, sem resumo nem bloqueio | PROVADO NA TELA (receptor) |
| J46.4 `[P1]` | Abre Casos | "Responsável: … · avisado às HHhMM" | PROVADO NA TELA |
| J46.5 `[P1]` | Abre Tarefas | A tarefa do caso, de título neutro "Atendimento para você (Clínico)" (nunca o título do caso), atribuída ao atendente, com "Abrir atendimento" | PROVADO NA TELA |
| J46.6 `[P1]` | Um paciente pede para falar com uma pessoa | O responsável padrão recebe três linhas pelo WhatsApp e Tarefas mostra a tarefa com "Abrir conversa" (link que vem do PostgREST, pelo embed de `avisos_ao_responsavel`); o pedido sair da Central é conferido no banco | PROVADO NA TELA (receptor) + E2E (dreno + banco) |
| J46.7 `[P1]` | A pessoa responde "ok" | O número dela não vira contato nem mensagem; a mensagem do paciente pelo mesmo webhook chega à conversa (controle positivo) | E2E (webhook + banco) |
| J46.8 `[P1]` | O caso é resolvido | A tarefa fecha | E2E (dreno + banco) |
| J46.9 `[P1]` | Fora da janela, sem número, número caído, 3 falhas | O aviso espera ou fica na Central | INVARIANTE (`avisos-ao-responsavel-motor`) |
| J46.10 `[P1]` | Uma pessoa da equipe clica "passar para pessoa" num caso; ou a IA pede pessoa numa conversa já atribuída | O pedido da equipe não vira tarefa nem WhatsApp (fica na Central); o da IA vai a quem já tem a conversa | INVARIANTE (`avisos-ao-responsavel-motor`) |
| J46.11 `[P1]` (08/12) | A IA abre um caso numa conversa do número oficial (só modelo) | O aviso sai pelo primeiro número da clínica conectado por QR, com a trava e o ritmo dele; quem recebe segue o número da conversa; a auditoria do aviso entregue grava o número que enviou. Com um número por QR caído e outro de pé, sai pelo de pé. Nenhum número por QR conectado (só caídos): o aviso espera e tenta de novo. Nenhum número por QR: "não avisado: este canal não envia avisos". A conversa num número por QR segue avisando pelo próprio número | INVARIANTE (`avisos-ao-responsavel-motor`) |

**O que esta jornada NÃO tem:** WhatsApp real (o receptor faz o papel do WAHA), Safari de verdade, a IA abrindo o caso e pedindo a pessoa (a spec grava as linhas que o motor da IA gravaria), o lembrete de caso parado pela tela e o fechamento da tarefa do pedido de atendente (cobertos nos invariantes `avisos-ao-responsavel-motor` e `avisos-ao-responsavel-fechamento`).

## J47 — O gestor abre o Histórico de alterações `[P1]` (2026-12-07)

Achado da revisão do PR 724: o menu e a tela do Histórico aceitavam o gestor, mas a policy `audit_log_select` só entregava linha ao administrador, e o gestor via a lista vazia, sem erro. Migration 0458; por decisão do André, o gestor vê tudo o que o administrador vê, inclusive o dado pessoal que a auditoria guarda.

| Caso | O que a pessoa faz | Resultado esperado | Situação |
|---|---|---|---|
| J47.1 `[P1]` | O gestor entra com e-mail e senha e abre Histórico de alterações | A linha gravada na clínica dele aparece; o estado vazio não aparece | E2E (`historico-do-gestor.spec.ts`, no CI) |
| J47.2 `[P1]` | Atendente, prestador e leitor; gestor de outra clínica | Não leem a linha desta clínica | INVARIANTE (`historico-visivel-ao-gestor`) |
| J47.3 `[P1]` | Quem atualiza um banco com a policy antiga | Recebe a do gestor; reaplicar não recria a policy | INVARIANTE (`historico-visivel-ao-gestor`) |

**O que esta jornada NÃO tem:** Safari de verdade e a exportação em CSV clicada pela tela (a rota é a mesma régua, `requireRole("manager")`, e lê pela mesma policy).
