"""Bendros Lucky Tackle srauto taisykles: eilutes tipas, tevinio kategorijos, zieminiu zymejimas, atrankos taisykles.

Atrankos taisykles paimtos is skill'o `parduotuves-ikelimas` ir
BalticBite/balticbite_luckytackle_santrauka.md, balticbite_kategorijos.md:
  - yra sandelyje; yra kaina (rekomenduojama mazmenine su PVM = XML RegularPrice); yra nuotrauka;
  - marza >= 15 %; Lucky Tackle dovanu kuponas nededamas;
  - kabliukai, pigesni nei 10 EUR su PVM, - tik LT rinkai.
SVARBU: ankstesni kartai didmena imta is B2B paskyros (luckytackle_didmena.csv), o ne is XML. XML laukas
`wholesale_customer_wholesale_price` su B2B sutampa tik ~58 % atveju, todel marza pagal XML yra TIK ORIENTACINE.
"""
import re

PVM = 1.21
MIN_MARZA = 15.0
KABLIUKU_RIBA = 10.0

WINTER_BRANDS_ALWAYS = ('brizzo',)          # visa prekiu zenklo linija laikoma zimine
WINTER_BRANDS_WITH_TERM = ('alaskan', 'maximus', 'narval')  # tik su zimos pozymiu
# zodziai pavadinime / kategorijoje (maziosiomis raidemis)
WINTER_TERMS = [
    r'žiemin', r'žiemos', r'zimin', r'poledin', r'\bledo\b', r'\bledu\b', r'mormyšk', r'mormysk',
    r'balansyr', r'eisangel', r'\bwinter\b', r'flisin', r'\bfleece\b',
    r'termo(?:kostium|apatin)',
]
# Sąmoningai NEĖMUS: „ice“ (spalvų pavadinimai, pvz. „#027-Ice Pink“), „polar“ (modelių pavadinimai),
# „švytuoklė“ ir „ratlin“ (vartojami ir vasaros masalams) – tokios prekės žymimos tik pagal žiemos kategoriją.
WINTER_RE = re.compile('|'.join(WINTER_TERMS), re.I)
WINTER_CAT_RE = re.compile(r'žieminė žūklė|žieminiai|žieminės|žiemos valai|žieminė apranga|poledin', re.I)


def item_type(r):
    """'preke' (turi likuti ar kaina) arba 'tevinis' (grupe be likucio ir be mazmeninės kainos)."""
    if r['stock'] is not None or (r['regular'] or 0) > 0:
        return 'preke'
    return 'tevinis'


def parent_map(recs):
    """Tevinio pavadinimas -> (kategorijos, nuotraukos). Variantai turi tik 'Visos prekes', daznai be nuotraukos."""
    m = {}
    for r in recs:
        if item_type(r) == 'tevinis' and r['cats'] and r['cats'] != 'Visos prekės':
            m.setdefault(r['title'], (r['cats'], r['images']))
    return m


def find_parent(r, pmap):
    """Tevinis pagal pavadinimo pradzia (variantas = tevinio pavadinimas + papildymas)."""
    words = r['title'].replace('#', ' #').split()
    for k in range(len(words), 0, -1):
        t = ' '.join(words[:k])
        if t in pmap and t != r['title']:
            return pmap[t]
    return None


def effective_cats(r, pmap):
    """Prekes kategorijos; jei nurodyta tik 'Visos prekes' - imamos tevinio."""
    c = r['cats']
    if c and c != 'Visos prekės':
        return c
    p = find_parent(r, pmap)
    return p[0] if p else c


def effective_images(r, pmap):
    """Prekes nuotraukos; jei tuscios - tevinio."""
    if r['images']:
        return r['images']
    p = find_parent(r, pmap)
    return p[1] if p else []


def winter_reason(r, cats):
    """Grazina priezasti, kodel preke zymima zimine, arba ''."""
    low = (r['title'] + ' ' + r['brand']).lower()
    if any(b in low for b in WINTER_BRANDS_ALWAYS):
        return 'BRIZZO'
    if WINTER_CAT_RE.search(cats or ''):
        return 'kategorija: ' + next(c for c in cats.split('|') if WINTER_CAT_RE.search(c))
    m = WINTER_RE.search(low)
    if m:
        brand = next((b for b in WINTER_BRANDS_WITH_TERM if b in low), '')
        return ('%s + žodis „%s“' % (brand.capitalize(), m.group(0))) if brand else 'žodis „%s“' % m.group(0)
    return ''


def is_hook(r, cats):
    t = r['title'].lower()
    return 'kabl' in t or (cats or '').lower().startswith('kabliukai')


def is_voucher(r):
    return 'kupon' in r['title'].lower() or 'kupon' in (r['cats'] or '').lower()


def margin_pct(r):
    """Orientacine marza % pagal XML (didmena laikoma su PVM, kaip ir mazmenine). None, jei nezinoma."""
    reg, w = r['regular'] or 0, r['wholesale']
    if reg <= 0 or w is None or w <= 0:
        return None
    return (reg - w) / reg * 100.0


def check_rules(r, cats, images=None, tikrinti_marza=True):
    """Grazina (rezultatas, priezastis, rinka).
    rezultatas: 'taip' | 'ne' | 'neaisku' (neaisku = marza nezinoma, nes XML neturi didmenos).
    """
    if item_type(r) == 'tevinis':
        return 'ne', 'tėvinis įrašas (ne prekė)', ''
    if not r['sku']:
        return 'ne', 'nėra SKU', ''
    if is_voucher(r):
        return 'ne', 'dovanų kuponas', ''
    if r['status'] != 'instock' or (r['stock'] or 0) <= 0:
        return 'ne', 'nėra sandėlyje', ''
    if (r['regular'] or 0) <= 0:
        return 'ne', 'nėra rekomenduojamos kainos', ''
    if not (r['images'] if images is None else images):
        return 'ne', 'nėra nuotraukos', ''
    if not tikrinti_marza:
        return 'taip', '', 'LT' if (is_hook(r, cats) and r['regular'] < KABLIUKU_RIBA) else 'LT+DE'
    m = margin_pct(r)
    rinka = 'LT' if (is_hook(r, cats) and r['regular'] < KABLIUKU_RIBA) else 'LT+DE'
    if m is None:
        return 'neaisku', 'nėra didmenos XML (marža nežinoma)', rinka
    if m < MIN_MARZA:
        return 'ne', ('neigiama marža' if m < 0 else 'marža < 15 %') + ' (pagal XML, orientacinė)', rinka
    return 'taip', '', rinka
