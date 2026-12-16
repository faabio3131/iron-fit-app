# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

---

# AGENTS.md — IRON FIT CORE — DELTA ONLY

## Missão

Concluir exclusivamente os gaps ainda não resolvidos do IRON FIT CORE até:

**IRON FIT CORE V1.0.0 — GO-LIVE CERTIFIED**

Este arquivo é um contrato operacional para agentes. Não é inventário do produto.

Se uma capacidade já estiver concluída no CURRENT reproduzível, **não reimplementar**. Registrar evidência, preservar e avançar.

## Autoridade

Usar nesta ordem:

1. CURRENT técnico reproduzível: código, schema, migrations, APIs, testes, CI, builds, ambientes e deploys.
2. Prompt/Cronograma Mestre vigente.
3. Arquitetura e documentação funcional vigente.
4. Decisões aprovadas pelo usuário.
5. Identidade visual oficial atual do IRON/FM Tecnologia.

Documento histórico nunca prevalece sobre CURRENT comprovado.

## Regra de execução

Para cada pendência:

**AUDITAR CURRENT → IDENTIFICAR GAP REAL → IMPLEMENTAR SOMENTE O GAP → TESTAR → CORRIGIR → RETESTAR → AUDITAR DIFF → PR → CI → MERGE QUANDO O GATE PERMITIR → PÓS-MERGE → PRÓXIMA PENDÊNCIA**

Falhou:

**causa-raiz → correção → teste de regressão quando aplicável → reteste**

Não pedir autorização para correções técnicas normais dentro do escopo.

Parar somente por:
- gate humano obrigatório;
- credencial externa necessária e indisponível;
- ação irreversível não autorizada;
- conflito arquitetural real;
- risco material fora da autorização;
- blocker externo genuíno.

## Regra de arquitetura

Não duplicar nem substituir:
- autenticação;
- sessão;
- tenant;
- RBAC;
- permissions;
- entitlements;
- regras financeiras;
- APIs canônicas;
- segurança;
- auditoria;
- idempotência;
- Vault;
- Integration Fabric;
- domínio canônico.

Backend continua autoridade das regras de negócio.

Não criar endpoint fictício, persistência falsa ou botão que prometa capacidade inexistente.

---

# DELTAS REAIS A CONCLUIR

## D1 — Alunos 360°

Consolidar a experiência Web do aluno em um workspace único usando APIs e domínios já existentes.

Incluir, conforme RBAC:
- perfil;
- avaliações;
- evolução;
- treinos;
- agenda;
- check-ins;
- acessos;
- consentimentos;
- plano do aluno;
- cobranças;
- pagamentos;
- histórico.

Não criar domínio paralelo.

## D2 — Equipe / RBAC

Finalizar a experiência Web de administração da equipe.

Exibir de forma clara:
- membro;
- função;
- status;
- permissões efetivas;
- áreas permitidas;
- áreas bloqueadas;
- ativação/desativação;
- convite;
- alteração de função.

Certificar:
- SUPER_ADMIN;
- OWNER;
- MANAGER;
- RECEPTION;
- TRAINER;
- STUDENT.

Impedir privilege escalation, tenant spoof, bypass por URL/API e acesso administrativo indevido.

## D3 — Equipment Intelligence

Finalizar a superfície Web como inventário inteligente.

Organizar:
- catálogo;
- inventário da academia;
- busca;
- filtros;
- fabricante/modelo;
- categorias;
- compatibilidade com exercícios;
- candidates;
- governança/review;
- status.

Usar exclusivamente o domínio existente.

## D4 — Biblioteca de Exercícios

Transformar a superfície atual em biblioteca Premium.

Cobrir:
- busca;
- filtros;
- grupo muscular;
- nível;
- equipamento;
- compatibilidade;
- conteúdo;
- vídeo quando aplicável;
- contraindicações.

## D5 — Avaliações

Finalizar a experiência visual de evolução física.

