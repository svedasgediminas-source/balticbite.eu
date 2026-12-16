"""Google Merchant: per mažos prekių nuotraukos -> 600x600 kopijos su baltu fonu (img/g/).

Google Merchant Center atmeta prekes, kurių nuotrauka mažesnė nei 100x100 (Lucky Tackle kai kur duoda 265x57 miniatiūras),
o nuo 2027-01-31 reikalauja bent 500x500. Skriptas pereina google-merchant.xml <g:image_link>, išmatuoja kiekvieną nuotrauką
ir, jei trumpesnė kraštinė < 500, padaro img/g/<hash>.jpg (600x600, prekė per vidurį, baltas fonas) ir srauto nuorodą pakeičia į ją.
Svetainė ir kiti srautai nekeičiami.

Paleisti iš svetainės šaknies PO KIEKVIENO google-merchant.xml perkūrimo:
  py -3.14 -I -X utf8 scripts/merchant_nuotraukos.py
Matmenys talpinami scripts/merchant_nuotraukos.json, todėl kitas paleidimas tikrina tik naujas nuorodas.
"""
import concurrent.futures as cf
import hashlib
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FEED = os.path.join(ROOT, 'google-merchant.xml')
CACHE = os.path.join(ROOT, 'scripts', 'merchant_nuotraukos.json')
OUT_DIR = os.path.join(ROOT, 'img', 'g')
SITE = 'https://balticbite.eu/'
MIN = 500
SIDE = 600
UA = 'Mozilla/5.0 (compatible; BalticBite-feed/1.0)'


def out_name(url):
    return hashlib.sha1(url.encode('utf-8')).hexdigest()[:16] + '.jpg'


def fetch(url):
    if url.startswith(SITE):
        p = os.path.join(ROOT, urllib.parse.unquote(url[len(SITE):]).replace('/', os.sep))
        with open(p, 'rb') as f:
            return f.read()
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def make_square(data):
    im = Image.open(io.BytesIO(data))
    im.load()
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
        bg.alpha_composite(im)
        im = bg
    im = im.convert('RGB')
    w, h = im.size
    k = (SIDE - 40) / max(w, h)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGB', (SIDE, SIDE), (255, 255, 255))
    canvas.paste(im, ((SIDE - nw) // 2, (SIDE - nh) // 2))
    buf = io.BytesIO()
    canvas.save(buf, 'JPEG', quality=84, optimize=True, progressive=True)
    return buf.getvalue()


def handle(url):
    """-> (url, info) ; info = {w, h, out?} arba {err}"""
    try:
        data = fetch(url)
        with Image.open(io.BytesIO(data)) as im:
            w, h = im.size
        info = {'w': w, 'h': h}
        if min(w, h) < MIN:
            name = out_name(url)
            path = os.path.join(OUT_DIR, name)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(make_square(data))
            info['out'] = name
        return url, info
    except Exception as e:  # neprieinama ar sugadinta nuotrauka: paliekame originalią nuorodą
        return url, {'err': str(e)[:120]}


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
    xml = open(FEED, encoding='utf-8').read()
    link_re = re.compile(r'<g:image_link>([^<]*)</g:image_link>')
    urls = sorted({u.replace('&amp;', '&') for u in link_re.findall(xml) if not u.startswith(SITE + 'img/g/')})
    todo = [u for u in urls if u not in cache or 'err' in cache[u] or ('out' in cache[u] and not os.path.exists(os.path.join(OUT_DIR, cache[u]['out'])))]
    print(f'nuotraukų: {len(urls)}, tikrinti: {len(todo)}', flush=True)
    done = 0
    with cf.ThreadPoolExecutor(max_workers=2) as ex:
        for url, info in ex.map(handle, todo):
            cache[url] = info
            done += 1
            if done % 250 == 0:
                print(f'  {done}/{len(todo)}', flush=True)
                json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, sort_keys=True, indent=0)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, sort_keys=True, indent=0)

    # srauto nuorodos: originalas -> img/g kopija (jau pakeistos lieka)
    def repl(m):
        u = m.group(1).replace('&amp;', '&')
        info = cache.get(u) or {}
        if 'out' in info:
            return f'<g:image_link>{SITE}img/g/{info["out"]}</g:image_link>'
        return m.group(0)
    new = link_re.sub(repl, xml)
    if new != xml:
        open(FEED, 'w', encoding='utf-8', newline='').write(new)

    small = sum(1 for u in urls if 'out' in cache.get(u, {}))
    errs = [u for u in urls if 'err' in cache.get(u, {})]
    items_small = sum(1 for u in link_re.findall(new) if u.startswith(SITE + 'img/g/'))
    print(f'mažų nuotraukų: {small} (prekių srauto eilučių su kopija: {items_small}); klaidų: {len(errs)}')
    for u in errs[:10]:
        print('  klaida:', u, cache[u]['err'])
    return 0


if __name__ == '__main__':
    sys.exit(main())
