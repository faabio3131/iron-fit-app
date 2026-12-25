# AGENTES.md — IRON FIT CORE Web/Mobile | Fechamento comercial V1.0.0
**Checkpoint 18/11/2026 — CURRENT, DELTA ONLY.** Este arquivo integra o cronograma canônico completo no backend: https://github.com/faabio3131/iron-fit-backend/blob/main/AGENTES.md . Leia também o AGENTS.md local e os Prompts Mestres O→T. CURRENT reproduzível prevalece sobre notas históricas.

## Missão
Finalizar **o app existente**, não demo ou visualização paralela. Todas as telas devem conversar com API real, sessão real, RBAC + permission + tenant + entitlement + step-up, e proteger o fluxo acadêmico. Mudar domínio/estado no backend; nunca inventar autoridade na Web. Mobile é o mesmo produto, com experiência profissional completa.

## Prioridades e dependências técnicas
| WP | Frente do aplicativo real | Critério de aceite |
|---|---|---|
| IF-P0-05 | Trial público, login, onboarding, OWNER, escolha do plano, checkout dinâmico e retorno de pagamento conforme FM Command/Cakto | Nunca iniciar compra sem vínculo tenant/invoice. Nunca marcar pago por redirect; só exibir estado canônico após S2S do backend. URL de Cakto validada e gerada após autenticação. |
| IF-P1-01 | Alunos, recepção/matrícula, equipe, treinos (DRAFT→revisão PROFISSIONAL→ativo), equipamentos, agenda/check-in, QR e financeiro academia→aluno | Testar UX role a role, botões, rotas, filtros, validações, idempotência, RBAC e tenant isolation com backend real. |
| IF-P1-03 | Premium Web/mobile já existentes: Cockpit, Alunos 360, Equipment Intelligence, Workout Studio, Agenda, Access Center, Integration Center, Security Center, Privacy Center, Creator, Aggregator, comunicação | Sem raw JSON ou dados fictícios. Preservar identidade oficial verde neon sobre preto, conforme AGENTS.md local e PR #108/#109; não reabrir visual aprovado. Testar 320/768/1024/desktop, Android/iOS conforme capacidade real. |
| IF-Q-01 | Segurança frontend, storage/sessões, tratamento HTTP 401/403, step-up, dados sensíveis, links e parâmetros/retornos | Testes adversariais e E2E; frontend não amplia permissões do backend. |
| IF-R/S/T | Readiness, build/release/smoke de Web e mobile, conferência pós-deploy | Evidência e CI para SHAs reais; nenhuma funcionalidade da Cakto é considerada live sem webhook e licença end-to-end. |

## Gates
- Macro O: O22 preview no produto real → O23 **aprovação visual explícita do usuário** → O24 merge final. Não presumir que aprovação anterior se estende a diff visual novo.
- P/Q/R/S/T seguem com CI, testes de navegador, mobile, segurança e release. Garante **zero** STOP-SHIP para GO.
- Checkout Cakto pertence ao FM Command; não criar billing paralelo no app ou usar link público compartilhado sem referência canônica da compra.
- Provedores de hardware/emails/IA/fiscal dependentes de configurações externas devem ser classificados IMPLEMENTED/EXTERNAL BLOCKER, nunca como homologados sem evidência.