Cobrir:
- histórico;
- peso;
- altura;
- medidas;
- composição;
- comparação temporal;
- evolução;
- observações;
- restrições;
- vínculo com treino.

## D6 — Workout Studio

Finalizar a experiência profissional de criação e revisão de treinos.

Preservar:
**criação manual → DRAFT → candidato IA opcional → PENDING_REVIEW → revisão humana → APPROVED**

A IA permanece advisory e não ganha autoridade crítica.

## D7 — IRON Intelligence Web

Criar ou completar a superfície Web dedicada usando exclusivamente o backend de IA existente.

Incluir, quando permitido por entitlement:
- insights;
- chat;
- recomendações;
- sugestões;
- contexto do aluno;
- candidate generation;
- provenance quando aplicável;
- estados de erro/fallback.

Não criar novo engine de IA.

### Credenciais de IA

Toda API/modelo que alimenta a IA pertence à **FM Tecnologia**.

Exemplos:
- Gemini;
- OpenAI;
- Anthropic;
- providers futuros.

A academia nunca fornece API key de IA.

Credenciais, modelo, endpoint, billing, quotas, fallback e roteamento são administrados centralmente pela FM via Command/Vault/Secret Reference/infraestrutura autorizada.

## D8 — Aggregator Hub Web

Criar a superfície Web faltante somente no escopo permitido pelo launch atual.

Representar:
- resumo operacional;
- fila da recepção;
- elegibilidade;
- visitas;
- risco;
- reconciliação;
- settlement;
- analytics;
- tendências.

Nunca apresentar Wellhub ou TotalPass como live sem homologação real.

## D9 — Integração IRON ↔ FM Command

Implementar a ponte governada entre IRON FIT CORE e FM Command.

Proibido acesso direto entre bancos.

Arquitetura:

**IRON canonical APIs ↔ contrato server-to-server versionado ↔ Integration Fabric do FM Command**

Criar contrato canônico versionado do IRON conforme o padrão vigente do Command.

Expor apenas fatos necessários, com:
- productId;
- tenantId;
- source;
- timestamp;
- schemaVersion;
- mappingVersion;
- freshness;
- provenance;
- correlationId quando aplicável.

Fatos candidatos:
- identidade do produto;
- academia/tenant;
- trial;
- onboarding;
- assinatura;
- status operacional;
- usage;
- engagement;
- health;
- fatos comerciais necessários;
- métricas autorizadas.

Nunca transformar ausência em zero.

## D10 — Centralizar Billing FM no Command

Reconciliar o billing do IRON com a arquitetura corporativa da FM.

Separação obrigatória:

**Permanece no IRON:** academia → aluno.

**Autoridade do FM Command:** FM Tecnologia → academia.

Auditar o `saas-billing` existente e classificar cada componente como:
- KEEP;
- ADAPT;
- MIGRATE AUTHORITY TO COMMAND;
- REMOVE somente se comprovadamente obsoleto.

Eliminar duas autoridades concorrentes.

A área "Assinatura IRON" pode continuar no produto, mas deve consumir a autoridade financeira canônica.

## D11 — Command → IRON: licença e entitlement

Implementar o fluxo governado:

**cliente → plano IRON → Command → invoice → gateway FM → pagamento confirmado → entitlement/licença IRON**

Cobrir:
- active;
- grace;
- delinquent;
- suspended;
- cancelled;
- renewal;
- upgrade;
- downgrade.

Exigir:
- server-to-server auth;
- idempotência;
- replay protection;
- tenant/product binding;
- audit;
- provenance.

Webhook externo nunca libera entitlement diretamente.

## D12 — Homologações externas

Executar apenas com ambiente/credencial real.

### Configuráveis por tenant
- Meta;
- WhatsApp;
- Google operacional da academia;
- fiscal/provider pertencente ao cliente;
- Wellhub;
- TotalPass;
- integrações futuras do tenant.

