revoke execute on function public.meu_papel() from public, anon;
revoke execute on function public.tem_papel(public.papel[]) from public, anon;
grant execute on function public.meu_papel() to authenticated;
grant execute on function public.tem_papel(public.papel[]) to authenticated;
revoke execute on function public.registrar_auditoria() from public, anon, authenticated;
