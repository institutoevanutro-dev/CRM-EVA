---
impacto: nada_mudou
secao: corrigido
titulo: As dependências transitivas hono e @hono/node-server sobem para versões sem avisos de segurança
---

O `hono` e o `@hono/node-server` não são dependências diretas do CRM: entram por transitiva, pelo SDK do MCP, e nenhum arquivo do repositório os importa. As versões que o lock resolvia (hono 4.13.13 e @hono/node-server 2.1.5) tinham avisos de segurança corrigidos em 4.13.16 e 2.1.6. O piso do `overrides` do `package.json` sobe para `^4.13.16` no hono e ganha `^2.1.6` no node-server, e o lock passa a resolver hono 4.13.23 e @hono/node-server 2.1.11. Nada muda para quem opera: sem código, sem migração, sem passo extra na atualização. Portado do projeto original (DeskcommCRM PR #5480, de @webtecnica).
