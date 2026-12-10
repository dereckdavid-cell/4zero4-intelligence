# Sistema de Fornecedores — Departamento de Materiais

Sistema do Departamento de Materiais da SEA (Grupo 4ZERO4) para consultar, homologar e escolher fornecedores, com IA que sugere fornecedores a partir do briefing e aprende com o histórico da equipe.

## Como funciona

| Parte | Onde fica |
| --- | --- |
| Site | `index.html` (uma página, publicada pelo GitHub Pages) |
| Banco, login e permissões | Supabase, projeto `4zero4-supplier-intelligence` |
| IA | Google Gemini, chamado pelas funções do Supabase (`GEMINI_API_KEY`) |
| Cadastro do fornecedor | `cadastro.html` (portal com link por convite ou aberto); a planilha antiga do Forms ainda pode ser importada no Painel |

## Perfis

| Ação | Leitura | Produtor | Financeiro | Pré-produção | Materiais | Admin |
| --- | --- | --- | --- | --- | --- | --- |
| Consultar fornecedores | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ver documentos | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Usar a IA e avaliar jobs | | ✓ | | ✓ | ✓ | ✓ |
| Ver e conferir dados bancários | | | ✓ | | | ✓ |
| Cotações, projetos e ensino da IA | | | | ✓ | ✓ | ✓ |
| Convidar fornecedor e conduzir a homologação | | | | ✓ | ✓ | ✓ |
| Aprovação final (homologar ou reprovar) | | | | | ✓ | ✓ |
| Gerenciar usuários | | | | | | ✓ |

Pré-produção conta como Materiais nas regras do banco (`tem_papel`), menos a aprovação final, travada pelo gatilho `proteger_aprovacao`. A etapa bancária da homologação só muda pela função `conferir_banco` (Financeiro ou Admin).

## Cadastro e homologação

1. A equipe gera um convite em **Cadastro e homologação** (link `cadastro.html?c=…`, válido 15 dias) ou divulga o link aberto `cadastro.html`.
2. O fornecedor preenche (CNPJ consultado na Receita pela BrasilAPI, perguntas por área: produção, logística, casting), anexa o cartão CNPJ e informa os dados bancários (foto ou PDF). A função `cadastro-fornecedor` grava tudo com a chave de serviço.
3. O cadastro entra como "Em validação" com o checklist: dados (automático), cartão CNPJ (automático), dados bancários (Financeiro), análise técnica e visita (Materiais/Pré-produção), aprovação final (Materiais/Admin).
4. Arquivos: cartão CNPJ em `arquivos/fornecedores/<id>/`; comprovante bancário no bucket privado `financeiro`.

As regras valem no próprio banco (Row Level Security), não só nas telas.

## Como a IA aprende

1. Tudo o que entra em "Ensinar a IA" (briefings, e-mails, orçamentos, aprendizados) vira memória pesquisável por significado.
2. Depois de cada sugestão, a equipe diz se ajudou e quem foi contratado; em briefings parecidos isso pesa na próxima sugestão.
3. Avaliações pós-job (prazo, retrabalho) pesam mais que o que o fornecedor declarou no Forms.

## Estrutura

- `index.html` — página publicada (gerada a partir de `src/`).
- `src/` — partes da página: `_css.css`, `_body.html`, `_app.js` (com `__SUPA_URL__` e `__SUPA_KEY__` no lugar do endereço e da chave pública).
- `supabase/migrations/` — banco, permissões e funções SQL.
- `supabase/functions/` — `admin-usuarios`, `ia-sugerir`, `ia-ensinar`, `cadastro-fornecedor` (pública, sem login).
- `cadastro.html` — portal do fornecedor (gerado de `src/_cadastro.html`). A tela interna fica em `src/_hom2.js`.

## Módulo Campo (ações de campo)

Acompanhamento de ações em PDV, no mesmo Supabase e com os mesmos usuários.

