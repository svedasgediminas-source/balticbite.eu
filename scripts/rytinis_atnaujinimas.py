"""BalticBite likuciu atnaujinimas (Windows uzduociu planuokle, kasdien 06:00 ir 17:00 Vilniaus laiku, ir savaitgali).

  py -I -X utf8 scripts/rytinis_atnaujinimas.py [--be-push] [--priverstinai] [--feed <vietinis.xml>]

Ka daro:
  1) parsisiuncia Lucky Tackle XML sraute (adresas su raktu – TIK vietiniame faile %USERPROFILE%\\.balticbite\\
     luckytackle_srautas.txt, niekada ne repozitorijoje ir ne zurnale);
  2) atskirame aplanke (git worktree, --wt) paima naujausia origin/main;
  3) scripts/likuciai.py: likucio zymes + kiekiai catalog-lt.js, Google/Kaina24/Kainos srautu prieinamumas;
  4) scripts/patikra_atnaujinimo.py (sena prieš nauja katalogas);
  5) scripts/seo_puslapiai.py – /k/ ir /p/ puslapiai pagal nauja kataloga (kainos, likuciai, akcijos); nepavykus puslapiai
     paliekami senieji, o likuciai vis tiek paskelbiami (irasas zurnale);
  6) commit + push i main (GitHub Pages) – tik jei viskas tvarkinga.
SAUGIKLIS: jei srautas nepasiekiamas / per mazas / sugadintas, jei prekiu ar parduodamu variantu sumazeja > 20 %, ar patikra
nepraeina – NIEKAS nepaskelbiama (svetaineje lieka vakarykstis katalogas), priezastis irasoma i zurnala
(%USERPROFILE%\\.balticbite\\likuciai\\zurnalas.log) ir i BalticBite aplanka faila LIKUCIAI-SUSTABDYTA.txt
(istrinamas po kito sekmingo karto). Ta pacia dienos puse (rytas iki 12:00 / vakaras nuo 12:00) pakartotinai neleidziama
(nebent --priverstinai), todel uzduotis
gali buti paleidziama ir prisijungus („paleisti kai tik imanoma“, jei 06:00 kompiuteris buvo isjungtas).
"""
import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request

HOME = os.path.expanduser('~')
DIR = os.path.join(HOME, '.balticbite', 'likuciai')
URL_FILE = os.path.join(HOME, '.balticbite', 'luckytackle_srautas.txt')
REPO = os.path.join(HOME, 'balticbite.eu')
WT = os.path.join(HOME, 'balticbite.eu-rytas')
NOTICE = os.path.join(HOME, 'OneDrive', 'Stalinis kompiuteris', 'BalticBite', 'LIKUCIAI-SUSTABDYTA.txt')
MIN_BYTES = 50 * 1024 * 1024      # 2026-12 srautas ~210 MB
MIN_BYTES_SHARE = 0.6             # naujas srautas ne mažesnis nei 60 % ankstesnio
KEEP_FEEDS = 3
FILES = ('catalog-lt.js', 'google-merchant.xml', 'kaina24.xml', 'kainos.xml')
PAGES = ('k', 'p', 'sitemap.xml', 'grazinimas', 'pirkimo-salygos')  # seo_puslapiai.py rezultatai (Gediminas 2026-12-20)


class Stop(Exception):
    pass


def now():
    return dt.datetime.now()


