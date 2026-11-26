"""Dvieju catalog-lt.js failu palyginimas (pagal SKU): kiek sugeneruotas sutampa su etalonu.

  python -I scripts/tikrinti_katalogus.py --etalonas catalog-lt.js --sugeneruotas <failas> [--pavyzdziai 5]
"""
import argparse
import json
import sys
from collections import Counter, defaultdict


def load(path):
    s = open(path, encoding='utf-8').read()
    j = json.loads(s[s.index('=') + 1:].strip().rstrip(';'))
    sk = {}
    for p in j['p']:
        for v in p['v']:
            sk.setdefault(str(v[0]), (p, v))
    return j, sk


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--etalonas', required=True)
    ap.add_argument('--sugeneruotas', required=True)
    ap.add_argument('--pavyzdziai', type=int, default=3)
    a = ap.parse_args()
    ja, A = load(a.etalonas)
    jb, B = load(a.sugeneruotas)
    common = A.keys() & B.keys()
    print('Etalonas: %d SKU / %d produktų; sugeneruota: %d SKU / %d produktų' % (len(A), len(ja['p']), len(B), len(jb['p'])))
    print('Tik etalone: %d; tik sugeneruotame: %d; bendrų: %d' % (len(A.keys() - B.keys()), len(B.keys() - A.keys()), len(common)))
    fields = {
        'LT kaina': lambda p, v: v[3], 'DE kaina': lambda p, v: v[4], 'rinkos žymė': lambda p, v: v[5],
        'varianto LT pavadinimas': lambda p, v: v[1], 'varianto DE pavadinimas': lambda p, v: v[2],
        'nuotrauka': lambda p, v: p['vi'][v[0]], 'kategorijos c': lambda p, v: p['c'], 'piktograma': lambda p, v: p['i'],
        'produkto LT pavadinimas': lambda p, v: p['lt']['n'], 'produkto DE pavadinimas': lambda p, v: p['de']['n'],
        'LT aprašymas': lambda p, v: p['lt']['a'], 'DE aprašymas': lambda p, v: p['de']['a'],
        'produkto raktas (lt-NNNNN)': lambda p, v: p['k'],
        'variantų skaičius produkte': lambda p, v: len(p['v']),
    }
    ex = defaultdict(list)
    print('\n| Laukas | Sutampa | Iš | % |\n|---|---|---|---|')
    for name, f in fields.items():
        ok = 0
        for k in sorted(common):
            x, y = f(*A[k]), f(*B[k])
            if x == y:
                ok += 1
            elif len(ex[name]) < a.pavyzdziai:
                ex[name].append((k, x, y))
        print('| %s | %d | %d | %.1f |' % (name, ok, len(common), 100.0 * ok / max(1, len(common))))
    # produktu lygmuo: ar tas pats SKU rinkinys
    ga = {}
    for p in ja['p']:
        ga[frozenset(str(v[0]) for v in p['v'])] = p
    same = sum(1 for p in jb['p'] if frozenset(str(v[0]) for v in p['v']) in ga)
    print('\nProduktų grupavimas: %d iš %d sugeneruotų turi tokį patį SKU rinkinį kaip etalone' % (same, len(jb['p'])))
    print('\nPavyzdžiai (SKU | etalonas | sugeneruota):')
    for name, lst in ex.items():
        for k, x, y in lst:
            print('  [%s] %s | %s | %s' % (name, k, str(x)[:70], str(y)[:70]))


if __name__ == '__main__':
    main()
