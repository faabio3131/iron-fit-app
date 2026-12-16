# R5 — correções residuais do App (14/12/2026)

Base auditada: 80fcb6ca38ac06f3049bc1b5ac22f93ee7d7ce98, PR #180. Esta revisão não constitui certificação independente nem GO-LIVE.

| Achado | Alteração | Evidência requerida |
|---|---|---|
| R4-COMMUNICATION-RETRY | Revalidação do mesmo aluno, erro explícito e retentativa; fencing de leitura, verificação de ID e bloqueio de envio até consentimento confirmado. | Teste comportamental do CommunicationCenter, CI. |
| N-05 / APP-001-F4 | Gitleaks varre todo o intervalo do push (main e production), inclusive merge e referência anterior indisponível; checkout e checksum do binário fixados. | Teste do intervalo Git e Gitleaks CI. |
| H-L116 / waiver | Exceções expiradas removidas. Achados high/critical, inclusive severidade interna mais forte, bloqueiam sem exceção. | Testes do relatório e CI. |
| N-06 | Títulos históricos da preparação mobile delimitados; não afirmar publicação, inferência ou certificação global. | Auditoria do diff. |

Permanecem abertas até revisão e evidência: sessão/refresh, código não montado, jornadas de acesso e agenda, matriz histórica integral e homologação externa. Não alterar identidade visual neste lote. CI anterior não certifica o novo HEAD. Nenhum deploy ou merge.

Fonte do SHA256 Gitleaks: manifesto oficial https://github.com/gitleaks/gitleaks/releases/download/v8.21.2/gitleaks_8.21.2_checksums.txt consultado em 14/12/2026.

- R4 H-L125 / APP-02: bounded refresh/logout transport and response-body deadline, no automatic refresh replay after network ambiguity, local identity remains fenced; regressions for 401/403/500, network loss, stalled body and remote logout timeout. Remote revocation cannot be inferred from a timeout.
