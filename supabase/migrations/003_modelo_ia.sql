update public.config set valor = jsonb_set(valor, '{modelo}', '"gemini-3.5-flash-lite"') where chave = 'ia';
