# Banestes Aprova — cópia para auditoria externa

Este repositório é um espelho público e sanitizado do código da aplicação, destinado exclusivamente à análise estática por ferramentas de IA e revisores externos.

## Segurança e limites

- Não contém credenciais, tokens, dados de usuários ou exportações do banco.
- Configure Supabase local/de teste usando `.env.example`; nunca use credenciais de produção.
- Não conecte este espelho a dados reais.
- Não execute scripts SQL contra qualquer projeto Supabase. Scripts de alteração/população do banco foram deliberadamente omitidos.
- Não faça deploy de produção, merge ou alterações em serviços externos a partir desta cópia.

## Executar localmente

1. Instale Node.js 20+.
2. Execute `npm ci`.
3. Copie `.env.example` para `.env.local` e configure apenas um projeto Supabase descartável.
4. Execute `npm test`.
5. Execute `npm run build`.
6. Para abrir localmente: `npm run dev`.

Sem configuração Supabase válida, a aplicação pode não conseguir autenticar ou carregar conteúdo remoto; isso não impede a auditoria estática dos módulos e testes.

## Base analisada

Espelho do código no commit `f3ff8390c769e3e26af40da0bb1f92867918bc38`, associado ao trabalho de simulado FCC, revisão adaptativa e painel de desempenho.

Consulte `AUDITORIA-IA.md` para o roteiro e o formato obrigatório de achados.