## CURRENT verificado 18/11/2026
- App main `0edd596026695d1d65588dbcb0d0e4b451f6eac0`, production `1c7df687b771f1f1ba6e567350bb9010a014becb`; única diferença entre árvores: workflow específico de production. PRs #125–#131 integradas, exceto #128 substituída pela #129. Histórico de treinos e Alunos 360°, A1 delegado, checkout e leitura canônica já implementados. Não reconstruir.
- Backend production `15bbd2ee45949d8ed6cef389927b4eeca6fec19e`; CI pós-merge #44430334749 SUCCESS (63 etapas). Command autoridade V1 `faabio3131/FM-CONTROL-CENTER`, não V2. Deploy físico do último SHA ainda UNCERTIFIED nesta execução.
- IF-P0-05 / P3: corrigir exclusivamente falhas reproduzíveis do painel de assinatura e completar os contratos de autosserviço autorizados (O12), sem criar mutação local. Candidata #132 acumulativa: fallback legado aprovado na CI #44439235505 do HEAD anterior; agora inclui histórico oficial de faturas/pagamentos, indicação de truncamento, linguagem comercial e bloqueio de contratação duplicada para contrato atual. Command #218 recupera a fatura pendente após reload. Próxima cobrança verificada via contrato oficial Cakto e vínculo de pedido/fatura no Command #218; não estima se indisponível. Gestão/cancelamento por portal oficial independente somente para contrato Cakto comprovado (sem mutação local). Recibo e migração direta de oferta continuam abertos. Novo HEAD ainda UNCERTIFIED.
- IF-P1-02: usar contrato real NFCore #542 para A1; validade de readback apresentada/limpa em erro, substituição usa a mesma delegação e provisionamento atômico do Vault. Sem inventar revogação ou fingerprint: NFCore ainda não fornece contrato S2S dessas operações; coordenação na issue #524. Nenhum PFX/senha cruza IRON.
- IF-P1-01: preservar academia/treino/financeiro/alertas já construídos; certificar apenas composição final e corrigir falhas concretas.
- IF-P1-03: #110 somente refinamentos remanescentes; remoção UUID #126 e histórico #127/#130 concluídos no código. O23 para mudanças visuais conforme governança; curadoria profissional externa.
- IF-Q/R/S/T: evidências prévias são reaproveitáveis por SHA; executar gates obrigatórios na candidata final. Não repetir CI verde sem alteração relevante. Testes físicos/provider ficam segregados.
- Checkpoint canônico e ordem permanente: AGENTES.md backend e issue #243. Sem cronograma paralelo.

## Procedimento
AUDITAR → IMPLEMENTAR DELTAS ACUMULADOS → TESTAR alterações → DIFF → CI FINAL → MERGE SE GATE VERDE → PÓS-MERGE. Não abrir PR por correção pequena; preservar gates automáticos. Sempre registrar repos, branch, SHA, PR, CI, ambiente, bloqueador e próxima ação. Não inventar PASS.

### CURRENT — recibos, legibilidade e fechamento residual
#132 amplia área comercial com reenvio de comprovante Cakto apenas para fatura paga e referência autorizada, sem enviar e-mail arbitrário, sem comprovar entrega. Backend #277/Command #218 governam segurança e rate limit. Refinamento O23 preserva asset/verde oficial, melhora contraste, legendas, hierarquia Cockpit e tamanho de alvos interativos; revisão visual real ainda necessária. CI da revisão anterior #44443766278 SUCCESS; novo HEAD necessita gate. Sem merge, deploy ou homologação.

### CURRENT — P6 retirada local A1
NFCore #562 + backend #277: UI de proprietário com confirmação explícita de retirada no cofre, somente HOMOLOG e vínculo ativo; status ABSENT apenas com readback NFCore. Sem efeito sobre revogação ICP-Brasil, sem certificado real, sem alteração fiscal oficial. Teste focado adicionado; CI da nova HEAD necessária.


### CURRENT 19/11/2026 — P3 integrado, saldo P6/O23
- PR #133 funcional, sem refinamento de estilos, MERGED na main `73c1a263632135fd4a41a924001e011931e67023`; CI pré-merge #44614672989 SUCCESS. CI pós-merge #44625645098 em execução no checkpoint. #132 reconciliada com main; permanece somente saldo P6/A1 e refinamentos #110/estilos. Preservar todos os componentes e testes do HEAD anterior. Revisão independente fiscal e aceite visual específico ainda exigidos; sem produção ou deploy neste checkpoint.