| Parte | Onde fica |
| --- | --- |
| Backoffice (login do sistema) | `campo/index.html` |
| Cadastro do promotor (`?c=` convite) e app do promotor (`?t=` link pessoal) | `campo/promotor.html` |
| Portal do cliente, somente leitura (`?p=` link do job) | `campo/portal.html` |
| Banco | `supabase/migrations/007` a `013` (tabelas `campo_*`) |
| Leitura de planilha .xlsx no navegador (importação do cronograma do cliente) | `campo/planilha.js` |
| Funções públicas | `campo-cadastro-promotor`, `campo-promotor`, `campo-portal` |

Acesso ao módulo por nível em `campo_acessos`: **gestor** (admin entra automático), **operador** (diárias, convites, aprovação de promotores, lançamentos), **financeiro** (notas fiscais e pagamentos; perfil "financeiro" do sistema entra automático) e **leitura**. Sem nível, o usuário não entra no Campo.

Cadastro do promotor: nome completo, CPF, data de nascimento (18+), WhatsApp, e-mail e documento com foto (RG ou CNH: frente obrigatória, verso opcional); CNPJ/MEI opcional. O documento fica no bucket privado `campo` (pasta promotores/) e é conferido na ficha do promotor (OK ou Recusar).

Financeiro: ao fim da ação, `campo_gerar_nf` cria uma solicitação de nota por promotor (diárias realizadas × valor da diária) com período de emissão. O promotor envia a nota (PDF) pelo próprio link; o financeiro aprova, recusa com motivo ou marca como paga. Previsão de pagamento pela data de emissão: 1–7 → dia 21, 8–14 → dia 28, 15–20 → dia 14 do mês seguinte.

Acompanhamento (`campo_v_processo`): etapa de cada promotor em cada ação — Convite enviado → Cadastro em análise → Sem diária → Em ação → Aguardando solicitação de NF → NF solicitada → NF em conferência → Concluído. A participação só conclui com a nota recebida e aprovada; a ação só aparece como concluída quando todos os promotores concluíram.

Tela inicial **Clientes e ações**: um cartão por ação; ao abrir, o backoffice e o portal do cliente usam a identidade visual da marca (cor principal, destaque, fundo e logo em `campo_jobs.premissas.tema`, logo no bucket `campo`, pasta marcas/). Sem tema, vale o padrão SEA Campo.

Modelos de operação (`campo_jobs.modelo`), escolhidos em cada ação:
- **Vendas em bar / PDV** (`vendas_pdv`, ex.: Amstel): diárias por ponto, vendas por SKU e brinde pela mecânica.
- **Visitas em empresas** (`visitas`, ex.: TotalPass): pacotes de diárias contratadas (`campo_pacotes`, saldo em `campo_v_pacotes`), visitas (`campo_visitas`) com equipe (cada pessoa é uma diária, então entra no app, no check-in e na nota fiscal), registro da visita pelo promotor (atendidos, cadastros no app, brindes por item, fotos, vídeo e relatório), estoque de brindes e materiais (`campo_itens`, `campo_itens_mov`), logística e km com taxa (`campo_logistica`) e orçamentos (`campo_orcamentos`). As premissas do cliente (tipos de visita, ações, funções, taxas) ficam em `campo_jobs.premissas`.
- Importação: em Ações (jobs), a planilha do cliente é lida no navegador (`planilha.js`) e enviada para `campo_importar_planilha`, que atualiza sem duplicar (chave por empresa, data e horário). Dados pessoais da equipe (CPF, RG, endereço) não são importados, e planilhas com dados de clientes não entram no repositório.

Regras no banco: total de vendas calculado pelos SKUs; brindes entregues limitados ao saldo (saldo inicial + reposições); uma diária por PDV e data; alertas automáticos na visão `campo_v_diarias` (duplicidade, brindes acima da mecânica, reposição a confirmar, sem promotor, sem lançamento, data a confirmar). Fotos e documentos no bucket privado `campo`.

## Regras de desenvolvimento

- Nunca colocar no código a chave de serviço do Supabase nem a chave do Gemini. A chave pública (anon) pode ficar no site: o acesso aos dados é controlado pelo banco.
- Mudanças no banco sempre por nova migração numerada.
- Não apagar tabelas nem dados sem aprovação.
- As tabelas antigas `suppliers*` (vazias) ficaram no projeto e não são usadas.
