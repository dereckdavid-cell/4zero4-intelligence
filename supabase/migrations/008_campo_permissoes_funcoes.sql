revoke execute on function public.campo_nivel() from public, anon;
revoke execute on function public.campo_pode(text[]) from public, anon;
revoke execute on function public.campo_checar_saldo() from public, anon, authenticated;
grant execute on function public.campo_nivel() to authenticated;
grant execute on function public.campo_pode(text[]) to authenticated;
