"""Prepara l'app Android partendo dalla pagina web.

  python3 prepara.py web       copia la pagina in www/ con tutti i componenti inclusi
  python3 prepara.py android   sistema permessi, icone e versione nel progetto Android
"""
import os, re, shutil, sys
from pathlib import Path

APP = Path(__file__).resolve().parent
ROOT = APP.parent

def sub(text, old, new):
    assert text.count(old) == 1, f'atteso una volta, trovato {text.count(old)}: {old}'
    return text.replace(old, new)

def web():
    www, mods = APP / 'www', APP / 'node_modules'
    shutil.rmtree(www, ignore_errors=True)
    vendor = www / 'vendor'
    vendor.mkdir(parents=True)
    for f in ('privacy.html', 'icon-192.png', 'apple-touch-icon.png'):
        shutil.copy(ROOT / f, www / f)
    shutil.copytree(ROOT / 'fonts', www / 'fonts')
    shutil.copytree(mods / 'leaflet/dist/images', vendor / 'images')
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    cdn = 'https://cdnjs.cloudflare.com/ajax/libs/'
    for url, src in {
        cdn + 'leaflet/1.9.4/leaflet.min.css': 'leaflet/dist/leaflet.css',
        cdn + 'leaflet/1.9.4/leaflet.min.js': 'leaflet/dist/leaflet.js',
        cdn + 'maplibre-gl/5.24.1/maplibre-gl.min.css': 'maplibre-gl/dist/maplibre-gl.css',
        cdn + 'maplibre-gl/5.24.1/maplibre-gl.min.js': 'maplibre-gl/dist/maplibre-gl.js',
        'https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js':
            '@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js',
    }.items():
        name = Path(src).name
        shutil.copy(mods / src, vendor / name)
        html = sub(html, url, 'vendor/' + name)
    html = sub(html, '<link rel="manifest" href="manifest.webmanifest">\n', '')
    left = re.findall(r'<(?:script|link)[^>]+(?:src|href)="https?://[^"]+"', html)
    assert not left, f'componenti ancora esterni: {left}'
    (www / 'index.html').write_text(html, encoding='utf-8')
    for pkg in ('leaflet', 'maplibre-gl', '@maplibre/maplibre-gl-leaflet'):
        for lic in (mods / pkg).glob('LICENSE*'):
            shutil.copy(lic, vendor / f"{pkg.replace('/', '-').strip('@')}-{lic.name}")

def android():
    main = APP / 'android/app/src/main'
    m = main / 'AndroidManifest.xml'
    t = m.read_text(encoding='utf-8')
    t = sub(t, 'android:allowBackup="true"', 'android:allowBackup="false"')   # i luoghi restano sul telefono
    net = '<uses-permission android:name="android.permission.INTERNET" />'
    t = sub(t, net, net + '''
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />
    <uses-feature android:name="android.hardware.sensor.compass" android:required="false" />''')
    m.write_text(t, encoding='utf-8')
    res = main / 'res'
    for old in res.glob('drawable*/splash.png'):
        old.unlink()
    shutil.copytree(APP / 'res', res, dirs_exist_ok=True)
    s = res / 'values/styles.xml'
    s.write_text(sub(s.read_text(encoding='utf-8'), '<item name="android:background">@drawable/splash</item>',
        '<item name="android:background">@drawable/splash</item>\n        <item name="windowSplashScreenBackground">@color/ic_launcher_background</item>'), encoding='utf-8')
    g = APP / 'android/app/build.gradle'
    t, n1 = re.subn(r'versionCode\s*=?\s*\d+', 'versionCode = ' + os.environ.get('VERSION_CODE', '1'), g.read_text(encoding='utf-8'))
    t, n2 = re.subn(r'versionName\s*=?\s*"[^"]*"', 'versionName = "0.1"', t)
    assert n1 == n2 == 1, 'versione non trovata in build.gradle'
    g.write_text(t, encoding='utf-8')

{'web': web, 'android': android}[sys.argv[1]]()