Fluxo obrigatório:

**Integration Center → configuração pública → secretReference → Vault → adapter**

Nunca exigir alteração de código por cliente.

### Contas da FM Tecnologia
- FM Command;
- Asaas;
- Cakto;
- e-mail da plataforma;
- Gemini;
- OpenAI;
- Anthropic;
- outros providers cognitivos;
- serviços corporativos.

O cliente não informa essas credenciais.

Status permitidos:
- PRODUCTION HOMOLOGATED;
- SANDBOX HOMOLOGATED;
- IMPLEMENTED / EXTERNAL BLOCKER;
- DISABLED / OUT OF LAUNCH.

## D13 — E-mail transacional da FM

Se ainda não houver homologação final comprovada, certificar:
- signup;
- verificação;
- recuperação;
- alteração de e-mail;
- notificações críticas;
- domínio;
- SPF;
- DKIM;
- DMARC;
- bounce;
- retry;
- redaction.

## D14 — Fiscal externo

Homologar somente quando houver provider, município, credenciais/certificados e ambiente autorizado.

Testar:
- emissão;
- consulta;
- cancelamento;
- reconciliação;
- falhas.

Nunca declarar homologação sem evidência.

## D15 — Visual Premium final

Após fechar os gaps funcionais, finalizar o Visual Premium no produto real.

Eliminar:
- raw JSON;
- aparência técnica;
- códigos internos desnecessários;
- formulários crus;
- template genérico repetido;
- inconsistência de espaçamento;
- ações sem feedback;
- roxo legado dominante (`#8b5cf6`/`#7c3aed` e variantes).

**Identidade oficial (atualizado 2026-10-25, decisão do Fábio): verde
neon sobre preto, a mesma identidade do site institucional
(fm-site-novo), não azul.** A referência anterior a "identidade azul
oficial do IRON" neste arquivo estava desatualizada e não deve ser
seguida. Paleta canônica em `src/theme/colors.ts`
(`accent: '#2BF47A'`, fundo `#0a0e1a`/`#080c17`). Qualquer "azul
oficial" citado em documentos históricos é superado por esta decisão.

Blocos/cards devem acender um brilho verde neon ao passar o mouse
(hover, web), igual ao efeito já usado no site — ver `GlowCard` em
`src/components/GlowCard.tsx`. Em touch (mobile/app nativo) não há
hover; o estado de repouso já reflete a identidade.

Títulos de bloco/seção usam o verde de acento (não só preto e
branco) — ver `sectionTitle` em `src/web/CommercialWebApp.tsx` como
referência. Texto/ícone sobre preenchimento sólido do verde usa
`colors.onAccent` (quase-preto) para manter contraste legível —
nunca texto claro sobre o verde neon brilhante.

Cada módulo deve refletir sua função.

## D16 — Auditoria de clicáveis

Auditar toda a Web final:
- buttons;
- cards;
- links;
- tabs;
- chips;
- menus;
- ações;
- formulários;
- modais.

Zero elemento visualmente clicável sem handler real.
Zero capacidade existente inacessível por erro de UI.

## D17 — Responsividade e acessibilidade

Certificar:
- desktop;
- notebook;
- tablet;
- Web mobile;
- Android;
- iOS.

Validar:
- overflow;
- clipping;
- focus;
- keyboard;
- labels;
- touch targets;
- contraste;
- modais;
- loading;
- error;
- empty state.

## D18 — Fechar Macro O

Executar:
- testes;
- lint;
- typecheck;
- build;
- Android export;
- iOS export;
- Web export;
- container;
- HTTP smoke;
- regressão.

Publicar preview real.

### Gate humano obrigatório

O merge final do Macro O é proibido até aprovação visual explícita do usuário.

Se houver correções:
**corrigir → testar → CI → redeploy → nova revisão**

Após aprovação:
**merge → pós-merge → Macro P**

