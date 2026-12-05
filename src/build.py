"""Monta novo.html a partir de src/. Uso: python3 src/build.py"""
import pathlib
R=pathlib.Path(__file__).resolve().parent.parent
URL='https://okzdxocxhfzhjodyprfc.supabase.co'
KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9remR4b2N4aGZ6aGpvZHlwcmZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYxNDE3MzYsImV4cCI6MjEwMTcxNzczNn0.qGX25CsHRW3ptOruP19Tg0AGBkAwf0beJlJVzLKIN38'
css=(R/'src/_css2.css').read_text();body=(R/'src/_body2.html').read_text()
js=(R/'src/_app2.js').read_text().replace('/* ---------- usuários ---------- */',(R/'src/_hom2.js').read_text()+'\n/* ---------- usuários ---------- */',1).replace('__SUPA_URL__',URL).replace('__SUPA_KEY__',KEY)
html=f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fornecedores · Materiais SEA</title>
<link rel="icon" href="assets/logo-sea-mini.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>{css}
[hidden]{{display:none!important}}
</style>
<script>new MutationObserver(()=>{{for(const c of document.querySelectorAll('.stack td:not([data-l])')){{let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}}}).observe(document,{{childList:true,subtree:true}})</script>
</head>
<body>
{body}
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js"></script>
<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
<script>
{js}
</script>
</body>
</html>
'''
(R/'novo.html').write_text(html)

# versão atual (index.html)
css1=(R/'src/_css.css').read_text();body1=(R/'src/_body.html').read_text()
js1=(R/'src/_app.js').read_text().replace('__SUPA_URL__',URL).replace('__SUPA_KEY__',KEY)
html1=html.replace(css,css1+"\n.view{display:none}.view.on{display:block}").replace(body,body1).replace(js,js1).replace('<title>Fornecedores · Materiais SEA</title>','<title>Materiais · Fornecedores</title>')
(R/'index.html').write_text(html1)

# portal do fornecedor (cadastro.html)
cad=(R/'src/_cadastro.html').read_text().replace('__SUPA_URL__',URL).replace('__SUPA_KEY__',KEY)
(R/'cadastro.html').write_text(cad)