### CURRENT — 08/12/2026 — IF-Q-01 / IF-P1-03: governança do catálogo global
- Base app `82d71b3db0bb3668a8a16fdb51dd6510399665cf`; backend #321 integrado em 0a1ffdbcb0d8d86e7192be4d30a25976a40eb815, CI pós-merge 4/4 SUCCESS. Academias mantêm pesquisa/filtros/vídeos aprovados/compatibilidade; escrita global migra à plataforma FM, com reautenticação administrativa. Contagem de uso somente do tenant; não inventar zero. Sem alteração visual global, sem deploy. Candidata depende de contrato backend correspondente; CI local/cumulativa pendente. Cronograma canônico issue backend #243. Não publicar isoladamente.
- Reteste: HEAD inicial `81c694d5f746f7e3cdb6028b4958253a0192d320`, Mobile + Web CI #48096223665 falhou em react-hooks/set-state-in-effect. Corrigido carregamento com timer cancelável e guarda mounted, conforme padrão existente, sem desabilitar lint. Novo HEAD e composição exigem nova CI. Sem merge/deploy.

### 10/12/2026 — DELTA pós-auditoria C02/C04 (candidata)
- Billing: oferta válida não autoriza checkout sem leitura canônica válida do FM Command; ausência confirmada de assinatura é distinta de indisponibilidade. Preservada #317, sem preço ou cobrança local.
- Shell Web: seleção efetiva e fetch/render subordinados aos módulos permitidos; refresh aguarda autoridade, não dispara fetch antigo; respostas superadas descartadas. Aviso de conciliação vinculado a charge/event, não replicado em outras linhas. Integrações: seleção não reconsulta catálogo e botões escuros têm texto legível.
- Regressões direcionadas às rotas/permissões e ao estado financeiro. CI pendente; sem nova revisão integral de O e sem deploy. Checkpoint canônico issue backend #243.

### 10/12/2026 — DELTA Q / gates de segurança Web
- Servidor estático: rejeita sintaxe Windows/ADS/NUL e traversal, verifica caminho físico contido no diretório de exportação, preserva SPA fallback e saúde. Regressão HTTP real estendida.
- npm audit: falha de processo/relatório, relatório incompleto e contagens incoerentes são bloqueadores; resumo semanal também fail-closed. Exceções expiradas não foram renovadas. Gitleaks: checksum oficial verificado e intervalo Git explícito, sem ignorar falha de diff. Sem novos providers, UI ou deploy; CI candidata pendente. CURRENT #243.

### Recertificação Q — isolamento da sessão (11/12/2026 BRT)
Correção funcional, sem mudança visual ou novo contrato backend: requests autenticados vinculados à geração da sessão (login/restore/logout), refresh single-flight por geração e CAS de rotação, rejeição de respostas/retentativas da sessão anterior. Persistência SecureStore/sessionStorage serializada; logout fecha a autoridade local imediatamente e revoga o token mais recente de uma rotação já iniciada, sem apagar login posterior. AuthProvider descarta intenções de login/restore e perfis superados. Regressões comportamentais para atraso 200/401, refresh, logout, restore e persistência concorrente. Referência SDK 57 mantida; nenhuma atualização de dependência. CI e revisão independente obrigatórias antes do merge. CURRENT canônico backend #243.


### Residual D-02 — 12/12/2026
- Web/Mobile operacional usa CommercialWebApp: ocultar módulo de avaliações da recepção e evitar GET clínico em Student360; limpar avaliações na troca de aluno/revogação de leitura. Autoridade continua no backend D-02. Testes de navegação e consulta sem dados de saúde da recepção. Candidata independente sobre #176; CI/revisão antes de integrar.


### Residual APP-03 — 12/12/2026
- Recuperação do carregamento inicial fail-closed; erro de leitura do shell separado de falha da mutação, retry explícito somente de leitura após write confirmado, trava síncrona para evitar concorrência de mutações e epoch para descartar resposta obsoleta. Regressões reais de renderização/retry, inclusive POST de aluno bem-sucedido seguido de falha de readback. CI e auditoria independente pendentes; sem deploy ou mudança visual premium.

