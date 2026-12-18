"""Statiniai prekių ir kategorijų puslapiai paieškos sistemoms + pilnas sitemap.xml.

Parduotuvė (index.html) prekes rodo JavaScript'u adresu /?p=<raktas>, o to adreso canonical = pagrindinis puslapis,
todėl Google prekių atskirai neindeksuoja. Šis scenarijus iš to paties katalogo (index.html CATALOG_START…END +
catalog-lt.js) sugeneruoja:
  p/<raktas>/index.html   – prekės puslapis: pavadinimas, kaina, likutis, aprašymas, variantai, Product + BreadcrumbList
                            JSON-LD, savas canonical; mygtukai veda į parduotuvę (/?p=<raktas>&v=<SKU>)
  k/<kategorija>/index.html – kategorijos puslapis su visų jos prekių nuorodomis
  sitemap.xml             – pagrindinis + kategorijos + prekės
Prekė, kurios nė vienas variantas neturi kainos („Kaina netrukus“), nededama. Kainų akcija (catalog-lt.js `akc`)
rodoma perbraukta buvusia kaina, kol galioja.
Balsavimo prekės (catalog-paladin.js, jei yra; visų variantų likučio žymė „vote“ – dar neparduodamos, pirkėjai balsuoja
„Noriu šios prekės“): puslapis su „Planuojama kaina“ ir nuoroda balsuoti parduotuvėje, BE Product JSON-LD (jokio Offer /
InStock – prekės nusipirkti negalima; Product be offers Google laikytų klaida), tik BreadcrumbList.
Pirkėjų atsiliepimai (tik paskelbti, iš admin.balticbite.eu viešo API): prekės puslapyje matomas vidurkis ir iki 10
naujausių atsiliepimų su žyme „Patvirtintas pirkimas“, o Product JSON-LD – aggregateRating + review (Google žvaigždutės).
Jei API nepasiekiamas – puslapiai sugeneruojami be atsiliepimų (įspėjama). Paleisti ir paskelbus naujus atsiliepimus.
Kitas API (vietinis bandymas): BB_API=http://localhost:3100 python -I -X utf8 scripts/seo_puslapiai.py

PALEISTI KASKART pakeitus katalogą (kainas, likučius, prekes), kitaip puslapiuose liks senos kainos:
  python -I -X utf8 scripts/seo_puslapiai.py
"""
import datetime
import html
import json
import os
import re
import shutil
import sys
import unicodedata
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://balticbite.eu'
TODAY = datetime.date.today().isoformat()
SELLER = 'MB „Baltgate“'
LEGAL = 'MB „Baltgate“, įm. kodas 308175773, PVM kodas LT100021207211 · Šilutės pl. 35G-36, LT-94105 Klaipėda · info@balticbite.eu · +370 674 35027'

TR = str.maketrans({'ą': 'a', 'č': 'c', 'ę': 'e', 'ė': 'e', 'į': 'i', 'š': 's', 'ų': 'u', 'ū': 'u', 'ž': 'z'})


def slug(t):
    t = unicodedata.normalize('NFKD', str(t).lower().translate(TR)).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def esc(t):
    return html.escape(str(t if t is not None else ''), quote=True)


def money(x):
    return ('%.2f' % x).replace('.', ',') + ' €'


def load():
    h = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    a, b = h.index('/*CATALOG_START*/') + len('/*CATALOG_START*/'), h.index('/*CATALOG_END*/')
    base = json.loads(h[a:b])
    c = open(os.path.join(ROOT, 'catalog-lt.js'), encoding='utf-8').read()
    ext = json.loads(c[c.index('=') + 1:].strip().rstrip(';'))
    pf = os.path.join(ROOT, 'catalog-paladin.js')
    if os.path.exists(pf):
        c = open(pf, encoding='utf-8').read()
        ext['p'] = ext['p'] + json.loads(c[c.index('=') + 1:].strip().rstrip(';')).get('p', [])
    # balsavimo prekės („Noriu šios prekės“, visi variantai 'vote') neparduodamos – SEO puslapių joms nekuriame
    ext['p'] = [p for p in ext['p'] if not (p.get('v') and all(str(v[5] if len(v) > 5 else '') == 'vote' for v in p['v']))]
    brands = {}
    mf = os.path.join(ROOT, 'google-merchant.xml')
    if os.path.exists(mf):
        for i, br in re.findall(r'<g:id>([^<]*)</g:id>.*?<g:brand>([^<]*)</g:brand>', open(mf, encoding='utf-8').read()):
            brands[i] = html.unescape(br)
    return base, ext, brands


