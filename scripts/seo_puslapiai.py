"""Statiniai prekių ir kategorijų puslapiai paieškos sistemoms + pilnas sitemap.xml.

Parduotuvė (index.html) prekes rodo JavaScript'u adresu /?p=<raktas>, o to adreso canonical = pagrindinis puslapis,
todėl Google prekių atskirai neindeksuoja. Šis scenarijus iš to paties katalogo (index.html CATALOG_START…END +
catalog-lt.js) sugeneruoja:
  p/<raktas>/index.html   – prekės puslapis: pavadinimas, kaina, likutis, aprašymas, variantai, Product + BreadcrumbList
                            JSON-LD, savas canonical; mygtukai veda į parduotuvę (/?p=<raktas>&v=<SKU>)
  k/<kategorija>/index.html – kategorijos puslapis (reklamų nusileidimo puslapis): prekių kortelės su nuotrauka, kaina,
                            akcija (perbraukta kaina + „−N %“), likučiu ir mygtuku „Į krepšelį“ (vieno varianto prekė) arba
                            „Pasirinkti“ (kelių variantų – į /p/ puslapį); tvarka: akcijos (didžiausia nuolaida pirmiau),
                            tada turimos, tada kitos; kiekvienoje grupėje – pagal pavadinimą
                            po 240 kortelių puslapyje: /k/<kategorija>/, /k/<kategorija>/2/, … (spiningavimas ~14 psl.)
  sitemap.xml             – pagrindinis + kategorijos + prekės
Visi puslapiai krauna /stats.js (lankomumas, slapukų juosta, Meta Pixel tik su sutikimu – kaip parduotuvėje) ir /kp.js
(„Į krepšelį“ į TĄ PATĮ parduotuvės krepšelį localStorage „bb-cart“, krepšelio nuoroda /#krepselis su prekių skaičiumi,
įvykiai „cat“ / „prod“ / „cart“). Mygtuko duomenys – data-add="<raktas>|<SKU>" ir data-mx (didžiausias kiekis: likutis /
akcijos riba); parduotuvė atidarius krepšelį vėl patikrina kiekvieną eilutę pagal dabartinį katalogą.
Prekė, kurios nė vienas variantas neturi kainos („Kaina netrukus“), nededama. Kainų akcija (catalog-lt.js `akc`)
rodoma perbraukta buvusia kaina; puslapyje įrašyta ir kaina po akcijos pabaigos (data-nuo / data-iki), kurią kp.js parodo pagal
Vilniaus datą – pasibaigusi akcija nerodoma, net jei generatorius dar neperleistas (rūšiavimas ir <title> lieka iki perleidimo).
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


LOWQ = 5  # kaip index.html: likus <= 5 vnt. rodoma „Liko N vnt.“


def qty_of(q, v):
    """Tiekėjo likutis (CATALOG_LT.q) arba None – nežinomas (kaip index.html qtyOf)."""
    n = (q or {}).get(str(v[0]))
    return int(n) if isinstance(n, (int, float)) and not isinstance(n, bool) and n >= 0 else None


def stock(v, q=None):
    """(schema.org availability, tekstas, galima pirkti) – kaip index.html stockOf LT parduotuvėje (žymė „lt“ – parduodama)."""
    s = str(v[5] or '')
    if s == 'vote':  # „vote“ variantas prekėje, kurios kiti variantai parduodami: tiesiog neturimas (balsuoti už ją negalima)
        return 'OutOfStock', 'Šiuo metu nėra', False
    if s == 'out':
        return 'OutOfStock', 'Šiuo metu nėra', False
    if s.startswith('soon:'):
        return 'BackOrder', 'Laukiama atvežant', False
    n = qty_of(q, v)
    if n == 0:
        return 'OutOfStock', 'Šiuo metu nėra', False
    if n is not None and n <= LOWQ:
        return 'InStock', f'Liko {n} vnt.', True
    return 'InStock', 'Yra sandėlyje', True


def akc_info(akc, v):
    """Galiojanti akcija variantui: {'old', 'pct', 'max', 'iki'} arba None. Kaip index.html oldPrice: buvusi kaina rodoma tik
    jei didesnė už dabartinę. `akc` – viena akcija (dict) arba jų sąrašas."""
    for a in (akc if isinstance(akc, list) else [akc] if akc else []):
        if TODAY < a.get('nuo', '') or TODAY > a.get('iki', '9999'):
            continue
        o = a.get('sku', {}).get(str(v[0]))
        if o and float(o[0] or 0) > float(v[3] or 0):
            mx = a.get('max')
            return {'old': float(o[0]), 'pct': a.get('pct', 0), 'max': int(mx) if isinstance(mx, (int, float)) and mx > 0 else None,
                    'iki': a.get('iki', '')}
    return None


def max_q(akc, q, v):
    """Kiek daugiausia vienetų galima įdėti į krepšelį (index.html maxQ): 99, likutis, akcijos riba vienam užsakymui."""
    m = 99
    n = qty_of(q, v)
    if n is not None:
        m = min(m, n)
    a = akc_info(akc, v)
    if a and a['max']:
        m = min(m, a['max'])
    return m


def day_after(d):
    return (datetime.date.fromisoformat(d) + datetime.timedelta(days=1)).isoformat()


def price_on(akc, v, on):
    """(kaina, buvusi kaina perbraukti arba 0, pct) dieną `on` (>= TODAY). Šiandien galiojanti akcija, tą dieną jau pasibaigusi:
    kaina = buvusi (akcijos.py taikyti ją grąžina kitą dieną po `iki`), be perbraukimo – kaip parduotuvėje."""
    a = akc_info(akc, v)
    if not a:
        return float(v[3]), 0, 0
    if on > a['iki']:
        return a['old'], 0, 0
    return float(v[3]), a['old'], a['pct']


def promo_ikis(akc, vs):
    """Šiandien galiojančių šių variantų akcijų pabaigos datos (didėjančiai) – nuo kitos dienos puslapio kaina keičiasi."""
    return sorted({a['iki'] for a in (akc_info(akc, v) for v in vs) if a and a.get('iki')})


def win(i, ikis):
    """Kainos būsenos i (0 = šiandien) galiojimo langas kp.js: data-nuo / data-iki (Vilniaus data, imtinai, kaip index.html
    akcList); vėlesnės būsenos paslėptos (be JS ir paieškos sistemoms rodoma šiandienos)."""
    return ((f' hidden data-nuo="{day_after(ikis[i - 1])}"' if i else '') + (f' data-iki="{ikis[i]}"' if i < len(ikis) else ''))


MEN = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio']


def lt_date(d):
    try:
        y, m, dd = (int(x) for x in d.split('-'))
        return f'{MEN[m - 1]} {dd} d.'
    except (ValueError, IndexError):
        return d


def img_url(u, absolute=False):
    """Nuotraukos adresas: išorinis – kaip yra; svetainės (img/…) – nuo šaknies (/p/<raktas>/ puslapyje santykinis neveiktų)."""
    u = str(u or '')
    if not u or re.match(r'^https?://', u):
        return u
    return (SITE if absolute else '') + '/' + u.lstrip('/')


PER = 240  # kortelių viename kategorijos puslapyje


def pword(n):
    return 'prekė' if n % 10 == 1 and n % 100 != 11 else 'prekės' if 2 <= n % 10 <= 9 and not 12 <= n % 100 <= 19 else 'prekių'


def buy_btn(key, v, mx, nm, akc, cls='ab'):
    """„Į krepšelį“: data-add = krepšelio raktas (index.html: <prekės raktas>|<SKU>), data-mx – riba (praleidžiama, kai 99),
    data-pr – kaina (Meta Pixel AddToCart vertei); akcijos variantui data-pu="<iki>|<buvusi kaina>" – po iki vertė = buvusi."""
    a = akc_info(akc, v)
    return (f'<button type="button" class="{cls}" data-add="{esc(key)}|{esc(v[0])}"' + (f' data-mx="{mx}"' if mx < 99 else '')
            + f' data-pr="{float(v[3]):.2f}"' + (f' data-pu="{a["iki"]}|{a["old"]:.2f}"' if a and a.get('iki') else '')
            + (f' data-n="{esc(nm)}"' if nm else '') + '>Į krepšelį</button>')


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
       '.cta{display:inline-block;background:#F26A1B;color:#14211D;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:4px;margin:14px 0}'
       '.cta2{display:inline-block;margin:14px 0 14px 16px;color:#162A26;font-weight:600}'
       # bendra antraštė: prilipusi, su krepšelio nuoroda (kp.js atnaujina skaičių)
       'header{position:sticky;top:0;z-index:20}header .w{padding-top:10px;padding-bottom:10px}.hn{display:flex;align-items:center;gap:14px}'
       '.cart{display:inline-flex;align-items:center;gap:7px;background:#F26A1B;color:#14211D!important;font-weight:700;text-decoration:none;padding:8px 12px;border-radius:4px;white-space:nowrap}'
       '.cart b{min-width:22px;text-align:center;background:#14211D;color:#fff;border-radius:11px;padding:1px 7px;font-size:13px}'
       '@media(max-width:520px){.logo{font-size:20px}.hn .sh{display:none}}'
       # kategorijos kortelės
       '.ak{background:#FCEBE8;border-left:4px solid #B3261E;padding:10px 14px;font-weight:600;margin:12px 0 4px}'
       '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:12px;list-style:none;padding:0;margin:14px 0 22px}'
       '@media(max-width:420px){.g{grid-template-columns:1fr 1fr;gap:8px}}'
       '.c{position:relative;display:flex;flex-direction:column;background:#fff;border:1px solid #E2E5E1;border-radius:4px;padding:10px}'
       '.ci{display:block;aspect-ratio:1/1;background:#fff;overflow:hidden}.ci img{display:block;width:100%;height:100%;object-fit:contain}.ci img.bad{visibility:hidden}'
       '.c .tag{position:absolute;top:8px;left:8px;margin:0;font-size:13px}'
       '.cn{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:8px 0 6px;color:#162A26;font-weight:600;font-size:14.5px;line-height:1.3;text-decoration:none}'
       '.cn:hover{text-decoration:underline}'
       '.cp{margin:auto 0 2px;font:700 21px/1.1 "Barlow Condensed","Arial Narrow",sans-serif}.cp s{font-size:15px;color:#5F6964;font-weight:500;margin-right:6px}.cp.a b{color:#B3261E}'
       '.cs{font-size:13px;margin:0 0 8px}'
       '.ab{display:block;width:100%;min-height:44px;padding:12px 8px;border:0;border-radius:4px;background:#F26A1B;color:#14211D;font:700 15px/1.2 "Segoe UI",system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}'
       '.ab:hover{background:#E05A0E}.ab2{background:#fff;border:1px solid #162A26;color:#162A26;padding:11px 8px}.ab2:hover{background:#EEF0EC}'
       '.ab:focus-visible,.cart:focus-visible{outline:2px solid #162A26;outline-offset:2px}'
       '.pgn{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 22px}.pgn a,.pgn b{min-width:40px;padding:9px 12px;border:1px solid #CDD2CD;border-radius:4px;background:#fff;color:#162A26;text-align:center;text-decoration:none}.pgn b{background:#162A26;border-color:#162A26;color:#fff}'
       '[data-iki][hidden],[data-nuo][hidden]{display:none!important}'
       '.inc{display:block;margin-top:5px;font-size:12.5px;color:#2E6B3A;text-align:center}'
       '.pg .ab{display:inline-block;width:auto;min-width:220px;margin:14px 0;padding:13px 26px;font-size:16px}'
       '.pg td .ab{display:inline-block;width:auto;min-width:0;min-height:38px;margin:0;padding:9px 14px;font-size:14px;white-space:nowrap}td .inc{text-align:right}tr.sel td{background:#FFF4EC}'
       # patvirtinimas „Įdėta į krepšelį“ (kp.js); atidarius slapukų juostą (stats.js html.bbck-on) – virš jos
       '.kp-t{position:fixed;z-index:60;left:50%;bottom:16px;transform:translateX(-50%);width:min(440px,calc(100vw - 24px));background:#162A26;color:#fff;'
       'border-radius:6px;padding:12px 44px 12px 14px;box-shadow:0 14px 36px -14px rgba(0,0,0,.5);font-size:15px}.kp-t[hidden]{display:none}'
       '.kp-t p{margin:0}.kp-t p span{display:block;color:#CFD8D3;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
       '.kp-t a{display:block;margin-top:9px;padding:11px;border-radius:4px;background:#F26A1B;color:#14211D;font-weight:700;text-align:center;text-decoration:none}'
       '.kp-t .x{position:absolute;top:4px;right:4px;width:36px;height:36px;border:0;background:none;color:#fff;font-size:24px;line-height:1;cursor:pointer}'
       'html.bbck-on .kp-t{bottom:calc(var(--bbck-h,0px) + 8px)}'
       # stats.js slapukų juostos mygtukai (parduotuvėje jiems stilių duoda .btn/.btn-g)
       '#bbCk .btn{display:inline-flex;align-items:center;justify-content:center;border:1px solid #162A26;border-radius:3px;background:transparent;color:#162A26;font:600 15px/1.1 "Segoe UI",system-ui,sans-serif}'
       # poraštės nuorodos (stats.js prideda „Slapukų nustatymai“ į #fLinks)
       '.fl-l{list-style:none;display:flex;flex-wrap:wrap;gap:4px 18px;padding:0;margin:0 0 10px}.fl-l .fl{padding:0;border:0;background:none;color:#EAE4D7;font:inherit;text-decoration:underline;cursor:pointer}'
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


FOOT_LINKS = ('<ul id="fLinks" class="fl-l"><li><a href="/#info-ship">Pristatymas</a></li><li><a href="/pirkimo-salygos/">Pirkimo sąlygos</a></li>'
              '<li><a href="/grazinimas/">Grąžinimas</a></li><li><a href="/#info-priv">Privatumo politika</a></li>'
              '<li><a href="/dovanos-taisykles/">Dovanos ir burtų taisyklės</a></li></ul>')  # ranka rašytas puslapis; pasibaigus akcijai nuorodą išimti


def page(title, desc, canon, body, ld, img='', battr=''):
    """battr – <body> atributai kp.js: data-kc="<kategorijos id>" (įvykis „cat“) arba data-kp="<prekės raktas>" („prod“)."""
    og = (f'<meta property="og:type" content="website"><meta property="og:site_name" content="BalticBite">'
          f'<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">'
          f'<meta property="og:url" content="{esc(canon)}">' + f'<meta property="og:image" content="{esc(img or SITE + "/img/og.png")}">')
    lds = ''.join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>' for x in ld)
    return (f'<!doctype html><html lang="lt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{esc(title)}</title><meta name="description" content="{esc(desc)}"><link rel="canonical" href="{esc(canon)}">'
            f'<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/img/apple-touch-icon.png">{og}{lds}<style>{CSS}</style>'
            '<script src="/stats.js" defer></script><script src="/kp.js" defer></script></head>'
            f'<body{(" " + battr) if battr else ""}>'
            '<header><div class="w"><a class="logo" href="/"><img src="/favicon.svg" alt="" width="30" height="30">BALTICBITE</a>'
            '<nav class="hn" aria-label="Parduotuvė"><a class="sh" href="/">Visa parduotuvė →</a>'
            '<a class="cart" href="/#krepselis"><span>Krepšelis</span><b data-cc>0</b></a></nav></div></header>'
            f'<main class="w">{body}</main><footer><div class="w">{FOOT_LINKS}BalticBite – žvejybos reikmenys internetu. Kainos su PVM, pristatymas Lietuvoje.<br>{esc(LEGAL)}</div></footer></body></html>')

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


# ---------- /k/ziemos-kostiumai/ – reklamos puslapis (Gediminas 2026-12-25: „kad bent atpirktų reklama“) ----------
# Viena kortelė = modelis, dydžiai – „Į krepšelį“ mygtukai. Tik modeliai, kuriems kodas SUIT_CODE taikomas (patikrinta
# /api/public/promo/check 2026-12-25; SUIT_SKIP – variantai, kuriems netaikomas). „Su kodu“ eilutės po SUIT_CODE[2] pasislepia.
SUIT_CODE = ('NAUJI2027', 10, '2027-01-10')
SUIT_SKIP = {'AWSD2GXXXL', 'AWSNPMBBXXXLS'}
SUITS = [  # (SKU pradžia, pavadinimas, gamintojo duomenys)
    ('AWSLBG', 'Alaskan Larsen', 'Vanduo 6 000 mm, kvėpavimas 5 000'),
    ('AWSDRGB', 'Alaskan Dakota, raudonas', 'Vanduo 5 000 mm, klijuotos siūlės'),
    ('AWSDGGB', 'Alaskan Dakota, žalias', 'Vanduo 5 000 mm, klijuotos siūlės'),
    ('AWSTRB', 'Alaskan Trophy', 'Iki −25 °C, vanduo 10 000 mm'),
    ('AWSDGB', 'Alaskan Dakota, juodas', 'Vanduo 5 000 mm, klijuotos siūlės'),
    ('AWSD2G', 'Alaskan Dakota 2.0', 'Vanduo 8 000 mm, kvėpavimas 5 000'),
    ('AWSSGB', 'Alaskan Savoonga', 'Iki −35 °C, vanduo 10 000 mm'),
    ('AWSNPMBB', 'Alaskan NewPolarM', 'Vanduo 10 000 mm, kvėpavimas 8 000'),
    ('AWSNPM3GB', 'Alaskan NewPolar M3', 'Vanduo 10 000 mm, kvėpavimas 5 000'),
    ('ANPM11RGB', 'Alaskan NewPolar M11', 'Iki −40 °C, vanduo 10 000 mm'),
]
SUIT_CSS = ('<style>.sg{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;list-style:none;padding:0;margin:14px 0 22px}'
            '.sg li{display:flex;flex-direction:column;background:#fff;border:1px solid #E2E5E1;border-radius:4px;padding:14px}'
            '.sg img{width:100%;height:250px;object-fit:contain}.sg h2{font-size:21px;margin:10px 0 2px}.sg p{margin:2px 0}'
            '.sg .sp{font-size:14px;color:#46534F}.sg .sk{color:#B3261E;font-weight:700}.sg .sb{font-size:22px;font-weight:700}'
            '.sz{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.sz button{width:auto;flex:0 0 auto;margin:0;min-width:58px;min-height:46px;padding:8px 12px;border:0;border-radius:4px;'
            'background:#F26A1B;color:#14211D;font:700 16px/1 inherit;font-family:inherit;cursor:pointer}.sz .inc{flex-basis:100%}</style>')


def suits_page(prods, akc, q):
    """Žieminių kostiumų puslapis. Grąžina URL arba None (nėra ką rodyti)."""
    code, pct, iki = SUIT_CODE
    size = re.compile(r'^M?(X{0,4}[SL]S?|M)$')
    lis = []
    for pre, title, facts in SUITS:
        vs = []
        for p in prods:
            for v in p['v']:
                sku = str(v[0])
                m = size.match(sku[len(pre):]) if sku.startswith(pre) else None
                if m and sku not in SUIT_SKIP and float(v[3] or 0) > 0 and stock(v, q)[2]:
                    vs.append((m.group(1), p, v))
        if not vs:
            continue
        # „MXL“ -> „XL“, „ML“ -> „L“ (NewPolar M3 kodai); XS, S, M, L, XL …
        order = ['XS', 'S', 'M', 'L', 'LS', 'XL', 'XLS', 'XXL', 'XXLS', 'XXXL', 'XXXLS', 'XXXXL']
        vs.sort(key=lambda x: order.index(x[0]) if x[0] in order else 99)
        pr = sorted({float(v[3]) for _, _, v in vs})
        nuo = 'nuo ' if len(pr) > 1 else ''
        btns = ''.join(buy_btn(p['k'], v, max_q(akc, q, v), f'{title}, dydis {sz}', akc).replace('>Į krepšelį<', f' aria-label="Į krepšelį: {esc(title)}, dydis {sz}">{sz}<')
                       for sz, p, v in vs)
        p0 = vs[0][1]
        off = round(pr[0] * 100) - round(pr[0] * 100 * pct / 100)
        lis.append(f'<li><a href="/p/{p0["k"]}/"><img src="{esc(img_url(p0.get("img")))}" alt="{esc(title)}" width="270" height="250"{"" if len(lis) < 3 else LAZY}></a>'
                   f'<h2>{esc(title)}</h2><p class="sp">{esc(facts)}</p><p class="sb">{nuo}{money(pr[0])}</p>'
                   f'<p class="sk" data-iki="{iki}">Su kodu {code}: {nuo}{money(off / 100)}</p>'
                   f'<p class="sp">Pasirink dydį – įdėsime į krepšelį:</p><div class="sz">{btns}</div></li>')
    if not lis:
        return None
    url = f'{SITE}/k/ziemos-kostiumai/'
    body = (SUIT_CSS + '<nav class="bc"><a href="/">BalticBite</a> › <a href="/k/apranga/">Apranga</a> › Žieminiai kostiumai</nav>'
            '<h1>Žieminiai žvejybos kostiumai</h1>'
            f'<p class="ak" data-iki="{iki}">−{pct} % su kodu {code} iki {lt_date(iki)} Kodas prisitaikys pats – suma sumažės užsakyme.</p>'
            '<p>Striukė ir puskombinezonis. Pristatymas Lietuvoje nemokamas, prekę gali grąžinti per 14 dienų. Kainos su PVM.</p>'
            f'<ul class="sg">{"".join(lis)}</ul>'
            '<p class="vat">Atsparumo vandeniui, kvėpavimo ir temperatūros duomenys – gamintojo. Kodas galioja vieną kartą vienam el. paštui.</p>'
            '<p><a href="/k/apranga/">Visa apranga</a> · <a href="/k/poledine-zukle/">Poledinė žūklė</a></p>'
            # paspaudus dydį kodas įsirašo užsakymo formoje (checkout.js skaito bb_offer)
            '<script>document.addEventListener("click",function(e){if(!e.target.closest||!e.target.closest(".sz [data-add]"))return;'
            'try{var d=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Vilnius"});'
            f'if(d<="{iki}")localStorage.setItem("bb_offer",JSON.stringify({{code:"{code}",seen:new Date().toISOString(),use:true}}))}}catch(x){{}}}},true)</script>')
    d = os.path.join(ROOT, 'k', 'ziemos-kostiumai')
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(
        page('Žieminiai žvejybos kostiumai | BalticBite', 'Žieminiai žvejybos kostiumai Alaskan: dydžiai, kainos su PVM, nemokamas pristatymas Lietuvoje – BalticBite.',
             url, body, [], battr='data-kc="apranga"'))
    return url


LAZY = ' loading="lazy"'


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
    q = ext.get('q') if isinstance(ext.get('q'), dict) else {}
    for p in prods:
        L = p['lt']
        vs = [v for v in p['v'] if float(v[3] or 0) > 0]
        if not vs:
            continue
        key = p['k']
        url = f'{SITE}/p/{key}/'
        if 'im' in p and p['im']:
            a, b = p['im'][0]
            img_rel = f'/img/p/a{a:02d}-{b:02d}.jpg'
        else:
            img_rel = img_url(p.get('img'))
        img = (SITE + img_rel) if img_rel.startswith('/') else img_rel  # /p/ puslapis ir og:image – absoliutus; kortelė – tas pats, nuo šaknies
        brand = p.get('mf') if isinstance(p.get('mf'), str) and p['mf'].strip() else brands.get(str(vs[0][0]), '')
        c0 = [c for c in p.get('c', []) if 0 <= c < len(cats)]
        prices = [float(v[3]) for v in vs]
        mn = min(prices)
        st = [stock(v, q) for v in vs]
        any_ok = any(s[2] for s in st)
        vote = all(str(v[5] or '') == 'vote' for v in vs)  # dar neparduodama: be Product/Offer JSON-LD, „Planuojama kaina“
        if vote:
            st = [('', 'Dar neparduodama – balsuok', False)] * len(vs)
        ak = [a for a in (akc_info(akc, v) for v, s in zip(vs, st) if s[2]) if a]  # akcijos turimiems variantams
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
            a = akc_info(akc, v)
            if a and a.get('iki') and not vote:
                o['priceValidUntil'] = a['iki']  # akcijos kaina galioja iki – po to puslapis pasensta, kol neperleistas generatorius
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

        def vname(v):
            return v[1] if v[1] and v[1] != name else name

        def row_act(v, s):
            if vote:
                return f'<a href="{shop}&amp;v={esc(v[0])}">Balsuoti</a>'
            if s[2]:
                return buy_btn(key, v, max_q(akc, q, v), f'{name}, {vname(v)}' if vname(v) != name else name, akc)
            return ''

        def row_price(v):
            a = akc_info(akc, v)
            if not a or vote:
                return f'<b>{money(float(v[3]))}</b>'
            # akcija: šiandien – perbraukta buvusi + akcijos kaina; po iki (kp.js) – buvusi kaina
            return (f'<span{win(0, [a["iki"]])}><s>{money(a["old"])}</s> <b>{money(float(v[3]))}</b></span>'
                    f'<span{win(1, [a["iki"]])}><b>{money(a["old"])}</b></span>')
        rows = ''.join(
            f'<tr data-v="{esc(v[0])}"><td>{esc(vname(v))}<br><small>Kodas {esc(v[0])}</small></td>'
            f'<td class="n">{row_price(v)}<br>'
            f'<small class="{"ok" if s[2] else "no"}">{s[1]}</small></td><td class="n">{row_act(v, s)}</td></tr>'
            for v, s in zip(vs, st))
        # kainos būsenos: šiandien ir po kiekvienos šiandien galiojančios akcijos pabaigos (kp.js rodo pagal Vilniaus datą)
        ikis = [] if vote else promo_ikis(akc, vs)

        def price_state(d):
            pv = [price_on(akc, v, d) for v in vs]
            pr = [x[0] for x in pv]
            m = min(pr)
            x = pv[pr.index(m)]
            ap = max((y[2] for y, s in zip(pv, st) if s[2] and y[2]), default=0)  # didžiausia turimo varianto akcija
            return {'mn': m, 'old': x[1], 'pct': x[2], 'apct': ap, 'nuo': 'nuo ' if len(set(pr)) > 1 else ''}
        states = [price_state(TODAY)] + [price_state(day_after(d)) for d in ikis]
        specs = ''.join(f'<li>{esc(x)}</li>' for x in (L.get('s') or []) if x)
        if vote:
            buy = (f'<p class="vat">Planuojama kaina su PVM · <span class="no">{st[0][1]}</span></p>'
                   '<p>Šios prekės dar neturime. Prekes įtraukiame pagal pirkėjų norus: labiausiai norimas užsakome ir pradedame pardavinėti.</p>'
                   f'<a class="cta" href="{shop}">👍 Noriu šios prekės – balsuoti parduotuvėje</a>')
        else:
            stx = st[0][1] if len(vs) == 1 else 'Yra sandėlyje' if any_ok else st[0][1]
            buy = f'<p class="vat">su PVM, pristatymas – atskirai · <span class="{"ok" if any_ok else "no"}">{esc(stx)}</span></p>'
            if len(vs) == 1 and any_ok:
                buy += buy_btn(key, vs[0], max_q(akc, q, vs[0]), '', akc) + f'<a class="cta2" href="{shop}">Užsakyti parduotuvėje</a>'
            elif len(vs) > 1 and any_ok:
                buy += f'<a class="cta" href="#pirkti">Pasirinkti variantą</a><a class="cta2" href="{shop}">Užsakyti parduotuvėje</a>'
            else:
                buy += f'<a class="cta" href="{shop}">Užsakyti parduotuvėje</a>'
        body = (f'<nav class="bc"><a href="/">BalticBite</a>' + (f' › <a href="/k/{cslug[c0[0]]}/">{esc(cats[c0[0]]["lt"][0])}</a>' if c0 else '')
                + f'</nav><div class="card pg"><div>' + (f'<img src="{esc(img)}" alt="{esc(name)}" width="420" height="420" decoding="async">' if img else '')
                + f'</div><div><h1>{esc(name)}</h1>' + (f'<p>Gamintojas: {esc(brand)}</p>' if brand else '')
                + ''.join(f'<p class="pr"{win(i, ikis)}>{"<s>" + money(x["old"]) + "</s>" if x["old"] else ""}{x["nuo"]}{money(x["mn"])}'
                          + (f'<span class="tag">Akcija −{x["pct"]} %</span>' if x['old'] else '') + '</p>' for i, x in enumerate(states))
                + buy
                + (f'<p>{esc(desc)}</p>' if desc else '') + (f'<ul>{specs}</ul>' if specs else '')
                + (f'<p>Pardavimo vienetas: {esc(L["u"])}</p>' if L.get('u') else '')
                + (f'<table id="pirkti"><thead><tr><th>{esc(L.get("vl") or "Variantas")}</th><th class="n">Kaina</th><th></th></tr></thead><tbody>{rows}</tbody></table>' if len(vs) > 1 else '')
                + '</div></div>' + (f'<div class="card">{rv_html}</div>' if rv_html else ''))
        title = f'{name} – {"nuo " if len(set(prices)) > 1 else ""}{money(mn)} | BalticBite' if not vote else f'{name} – naujiena, balsuok | BalticBite'
        d = os.path.join(ROOT, 'p', key)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(
            page(title, mdesc, url, body, [bc] if vote else [prod, bc], img, f'data-kp="{esc(key)}"'))
        # kategorijos kortelė
        if vote:
            grp, act = 2, f'<a class="ab ab2" href="/p/{key}/">Balsuoti</a>'
        elif len(vs) == 1 and any_ok:
            grp, act = 1, buy_btn(key, vs[0], max_q(akc, q, vs[0]), '', akc)
        elif any_ok:
            grp, act = 1, f'<a class="ab ab2" href="/p/{key}/#pirkti">Pasirinkti</a>'
        else:
            grp, act = 2, f'<a class="ab ab2" href="/p/{key}/">Plačiau</a>'
        apct = max((a['pct'] for a in ak), default=0)
        if apct:
            grp = 0
        cstx = 'Planuojama kaina' if vote else st[0][1] if len(vs) == 1 else ('Yra sandėlyje' if any_ok else st[0][1])

        def cprice(i, x):
            # kainos būsena su „−N %“ žyme (žymė – absoliuti kortelės kampe, todėl gali būti <p> viduje)
            t = x['pct'] if x['old'] else x['apct']
            return (f'<p class="cp{" a" if x["old"] else ""}"{win(i, ikis)}>' + (f'<span class="tag">−{t} %</span>' if t else '')
                    + (f'<s>{money(x["old"])}</s>' if x['old'] else '') + f'<b>{x["nuo"]}{money(x["mn"])}</b></p>')
        card = ('<li class="c"><a class="ci" href="/p/{k}/" tabindex="-1" aria-hidden="true">{im}</a>'
                '<a class="cn" href="/p/{k}/">{n}</a>{cp}<p class="cs {sc}">{stx}</p>{act}</li>').format(
            k=key, im=(f'<img src="{esc(img_rel)}" alt=""{{lz}} decoding="async" width="300" height="300">' if img_rel else ''),
            n=esc(name), cp=''.join(cprice(i, x) for i, x in enumerate(states)),
            sc='ok' if any_ok and not vote else 'no', stx=esc(cstx), act=act)
        for c in c0:
            bycat[c].append({'g': grp, 'pct': apct, 'n': name, 'k': key, 'ak': [(a['pct'], a['iki']) for a in ak], 'html': card})
        urls.append(url)
        n += 1
    curls, kpages = [], []
    for i, c in enumerate(cats):
        items = bycat[i]
        if not items:
            continue
        # akcijos (didžiausia nuolaida pirmiau), tada turimos, tada kitos; grupėje – pagal pavadinimą ir raktą (pastovi tvarka)
        items.sort(key=lambda x: (x['g'], -x['pct'], x['n'].lower(), x['k']))
        nm = c['lt'][0]
        url = f'{SITE}/k/{cslug[i]}/'
        # akcijų eilutė: šiandien ir po kiekvienos akcijos pabaigos (kp.js rodo pagal datą; pasibaigus visoms – nieko)
        cikis = sorted({d for x in items for _, d in x['ak']})
        ak_line = ''
        for si, d in enumerate([TODAY] + [day_after(x) for x in cikis]):
            act_ = [[pc for pc, e in x['ak'] if d <= e] for x in items]
            act_ = [a for a in act_ if a]
            if not act_:
                continue
            pcts = [max(a) for a in act_]
            mxp, mnp = max(pcts), min(pcts)
            ends = {e for x in items for _, e in x['ak'] if d <= e}
            tx = (f'Akcija: {len(act_)} {pword(len(act_))} su nuolaida ' + (f'−{mxp} %' if mxp == mnp else f'iki −{mxp} %')
                  + (f', galioja iki {lt_date(next(iter(ends)))}' if len(ends) == 1 else ''))
            ak_line += f'<p class="ak"{win(si, cikis)}>{tx}' + (' – jos rodomos pirmos.' if si == 0 else '' if tx.endswith('.') else '.') + '</p>'
        others = ''.join(f'<li><a href="/k/{cslug[j]}/">{esc(cats[j]["lt"][0])}</a></li>' for j in range(len(cats)) if j != i and bycat[j])
        # didelės kategorijos (spiningavimas ~3300 prekių) – puslapiais po PER kortelių: /k/<id>/, /k/<id>/2/, …
        pages = max(1, -(-len(items) // PER))
        for pn in range(1, pages + 1):
            part = items[(pn - 1) * PER:pn * PER]
            purl = url if pn == 1 else f'{url}{pn}/'
            lis = ''.join(x['html'].replace('{lz}', '' if pn == 1 and j < 4 else ' loading="lazy"') for j, x in enumerate(part))
            pager = ''
            if pages > 1:
                def plink(m):
                    return f'/k/{cslug[i]}/' + (f'{m}/' if m > 1 else '')
                pager = ('<nav class="pgn" aria-label="Puslapiai">'
                         + (f'<a href="{plink(pn - 1)}" rel="prev">← Ankstesnis</a>' if pn > 1 else '')
                         + ''.join(f'<b aria-current="page">{m}</b>' if m == pn else f'<a href="{plink(m)}">{m}</a>' for m in range(1, pages + 1))
                         + (f'<a href="{plink(pn + 1)}" rel="next">Kitas →</a>' if pn < pages else '') + '</nav>')
            rng = f' Rodomos {(pn - 1) * PER + 1}–{(pn - 1) * PER + len(part)}.' if pages > 1 else ''
            body = (f'<nav class="bc"><a href="/">BalticBite</a> › ' + (f'<a href="/k/{cslug[i]}/">{esc(nm)}</a> › {pn} psl.' if pn > 1 else esc(nm))
                    + f'</nav><h1>{esc(nm)}{f" – {pn} psl." if pn > 1 else ""}</h1>'
                    f'<p>{esc(c["lt"][1].capitalize())} – {len(items)} {pword(len(items))}.{rng} Kainos su PVM, pristatymas Lietuvoje. '
                    f'<a href="/">Atidaryti parduotuvę</a> (paieška, filtrai, krepšelis).</p>{ak_line if pn == 1 else ""}<ul class="g">{lis}</ul>{pager}'
                    f'<div class="card"><h2>Kitos kategorijos</h2><ul class="cats">{others}</ul></div>')
            crumbs = [{'@type': 'ListItem', 'position': 1, 'name': 'BalticBite', 'item': SITE + '/'},
                      {'@type': 'ListItem', 'position': 2, 'name': nm, 'item': url}]
            if pn > 1:
                crumbs.append({'@type': 'ListItem', 'position': 3, 'name': f'{pn} psl.', 'item': purl})
            ld = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': crumbs}
            d = os.path.join(ROOT, 'k', cslug[i], *([str(pn)] if pn > 1 else []))
            os.makedirs(d, exist_ok=True)
            open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(
                page(f'{nm} – žvejybos reikmenys{f" ({pn} psl.)" if pn > 1 else ""} | BalticBite',
                     f'{nm}: {c["lt"][1]}. {len(items)} {pword(len(items))}, kainos su PVM, pristatymas Lietuvoje – BalticBite.'
                     + (f' {pn} puslapis.' if pn > 1 else ''),
                     purl, body, [ld], battr=f'data-kc="{esc(cslug[i])}"'))
            if pn > 1:
                kpages.append(purl)
        curls.append(url)
    su = suits_page(prods, akc, q)
    if su:
        curls.append(su)
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          f'  <url><loc>{SITE}/</loc><lastmod>{TODAY}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>']
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>' for u in curls]
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>daily</changefreq><priority>0.5</priority></url>' for u in kpages]
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.3</priority></url>' for u in policy_pages()]
    sm += [f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>' for u in urls]
    sm.append('</urlset>')
    open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n').write('\n'.join(sm) + '\n')
    print(f'prekių puslapių: {n}, kategorijų: {len(curls)}, sitemap URL: {len(sm) - 3}, su atsiliepimais: {len(reviews)}')


if __name__ == '__main__':
    main()