## D19 — P → Q → R → S → T

Depois do Macro O:

### P — Commercial E2E
Executar jornada real:
**visitante → trial → provisioning → login → onboarding → academia → equipe → aluno → avaliação → treino → agenda/acesso → financeiro academia → plano IRON → FM Command → billing → pagamento → entitlement → Web/mobile**

Testar retry, replay, concorrência, idempotência, expiração, falha de pagamento, dunning, cancelamento, remoção de entitlement e tenant isolation.

### Q — Security & Performance
Testar:
- cross-tenant;
- IDOR;
- privilege escalation;
- spoofing;
- MFA;
- step-up;
- session/refresh/reset replay;
- brute force;
- forged webhook;
- payment mismatch;
- entitlement bypass;
- secret leakage;
- IA tenant leakage;
- prompt injection boundary;
- provider errors;
- Vault isolation.

STOP-SHIP para crítico/alto, cross-tenant leak, secret leak, privilege escalation, PAN/CVV.

Medir p50, p95, p99, throughput, error rate, CPU, memória e DB/connections.

### R — Commercial Readiness
Auditar produto final:
- Web;
- mobile;
- backend;
- Command;
- billing;
- gateway;
- e-mail;
- fiscal;
- providers;
- AI provider central;
- DB;
- migrations;
- backup/restore;
- Vault;
- LGPD/legal;
- observability;
- alerts;
- runbooks;
- DNS/TLS;
- rollback.

GO somente por evidência.

### S — V1.0.0
Congelar SHAs, schema, migrations, URLs, Launch Matrix, providers, Command connector, configuração de IA, known debts, changelog, release notes e rollback.

Criar release/tag:

**IRON FIT CORE V1.0.0**

### T — Go-live
Executar preflight, cutover, smoke real, monitoramento e validação pós-go-live.

---

## Integrações configuráveis — regra permanente

Integração pertencente ao cliente deve ser configurável por tenant.

Nunca exigir:
- editar código;
- alterar `.env` por academia;
- criar branch;
- novo deploy por cliente.

Credenciais de tenant ficam no Vault por referência, com masking, step-up, MFA quando aplicável, rotate, replace, verify, revoke, audit e environment isolation.

## Segurança

Nunca expor secrets.

Respeitar:
- Vault/Secret References;
- tenant isolation;
- RBAC;
- entitlements;
- step-up;
- MFA;
- least privilege;
- audit;
- idempotência.

Cross-tenant leak, secret leak, privilege escalation, PAN/CVV persistido/logado ou vulnerabilidade crítica/alta = **STOP-SHIP**.

## Checkpoint obrigatório

Manter:
- Macro;
- WP/delta;
- repositório;
- branch;
- HEAD;
- PR;
- CI;
- testes;
- deploy;
- ambiente;
- migrations;
- Command integration;
- providers;
- AI provider central;
- merge;
- blocker;
- próximo passo.

## Fechamento

Este arquivo contém somente pendências.

Antes de iniciar qualquer delta:
1. verificar CURRENT;
2. comprovar que o gap ainda existe;
3. se já estiver concluído, não alterar;
4. registrar evidência e avançar.

Quando todos os deltas estiverem concluídos, executar uma **auditoria final profunda pós-execução** comparando:

**arquitetura × backend × APIs × Web × mobile × Command × RBAC × entitlements × billing × integrações × segurança × CI × deploy × produto real**

Objetivo final:

**IRON FIT CORE V1.0.0 — GO-LIVE CERTIFIED**


## Checkpoint vigente — ALERTAS-1 / W01 / A9 (29/10/2026)

