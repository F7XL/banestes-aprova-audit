# Roteiro de auditoria externa — Banestes Aprova

## Escopo
Cópia pública sanitizada do aplicativo React + Vite + Supabase para análise estática e execução local isolada. Base: commit `f3ff8390c769e3e26af40da0bb1f92867918bc38` do repositório privado original.

## Segurança
- Não existem credenciais reais, tokens, exportações de usuários ou dados de produção neste espelho.
- `.env.example` contém apenas valores ilustrativos. Nunca preencher com credenciais de produção.
- Não conectar este espelho ao Supabase de produção.
- Não executar SQL, migrações, seed ou scripts de alteração do banco. Scripts SQL do repositório original foram excluídos deliberadamente.
- Não alterar políticas RLS, tabelas, buckets, autenticação ou serviços externos.
- Não fazer merge ou deploy de produção.

## Validação local
```bash
npm ci
npm test
npm run build
```
A aplicação pode exigir um projeto Supabase descartável para testar autenticação e conteúdo remoto. A análise estática e os testes unitários não exigem dados reais.

## Áreas prioritárias
1. Simulado FCC: composição de 70 questões, pesos, cronômetro, retomada e persistência.
2. Revisão adaptativa: janela de 90 dias, precisão das métricas, priorização e limites.
3. Painel de desempenho: janela de 42 dias, agregações, histórico de simulados e sessões.
4. Pomodoro: relógio, persistência local, sincronização, duplicidade e recuperação após falha.
5. Segurança: autenticação, autorização, RLS, exposição de dados, armazenamento local e configuração.
6. Robustez: concorrência, falhas de rede, dados incompletos, fusos horários e acessibilidade.

## Formato obrigatório de cada achado
- ID e título:
- Severidade: crítico / alto / médio / baixo / informativo
- Confiança: alta / média / baixa
- Arquivo e linha:
- Pré-condições:
- Passos para reproduzir:
- Resultado observado:
- Resultado esperado:
- Impacto:
- Evidência:
- Correção proposta:
- Teste de regressão:

Não classifique como vulnerabilidade algo que não tenha evidência reproduzível. Diferencie risco teórico de falha confirmada. Não proponha mudanças destrutivas no banco nem alterações fora deste espelho.

## Prompt sugerido para outra IA
"Analise o código deste repositório como engenheiro sênior. Não altere arquivos, não acesse serviços externos e não use credenciais reais. Execute os testes e a build quando possível. Procure bugs reproduzíveis, falhas de segurança e autorização, problemas de integridade/concor­rência, inconsistências de métricas e problemas de acessibilidade. Entregue os achados no formato deste documento, com arquivo/linha e evidência. Não invente resultados de testes nem afirme que testou fluxos que dependem de Supabase sem ambiente isolado."