def log(msg):
    os.makedirs(DIR, exist_ok=True)
    line = '%s %s' % (now().strftime('%Y-%m-%d %H:%M:%S'), msg)
    print(line, flush=True)
    with open(os.path.join(DIR, 'zurnalas.log'), 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def state_path():
    return os.path.join(DIR, 'busena.json')


def load_state():
    try:
        return json.load(open(state_path(), encoding='utf-8'))
    except Exception:  # noqa: BLE001
        return {}


def save_state(st):
    tmp = state_path() + '.tmp'
    json.dump(st, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    os.replace(tmp, state_path())


def git(*args, cwd, check=True):
    r = subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if check and r.returncode != 0:
        raise Stop('git %s: %s' % (args[0], (r.stderr or r.stdout).strip()[-300:]))
    return r


def download(dest):
    if not os.path.exists(URL_FILE):
        raise Stop('nėra srauto adreso failo %s' % URL_FILE)
    url = open(URL_FILE, encoding='utf-8').read().strip()
    if not url.startswith('https://'):
        raise Stop('srauto adreso faile ne https:// adresas')
    tmp = dest + '.tmp'
    last = ''
    for attempt in range(3):
        try:
            rq = urllib.request.Request(url, headers={'User-Agent': 'balticbite-likuciai/1.0'})
            with urllib.request.urlopen(rq, timeout=900) as r, open(tmp, 'wb') as f:
                shutil.copyfileobj(r, f, 1024 * 1024)
            os.replace(tmp, dest)
            return
        except Exception as e:  # noqa: BLE001 – adreso (su raktu) i zurnala nerasome
            last = type(e).__name__ + (': HTTP %s' % e.code if hasattr(e, 'code') else '')
            log('srauto parsisiuntimas nepavyko (%d): %s' % (attempt + 1, last))
            time.sleep(60 * (attempt + 1))
    raise Stop('srauto parsisiųsti nepavyko: %s' % last)


def check_feed(path, st):
    size = os.path.getsize(path)
    with open(path, 'rb') as f:
        head = f.read(200)
    if b'<data' not in head and b'<?xml' not in head:
        raise Stop('srautas ne XML (pradžia: %r)' % head[:40])
    if size < MIN_BYTES:
        raise Stop('srautas per mažas: %.1f MB' % (size / 1e6))
    prev = st.get('srauto_dydis')
    if prev and size < MIN_BYTES_SHARE * prev:
        raise Stop('srautas sumažėjo %.1f → %.1f MB' % (prev / 1e6, size / 1e6))
    return size


def cleanup_feeds(keep):
    fs = sorted(f for f in os.listdir(DIR) if f.startswith('luckytackle-') and f.endswith('.xml'))
    for f in fs[:-keep]:
        os.remove(os.path.join(DIR, f))


def ensure_wt(repo, wt):
    if not os.path.isdir(os.path.join(wt, '.git')) and not os.path.isfile(os.path.join(wt, '.git')):
        git('fetch', '-q', 'origin', 'main', cwd=repo)
        git('worktree', 'add', '--detach', wt, 'origin/main', cwd=repo)
        log('sukurtas darbo aplankas %s' % wt)


def run_once(feed, wt, a):
    git('fetch', '-q', 'origin', 'main', cwd=wt)
    if git('status', '--porcelain', '--untracked-files=no', cwd=wt).stdout.strip():
        raise Stop('darbo aplanke %s yra nepatvirtintų pakeitimų – nieko neliečiu' % wt)
    git('checkout', '-q', '--detach', a.ref, cwd=wt)
    if not os.path.exists(os.path.join(wt, 'scripts', 'likuciai.py')):
        raise Stop('main šakoje dar nėra scripts/likuciai.py')
    old = os.path.join(DIR, 'catalog-lt.sena.js')
    shutil.copyfile(os.path.join(wt, 'catalog-lt.js'), old)
    rep_path = os.path.join(DIR, 'ataskaita-%s.json' % now().strftime('%Y-%m-%d'))
    py = [sys.executable, '-I', '-B', '-X', 'utf8']  # -B: be __pycache__ darbo aplanke
    r = subprocess.run(py + [os.path.join(wt, 'scripts', 'likuciai.py'), '--feed', feed, '--repo', wt, '--rasyti',
                             '--riba', str(a.riba), '--ataskaita', rep_path],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    try:
        rep = json.load(open(rep_path, encoding='utf-8'))
    except Exception:  # noqa: BLE001
        rep = {}
    if r.returncode != 0 or not rep.get('ok'):
        git('checkout', '-q', '-f', '--', '.', cwd=wt)
        raise Stop('likuciai.py: %s' % (rep.get('sustabdyta') or (r.stderr or r.stdout).strip()[-300:]))
    chk = subprocess.run(py + [os.path.join(wt, 'scripts', 'patikra_atnaujinimo.py'), '--sena', old,
                               '--nauja', os.path.join(wt, 'catalog-lt.js'), '--index', os.path.join(wt, 'index.html')],
                         capture_output=True, text=True, encoding='utf-8', errors='replace')
    if chk.returncode != 0:
        git('checkout', '-q', '-f', '--', '.', cwd=wt)
        fails = [x for x in chk.stdout.splitlines() if x.startswith('FAIL')]
        raise Stop('katalogo patikra nepraėjo: %s' % '; '.join(fails)[:400])
    seo = subprocess.run(py + [os.path.join(wt, 'scripts', 'seo_puslapiai.py')], cwd=wt,
                         capture_output=True, text=True, encoding='utf-8', errors='replace')
    pages = seo.returncode == 0
    if not pages:  # puslapiai – ne priežastis stabdyti likučių; grąžinami senieji
        log('seo_puslapiai.py nepavyko (puslapiai nepakeisti): %s' % (seo.stderr or seo.stdout).strip()[-300:])
        git('checkout', '-q', '-f', '--', *PAGES, cwd=wt)
        git('clean', '-q', '-f', '-d', '--', 'k', 'p', cwd=wt)
    if not git('status', '--porcelain', '--untracked-files=no', '--', *FILES, cwd=wt).stdout.strip():
        git('checkout', '-q', '-f', '--', '.', cwd=wt)
        git('clean', '-q', '-f', '-d', '--', 'k', 'p', cwd=wt)
        return rep, None
    msg = 'Likučiai %s: %d baigėsi, %d vėl yra, %d liko mažai (1–5 vnt.); parduodama %d' % (
        now().strftime('%Y-%m-%d'), rep['baigesi'], rep['grizo'], rep['mazai_1_5'], rep['parduodama_po'])
    git('add', '--', *[f for f in FILES if os.path.exists(os.path.join(wt, f))], cwd=wt)
    if pages:
        git('add', '-A', '--', *PAGES, cwd=wt)
    git('commit', '-q', '-m', msg + '\n\nAutomatinis rytinis atnaujinimas (scripts/rytinis_atnaujinimas.py)', cwd=wt)
    if a.be_push:
        return rep, 'commit be push: ' + git('rev-parse', '--short', 'HEAD', cwd=wt).stdout.strip()
    p = git('push', '-q', 'origin', 'HEAD:main', cwd=wt, check=False)
    if p.returncode != 0:
        git('checkout', '-q', '--detach', a.ref, cwd=wt)
        git('clean', '-q', '-f', '-d', '--', 'k', 'p', cwd=wt)
        return rep, 'retry'
    return rep, git('rev-parse', '--short', 'HEAD', cwd=wt).stdout.strip()


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default=REPO)
    ap.add_argument('--wt', default=WT)
    ap.add_argument('--feed', help='vietinis srauto failas (bandymams) vietoj parsisiuntimo')
    ap.add_argument('--riba', type=float, default=0.2)
    ap.add_argument('--ref', default='origin/main', help='nuo ko daryti (bandymams – vietine saka; tada būtina --be-push)')
    ap.add_argument('--be-push', action='store_true', help='commit tik darbo aplanke, nieko neskelbti')
    ap.add_argument('--priverstinai', action='store_true', help='leisti dar karta ta pacia diena')
    a = ap.parse_args()
    if a.ref != 'origin/main' and not a.be_push:
        ap.error('--ref tik kartu su --be-push')
    os.makedirs(DIR, exist_ok=True)
    # Gediminas 2026-12-20: du kartus per dieną (06:00 ir 17:00), ir savaitgalį – kad svetainė neparduotų daugiau, nei turi tiekėjas
    today = now().strftime('%Y-%m-%d') + (' rytas' if now().hour < 12 else ' vakaras')
    st = load_state()
    if st.get('paskutinis_ok') == today and not a.priverstinai:
        print('šią dienos pusę jau atnaujinta (%s)' % today)
        return 0
    lock = os.path.join(DIR, 'vyksta.lock')
    if os.path.exists(lock) and time.time() - os.path.getmtime(lock) < 3 * 3600:
        print('jau vyksta (vyksta.lock)')
        return 0
    open(lock, 'w').write(str(os.getpid()))
    try:
        log('pradžia')
        if a.feed:
            feed = a.feed
        else:
            feed = os.path.join(DIR, 'luckytackle-%s.xml' % now().strftime('%Y-%m-%d-%H%M'))
            download(feed)
        size = check_feed(feed, st)
        ensure_wt(a.repo, a.wt)
        for attempt in range(3):
            rep, res = run_once(feed, a.wt, a)
            if res != 'retry':
                break
            log('push atmestas (main pasikeitė) – kartoju')
        else:
            raise Stop('push nepavyko 3 kartus')
        log('OK: %s | %s' % (res or 'pokyčių nėra', json.dumps({k: v for k, v in rep.items() if not k.endswith('_sku')}, ensure_ascii=False)))
        if not a.be_push:
            st.update(paskutinis_ok=today, srauto_dydis=size, commit=res or '', ataskaita={k: v for k, v in rep.items() if not k.endswith('_sku')})
            save_state(st)
            if os.path.exists(NOTICE):
                os.remove(NOTICE)
        if not a.feed:
            cleanup_feeds(KEEP_FEEDS)
        return 0
    except Stop as e:
        log('SUSTABDYTA: %s – svetainėje paliktas vakarykštis katalogas' % e)
        st.update(paskutinis_klaida=today, klaida=str(e))
        save_state(st)
        try:
            with open(NOTICE, 'w', encoding='utf-8') as f:
                f.write('BalticBite rytinis likučių atnaujinimas %s SUSTABDYTAS.\n\nPriežastis: %s\n\nSvetainėje paliktas '
                        'vakarykštis katalogas (nieko nepaskelbta). Žurnalas: %s\n' % (now().strftime('%Y-%m-%d %H:%M'), e,
                                                                                    os.path.join(DIR, 'zurnalas.log')))
        except OSError:
            pass
        return 2
    finally:
        try:
            os.remove(lock)
        except OSError:
            pass


if __name__ == '__main__':
    sys.exit(main())