- CURRENT visual comprovado: PR #56 já MERGED na main `3eacb6217fd89f41b0c57a9646224b905d178fc2`. Não tratar #56 como pendente nem reverter sua marca, responsividade, Fiscal, Privacidade, OAuth ou módulos premium.
- Backend: PR faabio3131/iron-fit-backend#186 MERGED após CI integral `40903399389` SUCCESS; main `51e54d9aa911b08609c49459fb5311d0f01f2e73`; pós-merge `40904429721` em execução na última consulta. Local 820/820 PASS. Dez tipos iniciais conectados a fatos canônicos; manutenção com API real, dedupe/concorrência, autoridade atual de destinatários, quiet hours/DST, lease recovery, DLQ e escalação crítica sem loop. Push DISABLED/OUT_OF_LAUNCH; homologação física Evolution/e-mail segue PENDING_EXTERNAL.
- App vigente: PR #60 / branch `feat/manager-alerts-premium-reconciled`, criada sobre a main premium. Substitui a PR #58 antiga/conflitante. Preservar #58 até certificar #60; depois encerrá-la como superseded, nunca mesclar a versão antiga.
- Diferença funcional: sino/inbox OWNER/MANAGER; leitura/reconhecimento/resolução; preferências e-mail/WhatsApp; Evolution QR/status/logout governados pelo backend; situação operacional e manutenção no inventário real para OWNER/MANAGER com entitlement. Sem status conhecido retornado pela API, sem ações e sem estado OPERATIONAL inventado.
- Equipamento: POST /equipments/:id/operational-status com payload apenas status; tenant/actor vêm da sessão. Recarrega fonte canônica após sucesso; não anuncia sucesso em caso de erro. Demais perfis somente leitura.
- Push explicitamente indisponível e inativável na UI e API, sem falso SENT. Credenciais da Evolution nunca expostas ao tenant.
- Correções verificadas: datas civis no cockpit preservam o dia informado; vencimentos do read model de billing respeitam o calendário UTC canônico; controles de preferência preservam semântica acessível de botão selecionável.
- Gates da árvore reconciliada executados: typecheck PASS; lint 0 erros/24 warnings herdados; Jest integral 80 suítes/348 testes PASS, sem skips; exports Web/Android/iOS PASS; diff sem erros. Uma falha local por timeout durante primeira rodada não se repetiu no reteste dirigido e na suíte integral; nenhuma assertion removida ou relaxada.
- Candidate de código atual: `c6ba956`; aguardar CI integral do HEAD após este checkpoint antes de merge. Não declarar CI verde com base apenas nos testes locais. Nenhum deploy, alteração de ambiente ou homologação externa executado nesta retomada.
- Próximo passo: CI #60 → corrigir falhas → merge autorizado apenas se todos os gates verdes e sem conflitos → verificar pós-merge → fechar #58 como substituída → continuar cronograma C/W/I e P→Q→R→S→T pelos gaps reais. Teste físico Evolution continua adiado conforme decisão do usuário.


---

## CURRENT OFICIAL — RECONCILIAÇÃO PÓS-FECHAMENTO INTERNO (29/10/2026; última CI observada 30/10 UTC)

**PREVALÊNCIA OPERACIONAL:** este checkpoint substitui, para retomada, qualquer "próximo passo", estado IN_PROGRESS, Draft ou PR aberta citado em checkpoints anteriores neste arquivo. Os registros precedentes são histórico, não backlog. O CURRENT reproduzível do GitHub sempre prevalece. Não reconstruir nem reabrir blocos concluídos.

### Baseline remoto verificado

- Backend `faabio3131/iron-fit-backend`: `main` **`1315ae852265c63313c2fdc492a647aa12978d42`**, PR **#206 MERGED**.
- Backend #206: CI pré-merge **`40988669933` SUCCESS**; CI pós-merge da main **`40989167122` SUCCESS**, 57 etapas do job concluídas sem falha, cobrindo migrations, lint/typecheck, build, regressão, HTTP/E2E com PostgreSQL descartável, seis perfis, Web/browser, OWASP ZAP passivo, Command, recuperação pós-restart, comunicação/LGPD e container.
- App `faabio3131/iron-fit-app`: `main` **`fe89fae6bcc1fde9da73a49003b709d46809ec71`**; CI app **`40984368361` SUCCESS** (evidência de consulta anterior).
- **Zero PRs abertas** em ambos os repositórios no momento desta reconciliação. Não confundir com a PR específica deste checkpoint documental.

