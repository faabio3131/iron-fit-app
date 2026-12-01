# Iron Fit — App do aluno

Aplicativo móvel (Expo/React Native) do SaaS de academias Iron Fit: login multi-unidade, MFA, perfil do aluno e treinos.

## Segurança

- Tokens de sessão armazenados em `expo-secure-store` (Keychain/Keystore) no mobile.
- No build web, o access token permanece somente em memória; apenas o refresh token usa `sessionStorage` (risco residual documentado; migração para cookie httpOnly prevista para frontend web dedicado).
- O cliente HTTP renova a sessão automaticamente apenas para chamadas idempotentes (GET/HEAD); mutações exigem nova tentativa explícita do usuário.
- Permissões Android de armazenamento são explicitamente bloqueadas; câmera usada somente para QR de check-in.
- Auditoria de dependências: `npm audit --audit-level=high` como gate no CI, `expo-doctor` e testes no `release:check`.

Relato de vulnerabilidades: veja [SECURITY.md](SECURITY.md).
