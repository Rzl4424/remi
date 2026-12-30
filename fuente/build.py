# Arma la página: python3 fuente/build.py
import base64,re,os,shutil,hashlib
os.chdir(os.path.dirname(os.path.abspath(__file__)))
p=open('parser.js').read().split("if (typeof module")[0]
f=base64.b64encode(open('figtree.woff2','rb').read()).decode()
h=open('app.html').read()
# versión real: código en archivos aparte para poder prohibir cualquier otro
js=re.findall(r'<script>(.*?)</script>',h,re.S); assert len(js)==2
r=re.sub(r'<script>.*?</script>\n?','',h,flags=re.S)
def c(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:60]); return s.replace(a,b)
r=c(r,'/*FUENTE*/',f)
r=c(r,'<title>Remi (copia de prueba)</title>','<title>Remi</title>\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'unsafe-inline\'; font-src data:; img-src \'self\' data:; connect-src https://yysjedrdyvnxweduivjx.supabase.co; manifest-src \'self\'; worker-src \'self\'; base-uri \'none\'; form-action \'none\'">\n<meta name="robots" content="noindex,nofollow">\n<meta name="referrer" content="no-referrer">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icono-192.png">\n<link rel="apple-touch-icon" href="icono-180.png">\n<meta name="apple-mobile-web-app-title" content="Remi">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black">')
r=re.sub(r'<div class="prueba">.*?</select></div>','',r,flags=re.S)
r=c(r,'<div class="wrap">','<div id="puerta" hidden></div>\n<div class="wrap" hidden>')
r=c(r,'</style>','''#puerta{max-width:440px;margin:0 auto;padding:40px 16px}
#puerta h1{margin-bottom:8px;padding:0 8px}
#puerta button,#puerta .bt{width:100%;margin-top:8px;min-height:56px;border-radius:28px}
#puerta .bt{display:flex;align-items:center;justify-content:center;background:var(--pan);color:var(--ink);font-weight:600;text-decoration:none}
#puerta ol{padding-left:28px;margin:16px 0;display:flex;flex-direction:column;gap:16px}
#puerta output{display:block;padding:8px;font-weight:700;letter-spacing:.04em;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all}
.qr{width:fit-content;background:#fff;border-radius:24px;padding:16px;margin:16px 0}.qr img{display:block}
.seis{font-size:32px;line-height:40px;font-weight:700;letter-spacing:.1em;min-height:64px}
</style>''')
r=c(r,'</body>','<script src="supabase.js"></script>\n<script src="app.js"></script>\n<script src="nube.js"></script>\n</body>')
a=c(js[0].replace('/*PARSER*/',p)+js[1],'const PRUEBA = true;','const PRUEBA = false;')
open('../index.html','w').write(r); open('../app.js','w').write(a)
shutil.copy('nube.js','../nube.js'); shutil.copy('supabase.js','../supabase.js'); shutil.copy('manifest.webmanifest','../manifest.webmanifest')
v=hashlib.sha256((r+a+open('nube.js').read()).encode()).hexdigest()[:10]
open('../sw.js','w').write(open('sw.js').read().replace('VERSION',v))