### Matriz de capacidades — não repetir implementação

| Capacidade | CURRENT interno comprovado | Evidência | Fronteira restante |
| --- | --- | --- | --- |
| IRON Intelligence / geração de candidatos e revisão governada | Adapters AI centralizados, Vault, multiprovedor/fallback e orçamento integrados; fluxo de revisão humana preservado | backend PRs #178, #179; testes no gate integrado | Homologação externa de modelos/credenciais não inferida de adapter nem de CI |
| Comunicação academia→aluno | Adapter Evolution WhatsApp e recuperação de leases SENDING integrados; comunicação/consentimento preservados | backend #184, #191 e #175; E2E CI #40989167122 | Envio/recebimento físico externo e credenciais de tenant: não homologados apenas por CI |
| Alertas OWNER/MANAGER | Dez fontes canônicas, inbox, RBAC por tenant, outbox, quiet hours, retry/DLQ e Evolution por academia integrados | backend #186, #187; app #60, #61, #62; CI #40989167122 | Homologação física Evolution/e-mail pendente; push DISABLED/OUT_OF_LAUNCH |
| Integração visual/QR WhatsApp | Configuração QR/status e controles governados incluídos no produto real; ausências não mascaradas | app #62, #63 e #66; backend #184 | QR real, webhook e envio físico exigem ambiente/provider autorizado; não proclamar live |
| Financeiro academia→aluno | Checkout por tenant Stripe e Mercado Pago, confirmação por API do provider, webhooks assinados, conciliação opt-in, retry limitado, estorno integral e revisão chargeback | backend #193–#206, especialmente #196, #199–#206; app #67–#73; CI #40989167122 | Provas de transação/settlement reais e homologação do gateway continuam externas |
| Revisão fiscal de estornos | Retorno `fiscalReviewRequired` integrado; cancelamento NFS-e não é automático | backend #206 com CI antes/depois do merge | Cancelamento fiscal externo deve ser explicitamente autorizado, confirmado e reconciliado |
| Segurança interna e Commercial E2E | Adversarial HTTP, tenant/RBAC, step-up, carga controlada, ZAP passivo, navegador/API/PostgreSQL e Command exercitados | backend #171, #174, #175, #176; CI #40989167122 | CI descartável não prova pentest ativo autenticado, capacidade produtiva nem GO-LIVE |
| UI financeira existente | Web academia com checkout, verificação, eventos, estorno e conciliação | app #67–#73 | Não presumir que backend/API/UI estejam publicados em produção sem observar deploy |

### Classificação e próximos gates

- **DONE_INTERNAL/CERTIFIED**: blocos anteriores com PR integrada e CI verde. Não reabrir apenas por texto de checkpoint antigo.
- **IMPLEMENTED/EXTERNAL BLOCKER**: provider real, pagamentos/estornos reais, e-mail domínio/SPF/DKIM/DMARC, Evolution QR/envio físico, fiscal município/certificado/protocolo; evidência externa obrigatória.
- **DISABLED/OUT OF LAUNCH**: push sem adapter/dispositivos homologados.
- **NOT YET CERTIFIED FOR GO-LIVE**: Macro P/Q/R/S/T como *certificação global e/ou evidência externa*, sem afirmar que sua implementação interna está faltando. Antes de abrir WP, produzir matriz requisito→código→teste→CI→ambiente→gap real; se coberto, marcar DONE e avançar.
- **Sem deploy nem homologação externa executados nesta reconciliação.** A existência de PR de promoção não prova operação efetiva do provider.

