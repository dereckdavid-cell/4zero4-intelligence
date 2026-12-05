-- Novos perfis: Financeiro (cadastro + dados de pagamento) e Pré-produção (quase igual a Materiais, sem aprovação final)
alter type public.papel add value if not exists 'financeiro';
alter type public.papel add value if not exists 'pre_producao';
