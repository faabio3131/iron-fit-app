# IRON — triagem de dependências, 14/12/2026

Ensaio CI isolado: https://github.com/faabio3131/iron-fit-app/actions/runs/49209246449
HEAD de base: 41c95c94b92bdd20f711c510385e5f1e235122e4. npm gerou lockfile sem --force; SHA-256 82157d22a41d01ab4a919efc2943194b95ddcbf158796949be8dc83bf1468de4.
Resultado: 108 suites / 545 testes aprovados, typecheck e lint sem erros (35 warnings). Nenhuma dependência direta ou script alterado. node-forge 1.4.4, minimatch@11 11.0.13, terser 5.51.4 e atualização compatível do conjunto @typescript-eslint.
Audit anterior: 45 (36 moderadas, 9 baixas), 0 altas/críticas.
Audit do candidato: 30 moderadas, 0 baixas/altas/críticas.

Remanescentes (causas raiz):
- css-what: GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff. Cadeia react-native-svg/css-select, npm propõe downgrade react-native-svg 10.0.0 (breaking).
- glob: GHSA-c6wh-w8c3-cv3g. Cadeia Jest 29 e ferramentas de build, npm propõe Jest 25 (breaking).
- minimatch: GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4. Cadeia Expo/tooling, npm propõe Expo 52.0.49 (breaking).

Não usar npm audit fix --force, não introduzir override de major incompatível sem prova completa. Não omitir o audit nem transformar moderadas em falsas aprovações. Os achados remanescentes exigem versão upstream compatível ou substituição validada das cadeias e certificação completa do SDK. Escopo de teste interno, não aprovação de produção.

## Segunda rodada — compatibilidade transitiva validada
Ensaio isolado combinado: https://github.com/faabio3131/iron-fit-app/actions/runs/49209747763 (job 151386425909, SUCCESS).
- css-select 7.0.0 + css-what 8.1.0, somente no domínio da dependência transitiva de react-native-svg; API CSS testada.
- minimatch 11.0.13 para @expo/fingerprint, geração real do fingerprint Android testada.
- Nenhuma dependência direta ou script trocado. Override de major transitivo é decisão técnica explícita, condicionada ao teste de contrato e ao gate completo.
- Typecheck, lint sem erros, 108/108 suites, 545/545 testes, Expo Web export e Expo Doctor 21/21 PASS.
- npm audit: **24 moderadas, zero low/high/critical**, única causa raiz glob <=14.0.5 na cadeia legada Jest/test-exclude. Os resultados substituem os números anteriores de triagem.
- SHA-256 do lockfile npm: aaf7b786d35636214bb396f4b51f45d6ca2719ccc00bb43920476635368d534a. Reconstituição verificada byte a byte pelo hash.
- A sugestão de downgrade para Jest 25 é incompatível; não aplicar. A resolução de glob exige versão validada da cadeia de testes, sem amputar cobertura.


## Consolidacao R6 — variantes de glob e cobertura (14/12/2026)

- Baseline: 45 achados npm audit (36 moderados, 9 baixos). Candidato selecionado: 3 moderados, 0 baixos, 0 altos, 0 criticos. Reducao de 93,3%. Nao equivale a zero vulnerabilidades.
- Ensaio selecionado: run 49210230725, job 151387985903 (`glob-and-exclude`): 108 suites, 545 testes, descoberta e instrumentacao real da cobertura preservadas, exportacao Expo e Expo Doctor 21/21. Lockfile gerado por npm, SHA-256 `582c3759032546c0ee5ebea9bf3ec8a357f5cb928cb3e4885742fedc1acd14a5` conferido antes do commit.
- `glob-only` falhou em compatibilidade e nao foi incorporado. Ultimo ensaio (49210508665, 151388871314) passou os testes, mas aumentou o audit para 13 moderados; descartado. Sem `npm audit fix --force`, sem downgrade de Jest nem troca de SDK.
- Restam tres achados moderados no grafo transitivo glob/minimatch, inclusive `test-exclude`. Manter registrados para correcao compativel; nao classificar como encerrados. Os workflows do HEAD integrado e o S0 cruzado ainda precisam certificar a nova arvore.

## Fechamento das três ocorrências residuais — 14/12/2026

Ensaio isolado selecionado: [run 49303283431 / job global-scoped 151700994247](https://github.com/faabio3131/iron-fit-app/actions/runs/49303283431/job/151700994247), SUCCESS.
- Causa raiz: coexistência de overrides por faixa e dependências aninhadas de test-exclude 8; glob 13.0.7 e minimatch 10.2.6 permaneciam na árvore.
- Solução: override único glob 14.0.6; minimatch@10 e minimatch@11 → 11.0.13; preservar minimatch 3.1.5 dos consumidores ESLint e test-exclude 8.0.0.
- Lockfile npm SHA-256 `53c43cb2c8cd12c3a71ba2a468dc903b2fdabc6eaea8cb1a20b004f25e8ae768`, reconstituído e conferido byte a byte. Uma entrada atualizada e seis entradas redundantes removidas; nenhuma dependência direta, script ou versão Expo/React Native/Jest alterada.
- npm ci sem omissão de scripts ou dependências; npm audit JSON: 0 info/low/moderate/high/critical, total 0, e audit --audit-level=low: found 0 vulnerabilities.
- Contratos glob/minimatch e fingerprint Android, typecheck, lint, descoberta 108 suites, 545/545 testes, cobertura instrumentada, exportação Web e Expo Doctor 21/21 aprovados.
- Variante de lockfile recriado (clean-range) descartada: falhou em verificação de API no módulo resolvido a partir da raiz. Não houve downgrade, --force, supressão de alertas ou amputação de cobertura.
- Gate CI de audit elevado de high para low, mantendo falha em qualquer severidade baixa ou superior. Audit zero é evidência pontual do grafo e do registro consultado, não garantia permanente.
- Próximos gates: CI dos HEADs efetivos, S0 cruzado com pin imutável e recertificação independente. Sem merge ou deploy.
