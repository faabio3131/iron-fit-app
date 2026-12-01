# Política de Segurança

## Versões suportadas

| Versão | Suporte |
| ------ | ------- |
| main (pré-release) | Correções de segurança aplicadas diretamente |

## Relatando vulnerabilidades

Use a aba **Security -> Report a vulnerability** do repositório (private vulnerability reporting do GitHub). Não abra issue pública com detalhes exploráveis.

Inclua: componente afetado, versão/commit, passos de reprodução e impacto estimado. Resposta esperada: confirmação em até 5 dias úteis e correção priorizada conforme severidade.

## Checklist de segurança (app)

- [ ] Tokens de sessão apenas em `expo-secure-store` no mobile
- [ ] No build web, access token somente em memória e refresh token em `sessionStorage` (risco residual documentado; migração para cookie httpOnly prevista)
- [ ] Cliente HTTP sem retry automático de mutações não idempotentes
- [ ] `EXPO_PUBLIC_API_URL` com HTTPS em builds de preview/produção
- [ ] `npm audit --audit-level=high` sem falhas no CI
- [ ] `expo-doctor` e testes verdes no `release:check`
- [ ] Keystores e certificados (jks/p8/p12/pem) nunca commitados
- [ ] Secret scanning do GitHub habilitado em Settings -> Code security (passo manual do owner)
