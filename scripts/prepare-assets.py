#!/usr/bin/env python3
"""Regenerate binary assets (icons, splash screens, fonts, hero images).

The repository is pushed as a UTF-8 snapshot, so binary assets are not stored
in git; CI runs this script before building. Locally the generated files
already exist and this script simply refreshes them.
"""
import pathlib, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent

def draw_icon(size):
    from PIL import Image, ImageDraw
    scale = size / 64
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(14 * scale), fill=(10, 10, 11, 255))
    def poly(points, fill):
        d.polygon([(x * scale, y * scale) for x, y in points], fill=fill)
    poly([(46,14),(22,14),(12,32),(22,50),(46,50),(38,40),(26,40),(20,32),(26,24),(38,24)], (255,77,0,255))
    poly([(46,14),(52,32),(46,50),(38,40),(42,32),(38,24)], (255,138,61,255))
    return img

def save(img, rel):
    p = ROOT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    img.save(p)

def download(url, rel):
    p = ROOT / rel
    if p.exists() and p.stat().st_size > 1000:
        return True
    p.parent.mkdir(parents=True, exist_ok=True)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(req, timeout=30).read()
        if len(data) < 1000:
            return False
        p.write_bytes(data)
        return True
    except Exception as e:
        print(f'warn: could not download {url}: {e}')
        return False

def main():
    icon = draw_icon(1024)
    save(icon, 'resources/icon.png')
    save(icon, 'build/icon.png')
    save(icon.resize((512, 512)), 'resources/icon-512.png')
    save(icon.convert('RGB'), 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
    for dens, sz in {'mdpi':48,'hdpi':72,'xhdpi':96,'xxhdpi':144,'xxxhdpi':192}.items():
        for name in ['ic_launcher.png','ic_launcher_round.png','ic_launcher_foreground.png']:
            save(icon.resize((sz, sz)), f'android/app/src/main/res/mipmap-{dens}/{name}')
    # Splash screens: dark background with centered logo
    from PIL import Image
    def splash(w, h):
        img = Image.new('RGB', (w, h), (10, 10, 11))
        logo = icon.resize((min(w, h) // 3, min(w, h) // 3))
        img.paste(logo, ((w - logo.width) // 2, (h - logo.height) // 2), logo)
        return img
    for dens, (w, h) in {'mdpi':(320,480),'hdpi':(480,800),'xhdpi':(720,1280),'xxhdpi':(960,1600),'xxxhdpi':(1280,1920)}.items():
        save(splash(w, h), f'android/app/src/main/res/drawable-port-{dens}/splash.png')
        save(splash(h, w), f'android/app/src/main/res/drawable-land-{dens}/splash.png')
    save(splash(320, 480), 'android/app/src/main/res/drawable/splash.png')
    for name in ['splash-2732x2732.png','splash-2732x2732-1.png','splash-2732x2732-2.png']:
        save(splash(2732, 2732), f'ios/App/App/Assets.xcassets/Splash.imageset/{name}')
    # Fonts (OFL): Vazirmatn + Outfit variable woff2 from Google Fonts CDN
    download('https://fonts.gstatic.com/s/vazirmatn/v16/Dxxo8j6PP2D_kU2muijlGMWWMmk.woff2', 'src/assets/fonts/vazirmatn-arabic.woff2')
    download('https://fonts.gstatic.com/s/vazirmatn/v16/Dxxo8j6PP2D_kU2muijlHcWW.woff2', 'src/assets/fonts/vazirmatn-latin.woff2')
    download('https://fonts.gstatic.com/s/outfit/v15/QGYvz_MVcBeNP4NJtEtq.woff2', 'src/assets/fonts/outfit-latin.woff2')
    # Hero images from the live site; fall back to a dark gradient placeholder
    for name in ['hero-gaming-arena.jpg','football-stadium-night.jpg','tech-news-hardware.jpg','esports-voice-studio.jpg','sports-tactics-pitch.jpg']:
        if not download(f'https://carbon.nikancraft33.workers.dev/images/{name}', f'public/images/{name}'):
            img = Image.new('RGB', (1600, 900), (16, 16, 20))
            save(img, f'public/images/{name}')
    print('assets ready')

if __name__ == '__main__':
    main()