### 13/12/2026 — ARQ-01 delta comunicação (Draft)
- COM1 passa a montar CommunicationCenter no shell real. Preservados escopo, ausência de leitura administrativa de integração, opt-in de automações, confirmação explícita, reconsulta de matrícula/consentimento antes de POST, trava síncrona, fail-closed em erro de leitura, retry somente leitura e preservação de write confirmado. Regressões de montagem por perfil e bloqueio em falha. Agenda, acessos e financeiro ainda não montados; não declarar ARQ-01 encerrado. D-03 consumidor e revisão visual/CI pendentes; sem deploy.

### 13/12/2026 — D-03 consumo transversal Web/mobile
O cliente HTTP compartilhado agora percorre páginas de alunos, cobranças e assinaturas, preservando filtros, geração de sessão, arrays existentes e mutações. Limites explícitos, validação de IDs/cursor, sem retorno parcial ou truncamento silencioso; compatibilidade de rollout apenas na primeira resposta legada. Consumidor que solicita limit/cursor explicitamente conserva seu contrato. Testes de transporte escritos. Sem cache global, merge ou deploy; CI e interoperabilidade com Backend #345/#348 obrigatórias. Limite cliente de 10.000 registros exige evolução de navegação/filtros para volume maior; não promete lista ilimitada.

### 13/12/2026 — ARQ-01 composição dos quatro workspaces reais
Agenda, Acessos e Financeiro agora montam componentes canônicos nas rotas reais, completando a montagem junto com CommunicationCenter. As implementações antigas não montadas foram substituídas pela composição existente (não por UI paralela). Agenda preserva calendário/check-in/gestão, agrega filtros de aluno e status; acesso mantém terminal, QR, hardware e tokens de exibição única; financeiro preserva parser de centavos, recebimento confirmado, reconciliação, checkout e caixa, adiciona leitura de assinaturas e histórico real limitado a 500 registros, sem total fictício. Gates de role/step-up mantidos. Testes de rotas e componentes reais substituem testes que certificavam versões inativas; as suítes existentes de segurança e operação foram preservadas. Build, CI, revisão visual e certificação independente pendentes. Sem merge/deploy.

- 13/12/2026 — APP-002-F1/F3 e APP-005-F5: fixtures multi-tenant derivam escopo do bearer realmente enviado; chat cobre sanitização e 401/403/429/503 com mensagens seguras distintas; contrato vivo usa storage stateful e restringe mutação a API CI loopback. O gate cross-surface deve apontar para este HEAD exato. Nenhum teste simula certificação da keychain física ou oferta comercial real.

- 13/12/2026 — L1-A5.8/IntegrationCredentialsPanel: leitura fail-closed, retry explícito somente GET, preservação do aviso de mutação confirmada, fence de carregamento e trava síncrona de writes, remount por tenant/roles, revalidação de provider/capabilities, limpeza de segredos inclusive OAuth, verificação exige confirmação canônica. Controles inativos mais legíveis e alvo de 44px. L1-M7 terminal: envelope inválido não vira verde nem descarta requestId; evento do scanner não substitui consulta pendente. Regressões de comportamento adicionadas. A1 direto já tem testes positivos/negativos e destino NFCore HTTPS; homologação externa não presumida. FKs auxiliares ainda requerem inventário e auditoria. CI nova obrigatória.

- 13/12/2026 — CI #45/Mobile+Web #1277: 535/537 testes aprovados; duas asserções estáticas exigiam a montagem anterior sem key e a variável catalogProviders. Preservados o remount por tenant/roles e a validação fail-closed do catálogo antes de filtrá-lo; O13 exige o OWNER no novo JSX, Google-1 mantém filtro e ganha teste comportamental do provedor genérico excluído. Sem alterar autorização ou relaxar assertions. Reteste obrigatório.