def stock(v):
    s = str(v[5] or '')
    if s == 'vote':  # „vote“ variantas prekėje, kurios kiti variantai parduodami: tiesiog neturimas (balsuoti už ją negalima)
        return 'OutOfStock', 'Šiuo metu nėra', False
    if s == 'out':
        return 'OutOfStock', 'Šiuo metu nėra', False
    if s.startswith('soon:'):
        return 'BackOrder', 'Laukiama atvežant', False
    return 'InStock', 'Yra sandėlyje', True


def akc_of(akc, sku):
    """Galiojanti akcija SKU'ui: (buvusi LT kaina, procentai) arba (0, 0). `akc` – viena akcija (dict) arba jų sąrašas."""
    for a in (akc if isinstance(akc, list) else [akc] if akc else []):
        if TODAY < a.get('nuo', '') or TODAY > a.get('iki', '9999'):
            continue
        o = a.get('sku', {}).get(str(sku))
        if o:
            return float(o[0]), a.get('pct', 0)
    return 0, 0


def akc_old(akc, sku):
    return akc_of(akc, sku)[0]


CSS = ('*{box-sizing:border-box}body{margin:0;font:16px/1.55 "Segoe UI",system-ui,-apple-system,sans-serif;color:#162A26;background:#F5F6F4}'
       'a{color:#A93E0A}header,footer{background:#162A26;color:#EAE4D7}header a,footer a{color:#EAE4D7}'
       '.w{max-width:1100px;margin:0 auto;padding:14px 18px}header .w{display:flex;justify-content:space-between;align-items:center;gap:12px}'
       '.logo{display:flex;align-items:center;gap:10px;font:700 24px/1 "Barlow Condensed","Arial Narrow",sans-serif;letter-spacing:.08em;text-decoration:none}'
       'nav.bc{font-size:14px;margin:6px 0 14px}main .card{background:#fff;border:1px solid #E2E5E1;border-radius:4px;padding:18px}'
       '.pg{display:grid;grid-template-columns:minmax(0,420px) 1fr;gap:26px}@media(max-width:760px){.pg{grid-template-columns:1fr}}'
       '.pg img{width:100%;height:auto;background:#fff;border:1px solid #E2E5E1;border-radius:4px}'
       'h1{font:700 32px/1.1 "Barlow Condensed","Arial Narrow",sans-serif;margin:0 0 10px}'
       '.pr{font:700 30px/1 "Barlow Condensed","Arial Narrow",sans-serif;margin:14px 0 4px}.pr s{font-size:19px;color:#5F6964;font-weight:500;margin-right:8px}'
       '.tag{display:inline-block;background:#B3261E;color:#fff;font-size:12px;font-weight:700;padding:2px 7px;border-radius:2px;margin-left:6px;vertical-align:middle}'
       '.ok{color:#2E6B3A}.no{color:#8A3B12}.vat{font-size:13px;color:#46534F}'
       '.btn{display:inline-block;background:#F26A1B;color:#14211D;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:4px;margin:14px 0}'
       'table{width:100%;border-collapse:collapse;font-size:15px;margin-top:8px}td,th{border-bottom:1px solid #E2E5E1;padding:8px 6px;text-align:left;vertical-align:top}'
       '.rv h2{margin:0 0 6px}.rv .st{color:#F26A1B;letter-spacing:1px}.rv ul{list-style:none;padding:0;margin:8px 0 0}.rv li{padding:10px 0;border-top:1px solid #E2E5E1}.rv li p{margin:4px 0 0}.rv .vf{color:#2E7D4F;font-weight:600}.rv .note{font-size:13px;color:#5A6B66}'
       'td.n{white-space:nowrap;text-align:right}ul.pl{list-style:none;padding:0;margin:0;columns:2 320px;column-gap:28px}ul.pl li{break-inside:avoid;padding:5px 0;border-bottom:1px solid #E2E5E1}'
       'ul.pl span{float:right;color:#46534F;margin-left:8px}ul.cats{padding-left:18px;columns:2 260px}footer{font-size:13px;margin-top:30px}')


