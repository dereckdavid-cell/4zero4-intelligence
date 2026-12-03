# Sistema de Fornecedores — Departamento de Materiais

Sistema do Departamento de Materiais da SEA (Grupo 4ZERO4) para consultar, homologar e escolher fornecedores, com IA que sugere fornecedores a partir do briefing e aprende com o histórico da equipe.

## Como funciona

| Parte | Onde fica |
| --- | --- |
| Site | `index.html` (uma página, publicada pelo GitHub Pages) |
| Banco, login e permissões | Supabase, projeto `4zero4-supplier-intelligence` |
| IA | Google Gemini, chamado pelas funções do Supabase (`GEMINI_API_KEY`) |
| Cadastro do fornecedor | Microsoft Forms; a planilha de respostas é importada no Painel |

## Perfis

| Ação | Leitura | Produtor | Materiais | Admin |
| --- | --- | --- | --- | --- |
| Consultar fornecedores | ✓ | ✓ | ✓ | ✓ |
| Ver documentos e avaliações |  | ✓ | ✓ | ✓ |
| Usar a IA de briefing |  | ✓ | ✓ | ✓ |
| Avaliar job |  | ✓ | ✓ | ✓ |
| Ver cotações e valores |  |  | ✓ | ✓ |
| Cadastrar, homologar, ensinar a IA |  |  | ✓ | ✓ |
| Gerenciar usuários |  |  |  | ✓ |

As regras valem no próprio banco (Row Level Security), não só nas telas.

## Como a IA aprende

1. Tudo o que entra em "Ensinar a IA" (briefings, e-mails, orçamentos, aprendizados) vira memória pesquisável por significado.
2. Depois de cada sugestão, a equipe diz se ajudou e quem foi contratado; em briefings parecidos isso pesa na próxima sugestão.
3. Avaliações pós-job (prazo, retrabalho) pesam mais que o que o fornecedor declarou no Forms.

## Estrutura

- `index.html` — página publicada (gerada a partir de `src/`).
- `src/` — partes da página: `_css.css`, `_body.html`, `_app.js` (com `__SUPA_URL__` e `__SUPA_KEY__` no lugar do endereço e da chave pública).
- `supabase/migrations/` — banco, permissões e funções SQL.
- `supabase/functions/` — `admin-usuarios`, `ia-sugerir`, `ia-ensinar`.

## Regras de desenvolvimento

- Nunca colocar no código a chave de serviço do Supabase nem a chave do Gemini. A chave pública (anon) pode ficar no site: o acesso aos dados é controlado pelo banco.
- Mudanças no banco sempre por nova migração numerada.
- Não apagar tabelas nem dados sem aprovação.
- As tabelas antigas `suppliers*` (vazias) ficaram no projeto e não são usadas.
