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