API = os.environ.get('BB_API') or 'https://admin.balticbite.eu'
RV_SHOW = 10


def api_json(path):
    req = urllib.request.Request(API + path, headers={'Accept': 'application/json', 'User-Agent': 'balticbite-seo/1'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode('utf-8'))


def load_reviews():
    """{raktas: {'avg', 'n', 'items': [{r, t, name, d}]}} – tik paskelbti atsiliepimai. Klaida – tuščias žodynas."""
    try:
        summ = api_json('/api/public/reviews/summary')
    except Exception as e:  # noqa: BLE001
        print(f'ĮSPĖJIMAS: atsiliepimų gauti nepavyko ({e}) – puslapiai be atsiliepimų', file=sys.stderr)
        return {}
    out = {}
    for k, v in (summ or {}).items():
        if not (isinstance(v, list) and len(v) == 2 and v[1]):
            continue
        try:
            d = api_json('/api/public/reviews?k=' + urllib.parse.quote(k))
        except Exception as e:  # noqa: BLE001
            print(f'ĮSPĖJIMAS: {k} atsiliepimai negauti ({e})', file=sys.stderr)
            continue
        if d.get('n'):
            out[k] = d
    return out


def rv_word(n):
    return 'atsiliepimas' if n % 10 == 1 and n % 100 != 11 else 'atsiliepimų' if n % 10 == 0 or 11 <= n % 100 <= 19 else 'atsiliepimai'


def stars(r):
    r = max(0, min(5, round(r)))
    return '★' * r + '☆' * (5 - r)


def rv_block(rv):
    """Matoma puslapio dalis (Google reikalauja, kad JSON-LD įvertinimai būtų matomi) + JSON-LD laukai."""
    avg, n = rv['avg'], rv['n']
    lis = ''.join(
        f'<li><span class="st" aria-label="{x["r"]} iš 5">{stars(x["r"])}</span> <b>{esc(x.get("name") or "Pirkėjas")}</b>'
        f' <small>{esc(x.get("d") or "")} · <span class="vf">✓ Patvirtintas pirkimas</span></small>'
        + (f'<p>{esc(x["t"])}</p>' if x.get('t') else '') + '</li>'
        for x in rv['items'][:RV_SHOW])
    html_ = (f'<section class="rv"><h2>Pirkėjų atsiliepimai</h2><p class="avg"><span class="st">{stars(avg)}</span> '
             f'<b>{("%.1f" % avg).replace(".", ",")}</b> iš 5 · {n} {rv_word(n)}</p><ul>{lis}</ul>'
             '<p class="note">Atsiliepimus palieka tik pirkėjai: nuorodą įvertinti jie gauna el. paštu po užsakymo. '
             'Skelbiame visus atsiliepimus – ir teigiamus, ir neigiamus. Už bet kokį įvertinimą pirkėjas gauna −5 % nuolaidos kodą kitam pirkiniui.</p></section>')
    ld = {'aggregateRating': {'@type': 'AggregateRating', 'ratingValue': avg, 'ratingCount': n, 'bestRating': 5, 'worstRating': 1},
          'review': [{'@type': 'Review', 'author': {'@type': 'Person', 'name': x.get('name') or 'Pirkėjas'},
                      'datePublished': x.get('d') or TODAY,
                      'reviewRating': {'@type': 'Rating', 'ratingValue': x['r'], 'bestRating': 5, 'worstRating': 1},
                      **({'reviewBody': x['t']} if x.get('t') else {})} for x in rv['items'][:RV_SHOW]]}
    return html_, ld


def page(title, desc, canon, body, ld, img=''):
    og = (f'<meta property="og:type" content="website"><meta property="og:site_name" content="BalticBite">'
          f'<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">'
          f'<meta property="og:url" content="{esc(canon)}">' + f'<meta property="og:image" content="{esc(img or SITE + "/img/og.png")}">')
    lds = ''.join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>' for x in ld)
    return (f'<!doctype html><html lang="lt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{esc(title)}</title><meta name="description" content="{esc(desc)}"><link rel="canonical" href="{esc(canon)}">'
            f'<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/img/apple-touch-icon.png">{og}{lds}<style>{CSS}</style></head><body>'
            f'<header><div class="w"><a class="logo" href="/"><img src="/favicon.svg" alt="" width="30" height="30">BALTICBITE</a><a href="/">Visa parduotuvė →</a></div></header>'
            f'<main class="w">{body}</main><footer><div class="w">BalticBite – žvejybos reikmenys internetu. Kainos su PVM, pristatymas Lietuvoje.<br>{esc(LEGAL)}</div></footer></body></html>')

def lt_section(html, key, title):
    """LT taisyklių skyrius iš index.html (info.<key>.sec) – kad statinis puslapis sutaptų su svetaine."""
    i = html.find(f'{key}:{{lab:"BalticBite",t:"{title}",sec:')
    if i < 0:
        raise SystemExit(f'nerastas skyrius {key}')
    i = html.find('[', i)
    depth, j, q = 0, i, False
    while True:
        ch = html[j]
        if q:
            if ch == chr(92): j += 1
            elif ch == '"': q = False
        elif ch == '"': q = True
        elif ch == '[': depth += 1
        elif ch == ']':
            depth -= 1
            if depth == 0: break
        j += 1
    return json.loads(html[i:j + 1])


def policy_pages():
    """/grazinimas/ ir /pirkimo-salygos/ – Google Merchant Center reikalauja grąžinimo politikos URL."""
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    out = []
    for key, title, path, h1, desc in [
            ('withdraw', 'Atsisakymo informacija', 'grazinimas', 'Grąžinimas ir atsisakymas (14 dienų)',
             'BalticBite grąžinimo sąlygos: 14 dienų atsisakymo teisė, kaip grąžinti prekę, pinigų grąžinimas.'),
            ('terms', 'Pirkimo sąlygos', 'pirkimo-salygos', 'Pirkimo sąlygos',
             'BalticBite pirkimo sąlygos: pardavėjas MB „Baltgate“, kainos, apmokėjimas, pristatymas, garantija.')]:
        secs = lt_section(html, key, title)
        body = [f'<nav class="bc"><a href="/">BalticBite</a> › {esc(h1)}</nav><div class="card"><h1>{esc(h1)}</h1>']
        for head, kind, items in secs:
            body.append(f'<h2>{esc(head)}</h2>')
            if kind in ('li', 'lp'):
                body.append('<ul>' + ''.join(f'<li>{esc(t)}</li>' for t in items) + '</ul>')
            else:
                body.append(''.join(f'<p>{esc(t)}</p>' for t in items))
        other = 'pirkimo-salygos' if path == 'grazinimas' else 'grazinimas'
        body.append(f'<p><a href="/{other}/">{"Pirkimo sąlygos" if other == "pirkimo-salygos" else "Grąžinimas ir atsisakymas"}</a> · '
                    f'<a href="/">Grįžti į parduotuvę</a></p></div>')
        url = f'{SITE}/{path}/'
        d = os.path.join(ROOT, path)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline=chr(10)).write(
            page(f'{h1} | BalticBite', desc, url, ''.join(body), []))
        out.append(url)
    return out


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    base, ext, brands = load()
    cats = base['cats'] + ext.get('cats', [])
    akc = ext.get('akc')
    cslug = [slug(c['lt'][0]) for c in cats]
    prods = base['p'] + ext['p']
    reviews = load_reviews()
    for d in ('p', 'k'):
        shutil.rmtree(os.path.join(ROOT, d), ignore_errors=True)
    bycat = {i: [] for i in range(len(cats))}
    urls = []
    n = 0
    for p in prods:
        L = p['lt']
        vs = [v for v in p['v'] if float(v[3] or 0) > 0]
        if not vs:
            continue
        key = p['k']
        url = f'{SITE}/p/{key}/'
        if 'im' in p and p['im']:
            a, b = p['im'][0]
            img = f'{SITE}/img/p/a{a:02d}-{b:02d}.jpg'
        else:
            img = p.get('img') or ''
        brand = p.get('mf') if isinstance(p.get('mf'), str) and p['mf'].strip() else brands.get(str(vs[0][0]), '')
        c0 = [c for c in p.get('c', []) if 0 <= c < len(cats)]
        prices = [float(v[3]) for v in vs]
        mn = min(prices)
        st = [stock(v) for v in vs]
        any_ok = any(s[2] for s in st)
        vote = all(str(v[5] or '') == 'vote' for v in vs)  # dar neparduodama: be Product/Offer JSON-LD, „Planuojama kaina“
        if vote:
            st = [('', 'Dar neparduodama – balsuok', False)] * len(vs)
        old, pct = akc_of(akc, vs[prices.index(mn)][0])
        name = L['n']
        desc = (L.get('a') or '').strip()
        mdesc = (f'{name} – {"planuojama kaina " if vote else ""}{"nuo " if len(set(prices)) > 1 else ""}{money(mn)} su PVM. '
                 + (desc[:110].rsplit(' ', 1)[0] + '… ' if len(desc) > 110 else desc + ' ' if desc else '')
                 + 'Pristatymas Lietuvoje, BalticBite.')
        offers = []
        for v, s in zip(vs, st):
            o = {'@type': 'Offer', 'sku': str(v[0]), 'price': '%.2f' % float(v[3]), 'priceCurrency': 'EUR',
                 'availability': 'https://schema.org/' + s[0], 'itemCondition': 'https://schema.org/NewCondition',
                 'url': f'{url}?v={v[0]}', 'seller': {'@type': 'Organization', 'name': 'BalticBite'}}
            if len(vs) > 1 and v[1] and v[1] != name:
                o['name'] = f'{name}, {v[1]}'
            offers.append(o)
        prod = {'@context': 'https://schema.org', '@type': 'Product', 'name': name, 'url': url, 'sku': str(vs[0][0]),
                'description': desc or name, 'offers': offers if len(offers) > 1 else offers[0]}
        if img:
            prod['image'] = img
        if brand:
            prod['brand'] = {'@type': 'Brand', 'name': brand}
        rv_html = ''
        if key in reviews:
            rv_html, rv_ld = rv_block(reviews[key])
            prod.update(rv_ld)
        crumbs = [{'@type': 'ListItem', 'position': 1, 'name': 'BalticBite', 'item': SITE + '/'}]
        if c0:
            crumbs.append({'@type': 'ListItem', 'position': 2, 'name': cats[c0[0]]['lt'][0], 'item': f'{SITE}/k/{cslug[c0[0]]}/'})
        crumbs.append({'@type': 'ListItem', 'position': len(crumbs) + 1, 'name': name, 'item': url})
        bc = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': crumbs}
        shop = f'/?p={key}'
        rows = ''.join(
            f'<tr><td>{esc(v[1] if v[1] and v[1] != name else name)}<br><small>Kodas {esc(v[0])}</small></td>'
            f'<td class="n">{"<s>" + money(akc_old(akc, v[0])) + "</s> " if akc_old(akc, v[0]) else ""}<b>{money(float(v[3]))}</b><br>'
            f'<small class="{"ok" if s[2] else "no"}">{s[1]}</small></td><td class="n"><a href="{shop}&amp;v={esc(v[0])}">{"Balsuoti" if vote else "Pirkti"}</a></td></tr>'
            for v, s in zip(vs, st))
        specs = ''.join(f'<li>{esc(x)}</li>' for x in (L.get('s') or []) if x)
        body = (f'<nav class="bc"><a href="/">BalticBite</a>' + (f' › <a href="/k/{cslug[c0[0]]}/">{esc(cats[c0[0]]["lt"][0])}</a>' if c0 else '')
                + f'</nav><div class="card pg"><div>' + (f'<img src="{esc(img)}" alt="{esc(name)}" width="420" height="420">' if img else '')
                + f'</div><div><h1>{esc(name)}</h1>' + (f'<p>Gamintojas: {esc(brand)}</p>' if brand else '')
                + f'<p class="pr">{"<s>" + money(old) + "</s>" if old else ""}{"nuo " if len(set(prices)) > 1 else ""}{money(mn)}'
                + (f'<span class="tag">Akcija −{pct} %</span>' if old else '') + '</p>'
                + (f'<p class="vat">Planuojama kaina su PVM · <span class="no">{st[0][1]}</span></p>'
                   '<p>Šios prekės dar neturime. Prekes įtraukiame pagal pirkėjų norus: labiausiai norimas užsakome ir pradedame pardavinėti.</p>'
                   f'<a class="btn" href="{shop}">👍 Noriu šios prekės – balsuoti parduotuvėje</a>' if vote else
                   f'<p class="vat">su PVM, pristatymas – atskirai · <span class="{"ok" if any_ok else "no"}">{"Yra sandėlyje" if any_ok else st[0][1]}</span></p>'
                   f'<a class="btn" href="{shop}">Užsakyti parduotuvėje</a>')
                + (f'<p>{esc(desc)}</p>' if desc else '') + (f'<ul>{specs}</ul>' if specs else '')
                + (f'<p>Pardavimo vienetas: {esc(L["u"])}</p>' if L.get('u') else '')
                + (f'<table><thead><tr><th>{esc(L.get("vl") or "Variantas")}</th><th class="n">Kaina</th><th></th></tr></thead><tbody>{rows}</tbody></table>' if len(vs) > 1 else '')
                + '</div></div>' + (f'<div class="card">{rv_html}</div>' if rv_html else ''))
        title = f'{name} – {"nuo " if len(set(prices)) > 1 else ""}{money(mn)} | BalticBite' if not vote else f'{name} – naujiena, balsuok | BalticBite'
        d = os.path.join(ROOT, 'p', key)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(page(title, mdesc, url, body, [bc] if vote else [prod, bc], img))
        for c in c0:
            bycat[c].append((name, key, mn, any_ok, vote))
        urls.append(url)
        n += 1
    curls = []
    for i, c in enumerate(cats):
        items = bycat[i]
        if not items:
            continue
        items.sort(key=lambda x: (not x[3], x[4], x[0].lower()))
        nm = c['lt'][0]
        url = f'{SITE}/k/{cslug[i]}/'
        lis = ''.join(f'<li><a href="/p/{k}/">{esc(t)}</a><span>{"planuojama " if vt else ""}{money(pr)}</span></li>' for t, k, pr, ok, vt in items)
        others = ''.join(f'<li><a href="/k/{cslug[j]}/">{esc(cats[j]["lt"][0])}</a></li>' for j in range(len(cats)) if j != i and bycat[j])
        body = (f'<nav class="bc"><a href="/">BalticBite</a> › {esc(nm)}</nav><div class="card"><h1>{esc(nm)}</h1>'
                f'<p>{esc(c["lt"][1].capitalize())} – {len(items)} prekių. Kainos su PVM, pristatymas Lietuvoje. '
                f'<a href="/">Atidaryti parduotuvę</a> (paieška, filtrai, krepšelis).</p><ul class="pl">{lis}</ul>'
                f'<h2>Kitos kategorijos</h2><ul class="cats">{others}</ul></div>')
        ld = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'BalticBite', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': nm, 'item': url}]}
        d = os.path.join(ROOT, 'k', cslug[i])
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(
            page(f'{nm} – žvejybos reikmenys | BalticBite', f'{nm}: {c["lt"][1]}. {len(items)} prekių, kainos su PVM, pristatymas Lietuvoje – BalticBite.', url, body, [ld]))
        curls.append(url)
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          f'  <url><loc>{SITE}/</loc><lastmod>{TODAY}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>']
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>' for u in curls]
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.3</priority></url>' for u in policy_pages()]
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>' for u in urls]
    sm.append('</urlset>')
    open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n').write('\n'.join(sm) + '\n')
    print(f'prekių puslapių: {n}, kategorijų: {len(curls)}, sitemap URL: {len(sm) - 3}, su atsiliepimais: {len(reviews)}')


if __name__ == '__main__':
    main()