## Checkpoint 14/12/2026 — fechamento residual npm audit
- PR App #180: ensaio isolado 49303283431/job 151700994247 aprovado com 0 vulnerabilidades, 108 suítes/545 testes, cobertura instrumentada, Web export e Expo Doctor 21/21. Lockfile verificado por SHA-256 `53c43cb2c8cd12c3a71ba2a468dc903b2fdabc6eaea8cb1a20b004f25e8ae768`. Evidência detalhada: docs/IRON_APP_DEPENDENCY_REMEDIATION_20261214.md.
- Manter gate npm audit em low, preservar SDK e todas as suítes. Candidata ainda sujeita à CI efetiva, S0 cruzado, parecer independente e gates aplicáveis; sem autorização de merge por inferência.

## Checkpoint 16/12/2026 — certificação independente final e correções do piloto
- Parecer final independente (16/12): construção interna certificada com ressalvas, 0 crítico, 0 alto; piloto comercial aprovado após duas correções internas. Homologação externa real segue como trabalho à parte, sem travar o piloto.
- NOVO-APP-01: lockfile com semver 6.3.2/7.8.6 (`npm audit fix --package-lock-only`), HEAD `3bca85f474b92f49195400346b0cd7dd5064cc29`; CI 545/545, audit 0, Mobile+Web e Gitleaks verdes. Revisão independente do commit: aprovada.
- Backend #349 certifica este App no S0 como candidato e mantém o App N-1 `709f9c01` para compatibilidade.
- Merge desta PR: exige a aprovação visual explícita do proprietário (O23) para os workspaces reais (ARQ-01), pois é diff visual novo. Integrar junto com Backend #349 e Command #246 (consumo D-03 coordenado). Sem deploy nem go-live.
- Estado dinâmico (runs, merges): issue #243 do backend.

## Checkpoint 24/12/2026 — Go-Live Bloco 2 (App; Draft, sem merge/deploy)
- Base `main` 7e55a51 (PR #180 já mesclada: paginação por cursor D-03 em `src/services/api.ts`). Política comercial travada pelo proprietário: teste de 30 dias, sem cartão, até 15 alunos ativos, 10 treinos IA e 20 assistências; planos Start, Growth, Scale e Enterprise. Alinhada aos Termos de Uso 2026-11-28 e ao Backend Bloco 1 (#351).
- Paginação: novo teste com servidor que reproduz o 409 PAGINATION_REQUIRED (201, 250 e 1000 registros em `/students`, `/financial/charges`, `/financial/subscriptions`, filtros preservados). Nenhuma alteração no cliente era necessária.
- Cadastro do teste: caixa obrigatória de aceite dos Termos e da Política de Privacidade (LGPD) com links oficiais. O backend recusa campos fora do contrato (`forbidNonWhitelisted`), então o aceite bloqueia o envio no app e não é gravado no servidor; registro do aceite no backend fica como pendência própria.
- Assinatura: quadro "Teste grátis" lê `/commercial/trial/status` e `/product-entitlements/tenant/current` (término, dias restantes, limites efetivos); ofertas ordenadas Start → Growth → Scale → Enterprise; textos sem jargão interno; orientação de troca de plano pela Cakto.
- Acabamento: favicon com o emblema oficial; título da aba "Iron Fit Core". Zero "14 dias" no repositório.
- Dependências: novo aviso alto do parse5 (GHSA-wp8c-jm64-5g84, cadeia só de teste jest-expo → jsdom) fazia o gate de audit falhar também na `main`. Override `parse5` 8.1.1; npm audit 0; 111 suítes/566 testes, typecheck, lint sem erros, export Android e Web locais OK. Expo Doctor local 19/21: as 2 falhas são de rede do ambiente (exp.host e React Native Directory); confirmar na CI.