**Próxima ação permitida:** reconciliar o critério formal de prontidão R, a matriz dos providers e evidências de ambientes/serviços efetivamente observáveis. Só programar gaps internos reproduzíveis. Não abrir um novo bloco genérico P ou Q sem falha específica.


## CURRENT — Piloto comercial / Fase 2 (04/11/2026)

- Entrada do piloto exclusivamente por Testar grátis e convite da equipe. Backend #217 integrado em a5e8430, pré/pós CI 41872805440/41874060440 SUCCESS. Seed #216 encerrado sem merge.
- Branch atual `feat/pilot-reception-workspace-20261104`: módulo Matrícula e caixa OWNER/RECEPTION, fechamento do próprio operador e configuração do balcão na área Financeiro protegida do OWNER. CPF, nascimento e URL HTTPS de foto adicionados ao cadastro real e perfil do aluno.
- Backend dependente `feat/pilot-reception-desk-20261104`: /reception, política opt-in com OWNER+step-up, plano da academia, idempotência e liquidação financeira canônica. Sem nova autoridade de billing FM. Não publicar UI sem a API/migration correspondente.
- Validação local candidata: typecheck PASS; lint zero erros/24 warnings herdados; 88 suítes/390 testes PASS. Nova CI e gate cruzado no backend obrigatórios antes de merge; não inferir homologação/deploy por testes.
- Próximo passo: CI app + backend/browser/PostgreSQL → corrigir → integrar somente verde → pós-merge → próxima fase interna do piloto. Nenhum dado real ou segredo solicitado ao cliente para seed.


## CURRENT — Fase 3 / Workout Studio (04/11/2026)

- Fase 2 integrada: backend #218 `af86fa2`, app #83 `b0f161c`; CI pré-merge 41877912066/41877081658 SUCCESS, 937 testes backend/390 app e 9 jornadas HTTP PostgreSQL PASS. Pós-merges 41880622803/41880677293 devem ser consultados.
- Branch atual `feat/pilot-workout-templates-20261104`: cinco modelos de partida no composer existente, resolvidos pelo backend segundo biblioteca/inventário do tenant. Modelo indisponível é desabilitado com motivo; falha do endpoint opcional não bloqueia criação manual. Carregar modelo não grava nem aprova treino.
- Validação local: typecheck/lint sem erros; 89 suítes/393 testes PASS. Backend correspondente tem 941 testes PASS e novo teste HTTP/modelo/revisão humana; CI cruzada pendente.
- Próximo passo: CI nos dois repositórios + navegador real antes de merge; depois pós-merge e Fase 4. Sem deploy. Geração por IA real continua sob integração governada existente e revisão humana.

- Conferência da Fase 3 também completou carga/orientação no composer e na revisão profissional. O backend e a tela do aluno já suportavam suggestedLoad; agora a UI transmite o campo sem perder a aprovação humana. Gate de navegador deve verificar a carga do professor até a tela do aluno.


## CURRENT — AGENTES.md de fechamento interno (09/11/2026)
O cronograma operacional vivo até IRON FIT CORE V1.0.0 GO-LIVE CERTIFIED está em [AGENTES.md](AGENTES.md) nesta árvore e no backend canônico. Este checkpoint tem precedência sobre WPs históricos ainda listados acima; confirmar HEAD/CI antes de marcar cada fase. Cakto e licença SaaS são governados por FM Command, não por botões locais; Macro O final exige aprovação visual humana explícita.

## CHECKPOINT VIVO — 16/12/2026
Piloto comercial aprovado internamente pelo parecer final independente após as correções NOVO-APP-01 (este repositório, `3bca85f`) e NOVO-BE-01 (Backend #349). Merge da PR #180 aguarda a aprovação visual explícita do proprietário (O23) e deve ocorrer junto com Backend #349 e Command #246. Detalhes em [AGENTES.md](AGENTES.md); estado vivo na issue #243 do backend. Deploy e go-live continuam fora deste gate.
