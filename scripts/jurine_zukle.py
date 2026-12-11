"""Jūrinė žūklė: jau kataloge esančių jūrinių prekių priskyrimas kategorijai „Jūrinė žūklė“ (c 7) ir jų tekstai 5 kalbomis.

Kodėl ne naujos prekės: Lucky Tackle XML (2026-12-10) ir Atora kainoraštyje (2026-10-21) NĖRA jūrinių prekių, kurios
atitiktų atrankos taisykles ir dar nebūtų kataloge (žr. ataskaitą / docstring apačioje). Bet ~50 jūrinių Lucky Tackle prekių
kataloge jau buvo – tik ne „Jūrinė žūklė“ kategorijoje, o daugelio pavadinimai buvo neišversti („Gurza ASSIST SINGLE HOOK
JH-51“, „SASAME sistemėlė Plastic spools FSM04 …“, DE „Jūrinė meškerė …“).

Ką keičia (KAINŲ, likučio žymių, raktų, nuotraukų NEKEIČIA):
  catalog-lt.js   – LT_PRODUCTS: c (+7; Toray Saltline/Fune/Nage iš klaidingos „Dėžės ir aksesuarai“ -> „Valai“ + 7),
                    t = "sea" (kortelės ženklas „Jūrinei žūklei“), i (piktograma), lt/de/en/ru/pl tekstai, variantų pavadinimai
                    (v[1] LT, v[2] DE; vieno varianto prekės – kaip visame kataloge: varianto pavadinimas = prekės pavadinimas).
  index.html      – ATORA_ADD7: trims Atora prekėms iš tiekėjo skyriaus „PRIEDAI JŪRINEI ŽŪKLEI“ pridedama c 7.
  google-merchant.xml – pakeistų SKU <g:title>, <g:description>, <g:product_type>.
Kartojant nieko nedubliuoja (idempotentiška) – galima paleisti iš naujo po kitų šakų suliejimo.
Po to: python -I -X utf8 scripts/kanalai_riba.py ; python -I -X utf8 scripts/seo_puslapiai.py

  python -I -X utf8 scripts/jurine_zukle.py [--tik-patikra]
"""
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEA = 7
LANGS = ('lt', 'de', 'en', 'ru', 'pl')
VL = {'lt': 'Variantas', 'de': 'Variante', 'en': 'Variant', 'ru': 'Вариант', 'pl': 'Wariant'}
U1 = {'lt': '1 vnt.', 'de': '1 Stk.', 'en': '1 pc.', 'ru': '1 шт.', 'pl': '1 szt.'}
CAT_LT = {0: 'Meškerės ir ritės', 1: 'Feeder ir karpiai', 2: 'Plūdinė žūklė', 3: 'Valai', 4: 'Kabliukai ir pavadėliai',
          5: 'Suktukai, stopai, svareliai', 6: 'Spiningavimas', 7: 'Jūrinė žūklė', 8: 'Poledinė žūklė', 9: 'Masalai ir jaukai',
          10: 'Graibštai ir sieteliai', 11: 'Dėžės ir aksesuarai', 12: 'Upėtakiams', 13: 'Apranga'}


def blk(n, a, s, vl=None, u=None):
    """{lang: {n,a,s,vl,u}} iš penkių kalbų sąrašų/žodynų."""
    out = {}
    for l in LANGS:
        out[l] = {'n': n[l], 'a': a[l], 's': s[l], 'vl': (vl or VL)[l], 'u': (u or U1)[l]}
    return out


def dec(x, l):
    """skaičius tekste: LT/DE/RU/PL kablelis, EN taškas."""
    s = str(x)
    return s.replace(',', '.') if l == 'en' else s.replace('.', ',')


# ------------------------------------------------------------------ meškerės
def deep_hunter(sku, L, T, sec, rings, W, tr, lt_name):
    sec_t = {'lt': '1 dalis' if sec == 1 else '%d dalys' % sec, 'de': '%d %s' % (sec, 'Teil' if sec == 1 else 'Teile'),
             'en': '%d %s' % (sec, 'section' if sec == 1 else 'sections'), 'ru': '%d %s' % (sec, 'секция' if sec == 1 else 'секции'),
             'pl': '%d %s' % (sec, 'część' if sec == 1 else 'części')}
    rg = {'lt': '%d žiedai' % rings, 'de': '%d Ringe' % rings, 'en': '%d guides' % rings, 'ru': '%d колец' % rings,
          'pl': '%d przelotek' % rings}
    n = {'lt': lt_name,
         'de': 'Meeresrute Maximus Deep Hunter %d cm, bis %d g (%s)' % (L, T, sku),
         'en': 'Maximus Deep Hunter sea rod %d cm, up to %d g (%s)' % (L, T, sku),
         'ru': 'Морское удилище Maximus Deep Hunter %d см, до %d г (%s)' % (L, T, sku),
         'pl': 'Wędka morska Maximus Deep Hunter %d cm, do %d g (%s)' % (L, T, sku)}
    a = {'lt': 'Meškerė jūriniam vertikaliam džigingui iš valties. Kompozitinis blankas, žiedai su Gold Cermet įdėklais '
               'sustiprintuose LRX rėmeliuose (saugo nuo valo užsimetimo), EVA rankena su kryžme žvejybos diržui, aliumininis '
               'sriegiamas ritės laikiklis. Ilgis %d cm, testas iki %d g, %s, %s, svoris %d g, transportinis ilgis %d cm.'
               % (L, T, sec_t['lt'], rg['lt'], W, tr),
         'de': 'Rute für vertikales Jigging auf dem Meer vom Boot. Composite-Blank, Ringe mit Gold-Cermet-Einlagen in verstärkten '
               'LRX-Rahmen (gegen Schnurverwicklung), EVA-Griff mit Gimbal für den Kampfgurt, Aluminium-Schraubrollenhalter. '
               'Länge %d cm, Wurfgewicht bis %d g, %s, %s, Gewicht %d g, Transportlänge %d cm.' % (L, T, sec_t['de'], rg['de'], W, tr),
         'en': 'Rod for vertical jigging at sea from a boat. Composite blank, Gold Cermet guides in reinforced LRX frames '
               '(tangle-free), EVA grip with a gimbal for a fighting belt, aluminium screw reel seat. Length %d cm, casting '
               'weight up to %d g, %s, %s, weight %d g, transport length %d cm.' % (L, T, sec_t['en'], rg['en'], W, tr),
         'ru': 'Удилище для морского вертикального джиггинга с лодки. Композитный бланк, кольца со вставками Gold Cermet в '
               'усиленных рамках LRX (защита от захлёстов), рукоять EVA с крестовиной под боевой пояс, алюминиевый винтовой '
               'катушкодержатель. Длина %d см, тест до %d г, %s, %s, вес %d г, транспортная длина %d см.'
               % (L, T, sec_t['ru'], rg['ru'], W, tr),
         'pl': 'Wędka do pionowego jiggingu morskiego z łodzi. Blank kompozytowy, przelotki z wkładkami Gold Cermet we wzmocnionych '
               'ramkach LRX (chronią przed splątaniem), rękojeść EVA z krzyżakiem do pasa, aluminiowy zakręcany uchwyt kołowrotka. '
               'Długość %d cm, ciężar wyrzutu do %d g, %s, %s, waga %d g, długość transportowa %d cm.'
               % (L, T, sec_t['pl'], rg['pl'], W, tr)}
    s = {'lt': ['%d cm' % L, 'iki %d g' % T, sec_t['lt'], rg['lt']], 'de': ['%d cm' % L, 'bis %d g' % T, sec_t['de'], rg['de']],
         'en': ['%d cm' % L, 'up to %d g' % T, sec_t['en'], rg['en']], 'ru': ['%d см' % L, 'до %d г' % T, sec_t['ru'], rg['ru']],
         'pl': ['%d cm' % L, 'do %d g' % T, sec_t['pl'], rg['pl']]}
    return blk(n, a, s)


def surf_rod(model, sec):
    n = {'lt': 'Surfcasting meškerė Colmic %s, 4,20 m, 100–200 g' % model,
         'de': 'Surfrute Colmic %s, 4,20 m, 100–200 g' % model,
         'en': 'Colmic %s surf rod, 4.20 m, 100–200 g' % model,
         'ru': 'Сёрфовое удилище Colmic %s, 4,20 м, 100–200 г' % model,
         'pl': 'Wędka surfowa Colmic %s, 4,20 m, 100–200 g' % model}
    a = {'lt': 'Teleskopinė surfcasting meškerė tolimiems metimams nuo kranto – paplūdimyje, prie molo ar upės žiočių; tinka ir '
               'pradedantiesiems. Ilgis 4,20 m, metimo svoris 100–200 g, %d dalys, transportinis ilgis 155 cm.' % sec,
         'de': 'Teleskopische Surfrute für weite Würfe vom Ufer – am Strand, an der Mole oder an Flussmündungen; auch für Einsteiger. '
               'Länge 4,20 m, Wurfgewicht 100–200 g, %d Teile, Transportlänge 155 cm.' % sec,
         'en': 'Telescopic surfcasting rod for long casts from the shore – beach, pier or river mouth; also suits beginners. '
               'Length 4.20 m, casting weight 100–200 g, %d sections, transport length 155 cm.' % sec,
         'ru': 'Телескопическое удилище для сёрфкастинга – дальние забросы с берега: с пляжа, мола или в устье реки; подойдёт '
               'и новичкам. Длина 4,20 м, тест 100–200 г, %d секций, транспортная длина 155 см.' % sec,
         'pl': 'Teleskopowa wędka surfcastingowa do dalekich rzutów z brzegu – z plaży, mola lub przy ujściu rzeki; dobra także dla '
               'początkujących. Długość 4,20 m, ciężar wyrzutu 100–200 g, %d części, długość transportowa 155 cm.' % sec}
    s = {'lt': ['4,20 m', '100–200 g', '%d dalys' % sec, 'teleskopinė'], 'de': ['4,20 m', '100–200 g', '%d Teile' % sec, 'Teleskop'],
         'en': ['4.20 m', '100–200 g', '%d sections' % sec, 'telescopic'], 'ru': ['4,20 м', '100–200 г', '%d секций' % sec, 'телескоп'],
         'pl': ['4,20 m', '100–200 g', '%d części' % sec, 'teleskopowa']}
    return blk(n, a, s)


SEA_BASS = blk(
    {'lt': 'Spiningas jūrinei žūklei nuo kranto Maximus Smuggler-X Sea Bass, 2,7 m, 7–35 g (MSESX274M)',
     'de': 'Meeres-Spinnrute fürs Ufer Maximus Smuggler-X Sea Bass, 2,7 m, 7–35 g (MSESX274M)',
     'en': 'Maximus Smuggler-X Sea Bass shore spinning rod, 2.7 m, 7–35 g (MSESX274M)',
     'ru': 'Береговой морской спиннинг Maximus Smuggler-X Sea Bass, 2,7 м, 7–35 г (MSESX274M)',
     'pl': 'Wędka spinningowa do połowów morskich z brzegu Maximus Smuggler-X Sea Bass, 2,7 m, 7–35 g (MSESX274M)'},
    {'lt': 'Kelioninis 4 dalių spiningas žūklei nuo jūros kranto – jūrų ešeriams, skumbrėms ir lašišinėms žuvims, su dideliu '
           'metimo nuotoliu. HME grafito blankas, K tipo žiedai su SiC įdėklais, šiltas ritės laikiklis. Ilgis 2,7 m, testas '
           '7–35 g, Fast, 9 žiedai, 135 g, transportinis ilgis 74 cm.',
     'de': 'Vierteilige Reise-Spinnrute zum Meeresangeln vom Ufer – für Wolfsbarsch, Makrele und Salmoniden, mit großer Wurfweite. '
           'HME-Graphitblank, K-Ringe mit SiC-Einlagen, warmer Rollenhalter. Länge 2,7 m, Wurfgewicht 7–35 g, Fast, 9 Ringe, '
           '135 g, Transportlänge 74 cm.',
     'en': 'Four-piece travel spinning rod for sea fishing from the shore – sea bass, mackerel and salmonids, with long casting '
           'distance. HME graphite blank, K-type SiC guides, warm reel seat. Length 2.7 m, casting weight 7–35 g, Fast, 9 guides, '
           '135 g, transport length 74 cm.',
     'ru': 'Четырёхчастный тревел-спиннинг для ловли с морского берега – сибас, скумбрия и лососёвые, дальний заброс. Бланк из '
           'графита HME, кольца K-типа со вставками SiC, тёплый катушкодержатель. Длина 2,7 м, тест 7–35 г, Fast, 9 колец, 135 г, '
           'транспортная длина 74 см.',
     'pl': 'Czteroczęściowa podróżna wędka spinningowa do łowienia z brzegu morza – labraks, makrela i łososiowate, daleki rzut. '
           'Blank z grafitu HME, przelotki typu K z wkładkami SiC, ciepły uchwyt kołowrotka. Długość 2,7 m, ciężar wyrzutu 7–35 g, '
           'Fast, 9 przelotek, 135 g, długość transportowa 74 cm.'},
    {'lt': ['2,7 m', '7–35 g', '4 dalys', 'Fast'], 'de': ['2,7 m', '7–35 g', '4 Teile', 'Fast'],
     'en': ['2.7 m', '7–35 g', '4 sections', 'Fast'], 'ru': ['2,7 м', '7–35 г', '4 секции', 'Fast'],
     'pl': ['2,7 m', '7–35 g', '4 części', 'Fast']})

TROLL_ROD = blk(
    {'lt': 'Meškerė velkiavimui Maximus Trolling Master TMS-602H, 1,83 m, 15–40 lb',
     'de': 'Trollingrute Maximus Trolling Master TMS-602H, 1,83 m, 15–40 lb',
     'en': 'Maximus Trolling Master TMS-602H trolling rod, 1.83 m, 15–40 lb',
     'ru': 'Троллинговое удилище Maximus Trolling Master TMS-602H, 1,83 м, 15–40 lb',
     'pl': 'Wędka trollingowa Maximus Trolling Master TMS-602H, 1,83 m, 15–40 lb'},
    {'lt': 'Meškerė velkiavimui (troliningui) iš valties. Galingas H klasės blankas dirba su velkiamais masalais ir gilinimo '
           'įranga, ilgai atlaiko apkrovą laikiklyje. Ilgis 1,83 m, klasė 15–40 lb.',
     'de': 'Rute zum Schleppangeln (Trolling) vom Boot. Kräftiger Blank der Klasse H für Schleppköder und Tiefenhilfen, hält '
           'lange Belastung im Rutenhalter aus. Länge 1,83 m, Klasse 15–40 lb.',
     'en': 'Rod for trolling from a boat. Powerful H-class blank for trolling lures and depth gear that takes a long load in the '
           'rod holder. Length 1.83 m, class 15–40 lb.',
     'ru': 'Удилище для троллинга с лодки. Мощный бланк класса H для троллинговых приманок и заглубителей, долго выдерживает '
           'нагрузку в держателе. Длина 1,83 м, класс 15–40 lb.',
     'pl': 'Wędka do trollingu z łodzi. Mocny blank klasy H do przynęt trollingowych i urządzeń pogłębiających, długo znosi '
           'obciążenie w uchwycie. Długość 1,83 m, klasa 15–40 lb.'},
    {'lt': ['1,83 m', '15–40 lb', 'H'], 'de': ['1,83 m', '15–40 lb', 'H'], 'en': ['1.83 m', '15–40 lb', 'H'],
     'ru': ['1,83 м', '15–40 lb', 'H'], 'pl': ['1,83 m', '15–40 lb', 'H']})


# ------------------------------------------------------------------ ritės
def troll_reel(model, left, pro):
    lt_n = 'Multiplikatorinė ritė Black Side %s%s' % (model, ' (kairė ranka)' if left else '')
    lh = {'lt': ' (kairė ranka)', 'de': ' (Linkshand)', 'en': ' (left hand)', 'ru': ' (под левую руку)', 'pl': ' (leworęczny)'}
    n = {'lt': lt_n,
         'de': 'Multirolle Black Side %s mit Schnurzähler%s' % (model, lh['de'] if left else ''),
         'en': 'Black Side %s line-counter multiplier reel%s' % (model, lh['en'] if left else ''),
         'ru': 'Мультипликаторная катушка Black Side %s со счётчиком лески%s' % (model, lh['ru'] if left else ''),
         'pl': 'Multiplikator Black Side %s z licznikiem linki%s' % (model, lh['pl'] if left else '')}
    if pro:
        sp = dict(b='3+1', r='3,8:1', c=('0,40', 390, '0,45', 290), w=581)
        x = {'lt': 'Galingesnė multiplikatorinė ritė velkiavimui su mechaniniu valo metrų skaitikliu. 3+1 guolis, aliumininė špulė ir '
                   'stabdžio žvaigždutė, momentinis atbulinės eigos stabdiklis, daugiadiskis stabdis, padidinti žalvariniai krumpliaračiai.',
             'de': 'Kräftigere Multirolle zum Schleppangeln mit mechanischem Schnurzähler. 3+1 Lager, Aluminiumspule und Bremsstern, '
                   'Rücklaufsperre, Mehrscheibenbremse, vergrößerte Messingzahnräder.',
             'en': 'More powerful trolling multiplier reel with a mechanical line counter. 3+1 bearings, aluminium spool and star drag, '
                   'instant anti-reverse, multi-disc drag, enlarged brass gears.',
             'ru': 'Более мощная мультипликаторная катушка для троллинга с механическим счётчиком лески. 3+1 подшипник, алюминиевая '
                   'шпуля и звезда фрикциона, мгновенный стопор обратного хода, многодисковый фрикцион, увеличенные латунные шестерни.',
             'pl': 'Mocniejszy multiplikator trollingowy z mechanicznym licznikiem linki. 3+1 łożyska, aluminiowa szpula i gwiazda '
                   'hamulca, natychmiastowa blokada wstecznego biegu, hamulec wielotarczowy, powiększone mosiężne koła zębate.'}
    else:
        sp = dict(b='1+1', r='5,1:1', c=('0,35', 220, '0,40', 170), w=423)
        x = {'lt': 'Multiplikatorinė ritė velkiavimui su mechaniniu valo metrų skaitikliu. 1+1 guolis, momentinis atbulinės eigos '
                   'stabdiklis, daugiadiskis stabdis, grafitinė špulė, padidinti žalvariniai krumpliaračiai, keraminė valo kreiptuvo akutė.',
             'de': 'Multirolle zum Schleppangeln mit mechanischem Schnurzähler. 1+1 Lager, Rücklaufsperre, Mehrscheibenbremse, '
                   'Graphitspule, vergrößerte Messingzahnräder, Keramik-Schnurführung.',
             'en': 'Trolling multiplier reel with a mechanical line counter. 1+1 bearings, instant anti-reverse, multi-disc drag, '
                   'graphite spool, enlarged brass gears, ceramic line guide.',
             'ru': 'Мультипликаторная катушка для троллинга с механическим счётчиком лески. 1+1 подшипник, мгновенный стопор обратного '
                   'хода, многодисковый фрикцион, графитовая шпуля, увеличенные латунные шестерни, керамический лесоукладыватель.',
             'pl': 'Multiplikator trollingowy z mechanicznym licznikiem linki. 1+1 łożyska, natychmiastowa blokada wstecznego biegu, '
                   'hamulec wielotarczowy, grafitowa szpula, powiększone mosiężne koła zębate, ceramiczny prowadnik linki.'}
    c = sp['c']
    tail = {'lt': ' Perdavimo santykis %s, talpa %s mm / %d m arba %s mm / %d m, svoris %d g.%s',
            'de': ' Übersetzung %s, Schnurfassung %s mm / %d m oder %s mm / %d m, Gewicht %d g.%s',
            'en': ' Gear ratio %s, capacity %s mm / %d m or %s mm / %d m, weight %d g.%s',
            'ru': ' Передаточное число %s, лесоёмкость %s мм / %d м или %s мм / %d м, вес %d г.%s',
            'pl': ' Przełożenie %s, pojemność %s mm / %d m lub %s mm / %d m, waga %d g.%s'}
    left_t = {'lt': ' Kairės rankos versija.', 'de': ' Linkshand-Ausführung.', 'en': ' Left-hand version.',
              'ru': ' Версия под левую руку.', 'pl': ' Wersja leworęczna.'}
    a = {l: x[l] + tail[l] % (dec(sp['r'], l), dec(c[0], l), c[1], dec(c[2], l), c[3], sp['w'], left_t[l] if left else '')
         for l in LANGS}
    s = {'lt': [sp['b'] + ' guolis', dec(sp['r'], 'lt'), 'metrų skaitiklis', '%d g' % sp['w']],
         'de': [sp['b'] + ' Lager', dec(sp['r'], 'de'), 'Schnurzähler', '%d g' % sp['w']],
         'en': [sp['b'] + ' bearings', dec(sp['r'], 'en'), 'line counter', '%d g' % sp['w']],
         'ru': [sp['b'] + ' подшипник', dec(sp['r'], 'ru'), 'счётчик лески', '%d г' % sp['w']],
         'pl': [sp['b'] + ' łożyska', dec(sp['r'], 'pl'), 'licznik linki', '%d g' % sp['w']]}
    return blk(n, a, s)


# ------------------------------------------------------------------ valai
VL_LINE = {'lt': 'Storis / stiprumas', 'de': 'Stärke / Tragkraft', 'en': 'Diameter / breaking strain', 'ru': 'Диаметр / нагрузка',
           'pl': 'Średnica / wytrzymałość'}


def phantom(length, colour, size=None):
    """size = (PE numeris, skersmuo mm, apkrova kg) vieno varianto prekei: tada storis ir apkrova įrašomi į pavadinimą
    (vieno varianto prekės varianto pavadinimas = prekės pavadinimas, todėl kitaip jie dingtų)."""
    col = {'multi': {'lt': 'daugiaspalvis', 'de': 'mehrfarbig', 'en': 'multicolour', 'ru': 'многоцветный', 'pl': 'wielokolorowa'},
           'green': {'lt': 'žalias', 'de': 'grün', 'en': 'green', 'ru': 'зелёный', 'pl': 'zielona'}}[colour]
    n = {'lt': 'Pintas valas Power Phantom Boat, %d m, %s' % (length, col['lt']),
         'de': 'Geflochtene Schnur Power Phantom Boat, %d m, %s' % (length, col['de']),
         'en': 'Power Phantom Boat braided line, %d m, %s' % (length, col['en']),
         'ru': 'Плетёный шнур Power Phantom Boat, %d м, %s' % (length, col['ru']),
         'pl': 'Plecionka Power Phantom Boat, %d m, %s' % (length, col['pl'])}
    if size:
        n = {l: n[l] + ', #%s (%s mm, %s kg)' % (size[0], dec(size[1], l), dec(size[2], l)) for l in LANGS}
    a = {'lt': '4 gijų PE pintas valas trofėjinei jūros ir gėlo vandens žūklei: vertikaliam džigingui šiaurės ir tropikų jūrose, '
               'velkiavimui ir džerkams. Tankus pynimas – didelė trūkimo apkrova ir apvalus skerspjūvis.',
         'de': '4-fach geflochtene PE-Schnur für kapitale Fische im Meer und im Süßwasser: Vertikal-Jigging in nördlichen und '
               'tropischen Meeren, Schleppangeln und Jerkbait-Angeln. Dichtes Geflecht – hohe Tragkraft und runder Querschnitt.',
         'en': '4-strand PE braid for trophy fishing at sea and in fresh water: vertical jigging in northern and tropical seas, '
               'trolling and jerkbait fishing. Tight braiding gives a high breaking strain and a round profile.',
         'ru': '4-жильный PE-шнур для трофейной ловли в море и пресной воде: вертикальный джиггинг в северных и тропических морях, '
               'троллинг и джерк. Плотное плетение – высокая разрывная нагрузка и круглое сечение.',
         'pl': '4-splotowa plecionka PE do połowu okazów w morzu i w wodach słodkich: pionowy jigging na morzach północnych i '
               'tropikalnych, trolling i jerkbaity. Gęsty splot – wysoka wytrzymałość i okrągły przekrój.'}
    if colour == 'multi':
        add = {'lt': ' Daugiaspalvis dažymas padeda nustatyti žūklės gylį.', 'de': ' Die mehrfarbige Färbung zeigt die Angeltiefe.',
               'en': ' The multicolour marking shows the fishing depth.', 'ru': ' Многоцветная окраска помогает определить глубину ловли.',
               'pl': ' Wielokolorowe znakowanie pokazuje głębokość łowienia.'}
        a = {l: a[l] + add[l] for l in LANGS}
    s = {'lt': ['4 gijų PE', '%d m' % length, col['lt']], 'de': ['4-fach PE', '%d m' % length, col['de']],
         'en': ['4-strand PE', '%d m' % length, col['en']], 'ru': ['4 жилы PE', '%d м' % length, col['ru']],
         'pl': ['4 sploty PE', '%d m' % length, col['pl']]}
    if size:
        s = {l: s[l][:2] + ['#%s, %s mm' % (size[0], dec(size[1], l)), '%s kg' % dec(size[2], l)] + s[l][2:] for l in LANGS}
    return blk(n, a, s, VL_LINE)


TORAY = {
    'F71V': dict(
        n={'lt': 'Pintas valas jūriniam džigingui Toray Jigging PE Power Game (F71V)', 'de': 'Geflochtene Jigging-Schnur Toray Jigging PE Power Game (F71V)',
           'en': 'Toray Jigging PE Power Game (F71V) jigging braid', 'ru': 'Плетёный шнур для морского джиггинга Toray Jigging PE Power Game (F71V)',
           'pl': 'Plecionka do jiggingu morskiego Toray Jigging PE Power Game (F71V)'},
        a={'lt': 'PE pintas valas vertikaliam džigingui iš valties ir nuo kranto – nuo lengvo iki lėto džigo. Danga suteikia lankstumo ir '
                 'mažina persisukimą; spalva keičiasi kas 10 m (5 spalvos), todėl lengva sekti gylį ir metimo nuotolį. Pagaminta Japonijoje.',
           'de': 'PE-Schnur für vertikales Jigging vom Boot und vom Ufer – vom Light- bis zum Slow-Jigging. Die Beschichtung macht sie '
                 'geschmeidig und verringert Drall; Farbwechsel alle 10 m (5 Farben) zeigt Tiefe und Wurfweite. Hergestellt in Japan.',
           'en': 'PE braid for vertical jigging from a boat and from the shore – from light to slow jigging. The coating keeps it supple '
                 'and reduces twist; the colour changes every 10 m (5 colours) to show depth and casting distance. Made in Japan.',
           'ru': 'PE-шнур для вертикального джиггинга с лодки и с берега – от лёгкого до медленного джига. Покрытие придаёт '
                 'эластичность и уменьшает перекручивание; цвет меняется каждые 10 м (5 цветов) – легко следить за глубиной и '
                 'дальностью заброса. Сделано в Японии.',
           'pl': 'Plecionka PE do pionowego jiggingu z łodzi i z brzegu – od lekkiego po slow jigging. Powłoka nadaje elastyczność i '
                 'zmniejsza skręcanie; kolor zmienia się co 10 m (5 kolorów), więc łatwo śledzić głębokość i odległość rzutu. '
                 'Wyprodukowano w Japonii.'}),
    'F727': dict(
        n={'lt': 'Pintas valas žūklei iš valties Toray Super Strong PE Fune F4 (F727)', 'de': 'Geflochtene Bootsschnur Toray Super Strong PE Fune F4 (F727)',
           'en': 'Toray Super Strong PE Fune F4 (F727) boat braid', 'ru': 'Плетёный шнур для ловли с лодки Toray Super Strong PE Fune F4 (F727)',
           'pl': 'Plecionka do łowienia z łodzi Toray Super Strong PE Fune F4 (F727)'},
        a={'lt': 'Keturių gijų PE pintas valas jūrinei žūklei iš valties. Spalva keičiasi kas 10 m (5 spalvos), ryškus žymėjimas padeda '
                 'tiksliai žinoti gylį, o mažas tįsumas perduoda atsargų kibimą ir dideliame gylyje. Pakuotėje – spalvų lipdukas '
                 'meškerei ar ritei. Pagaminta Japonijoje.',
           'de': '4-fach geflochtene PE-Schnur zum Meeresangeln vom Boot. Farbwechsel alle 10 m (5 Farben) und deutliche Markierung '
                 'zeigen die Tiefe genau, die geringe Dehnung überträgt auch vorsichtige Bisse in großer Tiefe. Mit Farbaufkleber für '
                 'Rute oder Rolle. Hergestellt in Japan.',
           'en': '4-strand PE braid for sea fishing from a boat. The colour changes every 10 m (5 colours) and clear marking shows the '
                 'exact depth; low stretch transmits even shy bites at great depth. Colour sticker for rod or reel included. Made in Japan.',
           'ru': '4-жильный PE-шнур для морской ловли с лодки. Смена цвета каждые 10 м (5 цветов) и чёткая маркировка точно '
                 'показывают глубину, малая растяжимость передаёт даже осторожные поклёвки на большой глубине. В комплекте цветная '
                 'наклейка для удилища или катушки. Сделано в Японии.',
           'pl': '4-splotowa plecionka PE do wędkarstwa morskiego z łodzi. Zmiana koloru co 10 m (5 kolorów) i wyraźne znakowanie '
                 'pokazują dokładną głębokość, a mała rozciągliwość przenosi nawet delikatne brania na dużej głębokości. W zestawie '
                 'naklejka z kolorami na wędkę lub kołowrotek. Wyprodukowano w Japonii.'}),
    'F72B': dict(
        n={'lt': 'Pintas valas surfcastingui Toray Super Strong PE Nage F4 (F72B)', 'de': 'Geflochtene Surfschnur Toray Super Strong PE Nage F4 (F72B)',
           'en': 'Toray Super Strong PE Nage F4 (F72B) surfcasting braid', 'ru': 'Плетёный шнур для сёрфкастинга Toray Super Strong PE Nage F4 (F72B)',
           'pl': 'Plecionka do surfcastingu Toray Super Strong PE Nage F4 (F72B)'},
        a={'lt': 'Keturių gijų PE pintas valas tolimiems metimams nuo kranto (surfcastingui). Mažas tįsumas aiškiai perduoda dugno '
                 'pokyčius; spalva keičiasi kas 25 m (raudona, fluorescencinė žalia, rožinė, mėlyna), o juodas–baltas–juodas žymuo '
                 'kiekvienos spalvos viduryje padeda nustatyti kibimo vietą. Pakuotėje – spalvų lipdukas. Pagaminta Japonijoje.',
           'de': '4-fach geflochtene PE-Schnur für weite Würfe vom Ufer (Surfcasting). Die geringe Dehnung zeigt Veränderungen am Grund '
                 'deutlich; Farbwechsel alle 25 m (Rot, Neongrün, Rosa, Blau), eine Schwarz-Weiß-Schwarz-Markierung in der Mitte jeder '
                 'Farbe zeigt, wo der Biss kam. Mit Farbaufkleber. Hergestellt in Japan.',
           'en': '4-strand PE braid for long casts from the shore (surfcasting). Low stretch clearly shows changes on the bottom; the '
                 'colour changes every 25 m (red, fluorescent green, pink, blue) and a black–white–black mark in the middle of each '
                 'colour shows where the bite came. Colour sticker included. Made in Japan.',
           'ru': '4-жильный PE-шнур для дальних забросов с берега (сёрфкастинг). Малая растяжимость чётко передаёт рельеф дна; '
                 'цвет меняется каждые 25 м (красный, флуоресцентный зелёный, розовый, синий), а чёрно-бело-чёрная метка в середине '
                 'каждого цвета показывает место поклёвки. В комплекте цветная наклейка. Сделано в Японии.',
           'pl': '4-splotowa plecionka PE do dalekich rzutów z brzegu (surfcasting). Mała rozciągliwość wyraźnie pokazuje zmiany dna; '
                 'kolor zmienia się co 25 m (czerwony, fluorescencyjny zielony, różowy, niebieski), a znacznik czarny–biały–czarny w '
                 'środku każdego koloru pokazuje miejsce brania. W zestawie naklejka z kolorami. Wyprodukowano w Japonii.'}),
    'F72C': dict(
        n={'lt': 'Pintas valas jūriniam spiningavimui Toray Saltline PE Sea Bass F4 (F72C)', 'de': 'Geflochtene Meeres-Spinnschnur Toray Saltline PE Sea Bass F4 (F72C)',
           'en': 'Toray Saltline PE Sea Bass F4 (F72C) sea spinning braid', 'ru': 'Плетёный шнур для морского спиннинга Toray Saltline PE Sea Bass F4 (F72C)',
           'pl': 'Plecionka do spinningu morskiego Toray Saltline PE Sea Bass F4 (F72C)'},
        a={'lt': 'Keturių gijų PE pintas valas jūriniam spiningavimui dieną ir naktį. Šviesiai žalia spalva mažai blunka ir gerai '
                 'matoma, lygus paviršius mažina trintį žiedais – metimas tolimesnis ir tikslesnis. Tinka ir lengvai žūklei, '
                 'ešeriams, kalmarams bei džigui. Pagaminta Japonijoje.',
           'de': '4-fach geflochtene PE-Schnur zum Spinnfischen im Meer bei Tag und Nacht. Das helle Grün bleicht kaum aus und bleibt '
                 'gut sichtbar, die glatte Oberfläche verringert die Reibung in den Ringen – weitere und genauere Würfe. Auch für '
                 'leichtes Angeln, Barsch, Kalmar und Jig. Hergestellt in Japan.',
           'en': '4-strand PE braid for spinning at sea by day and night. The light green colour hardly fades and stays visible, and '
                 'the smooth surface reduces friction in the guides for longer, more accurate casts. Also for light fishing, perch, '
                 'squid and jigs. Made in Japan.',
           'ru': '4-жильный PE-шнур для морского спиннинга днём и ночью. Светло-зелёный цвет почти не выцветает и хорошо виден, '
                 'гладкая поверхность снижает трение в кольцах – заброс дальше и точнее. Подходит и для лёгкой ловли, окуня, '
                 'кальмара и джига. Сделано в Японии.',
           'pl': '4-splotowa plecionka PE do spinningu w morzu w dzień i w nocy. Jasnozielony kolor prawie nie płowieje i jest dobrze '
                 'widoczny, a gładka powierzchnia zmniejsza tarcie w przelotkach – rzuty są dalsze i celniejsze. Nadaje się też do '
                 'lekkiego wędkowania, na okonie, kałamarnice i jigi. Wyprodukowano w Japonii.'}),
    'F72F': dict(
        n={'lt': 'Pintas valas kalmarų žūklei Toray Saltline PE Super Eging F4 (F72F)', 'de': 'Geflochtene Kalmarschnur Toray Saltline PE Super Eging F4 (F72F)',
           'en': 'Toray Saltline PE Super Eging F4 (F72F) squid braid', 'ru': 'Плетёный шнур для ловли кальмара Toray Saltline PE Super Eging F4 (F72F)',
           'pl': 'Plecionka do połowu kałamarnic Toray Saltline PE Super Eging F4 (F72F)'},
        a={'lt': 'Keturių gijų PE pintas valas kalmarų žūklei (eging). Tankesnis sukimas suteikia šiek tiek standumo, todėl metant '
                 'rečiau susidaro kilpos. Šviesiai žalia, balta ir rožinė spalvos gerai matomos dieną ir naktį, juodas žymėjimas '
                 'padeda pastebėti atsargų kibimą ir sekti gylį. Pagaminta Japonijoje.',
           'de': '4-fach geflochtene PE-Schnur zum Kalmarangeln (Eging). Die dichtere Flechtung macht sie etwas steifer, so bilden '
                 'sich beim Werfen seltener Schlaufen. Hellgrün, Weiß und Rosa sind bei Tag und Nacht gut sichtbar, die schwarze '
                 'Markierung hilft, vorsichtige Bisse zu sehen und die Tiefe zu verfolgen. Hergestellt in Japan.',
           'en': '4-strand PE braid for squid fishing (eging). The tighter braiding adds a little stiffness, so fewer loops form when '
                 'casting. Light green, white and pink are easy to see by day and night, and the black marking helps to spot shy '
                 'bites and follow the depth. Made in Japan.',
           'ru': '4-жильный PE-шнур для ловли кальмара (эгинг). Более плотное плетение придаёт немного жёсткости, поэтому при '
                 'забросе реже образуются петли. Светло-зелёный, белый и розовый цвета хорошо видны днём и ночью, чёрная маркировка '
                 'помогает заметить осторожную поклёвку и следить за глубиной. Сделано в Японии.',
           'pl': '4-splotowa plecionka PE do połowu kałamarnic (eging). Gęstszy splot dodaje nieco sztywności, więc przy rzucie '
                 'rzadziej tworzą się pętle. Jasnozielony, biały i różowy kolor są dobrze widoczne w dzień i w nocy, a czarne '
                 'znakowanie pomaga zauważyć delikatne branie i śledzić głębokość. Wyprodukowano w Japonii.'}),
    'F72N': dict(
        n={'lt': 'Plonas pintas valas lengvai jūrinei žūklei Toray Saltline Super Light PE (F72N)',
           'de': 'Dünne geflochtene Schnur für leichtes Meeresangeln Toray Saltline Super Light PE (F72N)',
           'en': 'Toray Saltline Super Light PE (F72N) thin braid for light sea fishing',
           'ru': 'Тонкий плетёный шнур для лёгкой морской ловли Toray Saltline Super Light PE (F72N)',
           'pl': 'Cienka plecionka do lekkiego wędkarstwa morskiego Toray Saltline Super Light PE (F72N)'},
        a={'lt': 'Plonas PE pintas valas lengvai jūrinei žūklei. Sandara derina standumą ir minkštumą – valas gerai valdomas, toli '
                 'metamas ir labai jautriai perduoda kibimą bei masalo judesį. Auksinė oranžinė spalva gerai matoma net naktį. '
                 'Pagaminta Japonijoje.',
           'de': 'Dünne PE-Schnur für leichtes Angeln im Meer. Der Aufbau verbindet Steifigkeit und Weichheit – gut kontrollierbar, '
                 'weit werfbar und sehr sensibel für Bisse und Köderbewegung. Goldorange, auch nachts gut sichtbar. Hergestellt in Japan.',
           'en': 'Thin PE braid for light fishing at sea. Its build combines stiffness and softness – easy to control, casts far and '
                 'is very sensitive to bites and lure movement. Golden orange, visible even at night. Made in Japan.',
           'ru': 'Тонкий PE-шнур для лёгкой морской ловли. Конструкция сочетает жёсткость и мягкость – шнур хорошо управляется, '
                 'далеко забрасывается и очень чувствительно передаёт поклёвку и движение приманки. Золотисто-оранжевый цвет виден '
                 'даже ночью. Сделано в Японии.',
           'pl': 'Cienka plecionka PE do lekkiego wędkowania w morzu. Konstrukcja łączy sztywność i miękkość – dobrze się prowadzi, '
                 'daleko rzuca i bardzo czule przenosi branie oraz ruch przynęty. Złotopomarańczowy kolor widoczny nawet w nocy. '
                 'Wyprodukowano w Japonii.'}),
}


def toray(series, length, pe, kg, lb=None):
    t = TORAY[series]
    unit = {'lt': ('m', 'kg'), 'de': ('m', 'kg'), 'en': ('m', 'kg'), 'ru': ('м', 'кг'), 'pl': ('m', 'kg')}
    n = {l: '%s, %d %s, PE %s (%s %s)' % (t['n'][l], length, unit[l][0], dec(pe, l), dec(kg, l), unit[l][1]) for l in LANGS}
    s = {l: ['%d %s' % (length, unit[l][0]), 'PE %s' % dec(pe, l), '%s %s' % (dec(kg, l), unit[l][1]) + (' (%s lb)' % lb if lb else '')]
         for l in LANGS}
    return blk(n, t['a'], s)


# ------------------------------------------------------------------ kabliukai
def assist(model):
    n = {'lt': 'Assist kabliukai džigingui Gurza %s, alavuoti, 2 vnt.' % model,
         'de': 'Assist-Haken zum Jiggen Gurza %s, verzinnt, 2 Stk.' % model,
         'en': 'Gurza %s assist hooks for jigging, tinned, 2 pcs' % model,
         'ru': 'Ассист-крючки для джиггинга Gurza %s, лужёные, 2 шт.' % model,
         'pl': 'Haczyki assist do jiggingu Gurza %s, cynowane, 2 szt.' % model}
    a = {'lt': 'Vienšakiai assist kabliukai ant trumpos virvelės pilkeriams ir vertikaliam džigingui. Tvirtinami prie masalo '
               'priekinės ausies: kabliukas juda laisvai, įsismeigia iš bet kurio kampo ir rečiau kliūva už akmenų nei galinis '
               'trišakis. Alavuoti, pakelyje 2 vnt.',
         'de': 'Einzel-Assist-Haken an kurzem Vorfach für Pilker und vertikales Jigging. Sie werden an der vorderen Öse des Köders '
               'befestigt: Der Haken bewegt sich frei, greift aus jedem Winkel und hängt seltener an Steinen fest als ein Drilling am '
               'Heck. Verzinnt, 2 Stück pro Packung.',
         'en': 'Single assist hooks on a short cord for pilkers and vertical jigging. Attached to the front eye of the lure, the hook '
               'moves freely, sets from any angle and snags on stones less often than a rear treble. Tinned, 2 per pack.',
         'ru': 'Одинарные ассист-крючки на коротком шнуре для пилькеров и вертикального джиггинга. Крепятся к передней петле '
               'приманки: крючок свободно двигается, засекает под любым углом и реже цепляется за камни, чем задний тройник. '
               'Лужёные, 2 шт. в упаковке.',
         'pl': 'Pojedyncze haczyki assist na krótkiej linkce do pilkerów i pionowego jiggingu. Mocuje się je do przedniego oczka '
               'przynęty: haczyk porusza się swobodnie, zacina pod każdym kątem i rzadziej zaczepia o kamienie niż tylna kotwica. '
               'Cynowane, 2 szt. w opakowaniu.'}
    s = {'lt': ['vienšakiai', 'alavuoti', '2 vnt.'], 'de': ['Einzelhaken', 'verzinnt', '2 Stk.'], 'en': ['single hooks', 'tinned', '2 pcs'],
         'ru': ['одинарные', 'лужёные', '2 шт.'], 'pl': ['pojedyncze', 'cynowane', '2 szt.']}
    vl = {'lt': 'Kabliuko dydis', 'de': 'Hakengröße', 'en': 'Hook size', 'ru': 'Размер крючка', 'pl': 'Rozmiar haczyka'}
    u = {'lt': 'pakelis 2 vnt.', 'de': 'Packung 2 Stk.', 'en': 'pack of 2', 'ru': 'упаковка 2 шт.', 'pl': 'opakowanie 2 szt.'}
    return blk(n, a, s, vl, u)


def yaiba(nr):
    n = {'lt': 'Jūriniai kabliukai SASAME Yaiba Otoshikomi XO-05, Nr. %s' % nr,
         'de': 'Meereshaken SASAME Yaiba Otoshikomi XO-05, Gr. %s' % nr,
         'en': 'SASAME Yaiba Otoshikomi XO-05 sea hooks, size %s' % nr,
         'ru': 'Морские крючки SASAME Yaiba Otoshikomi XO-05, № %s' % nr,
         'pl': 'Haczyki morskie SASAME Yaiba Otoshikomi XO-05, nr %s' % nr}
    code = 'XO05%s' % nr
    a = {'lt': 'Japoniškos formos kabliukai stambiai jūrinei žuviai, žvejojant natūraliu ar gyvu masalu (žuvele, krevete), pvz. '
               '„Otoshikomi“ būdu. Stora viela, sustiprinta auselė ir danga, sauganti nuo korozijos sūriame vandenyje. Gamintojo kodas %s.' % code,
         'de': 'Japanische Haken für kräftige Meeresfische beim Angeln mit Natur- oder lebendem Köder (Köderfisch, Garnele), z. B. mit '
               'der Otoshikomi-Methode. Dicker Draht, verstärktes Öhr und Beschichtung gegen Korrosion im Salzwasser. Herstellercode %s.' % code,
         'en': 'Japanese-pattern hooks for strong sea fish with natural or live bait (small fish, shrimp), e.g. the otoshikomi method. '
               'Thick wire, reinforced eye and a coating against corrosion in salt water. Maker\'s code %s.' % code,
         'ru': 'Крючки японской формы для крупной морской рыбы при ловле на натуральную или живую насадку (рыбка, креветка), например '
               'методом отосикоми. Толстая проволока, усиленное ушко и покрытие от коррозии в солёной воде. Код производителя %s.' % code,
         'pl': 'Haczyki o japońskim kształcie na silne ryby morskie, do łowienia na przynętę naturalną lub żywą (rybka, krewetka), np. '
               'metodą otoshikomi. Gruby drut, wzmocnione oczko i powłoka chroniąca przed korozją w słonej wodzie. Kod producenta %s.' % code}
    s = {'lt': ['Nr. %s' % nr, 'jūriniai', 'antikorozinė danga'], 'de': ['Gr. %s' % nr, 'Meer', 'Korrosionsschutz'],
         'en': ['size %s' % nr, 'sea', 'anti-corrosion coating'], 'ru': ['№ %s' % nr, 'морские', 'антикоррозийное покрытие'],
         'pl': ['nr %s' % nr, 'morskie', 'powłoka antykorozyjna']}
    u = {'lt': 'pakelis', 'de': 'Packung', 'en': 'pack', 'ru': 'упаковка', 'pl': 'opakowanie'}
    return blk(n, a, s, None, u)


# ------------------------------------------------------------------ sistemėlės
def ikametal(nr):
    n = {'lt': 'Sistemėlė kalmarų žūklei SASAME Ikametal S-007, Nr. %s' % nr, 'de': 'Kalmar-System SASAME Ikametal S-007, Gr. %s' % nr,
         'en': 'SASAME Ikametal S-007 squid rig, size %s' % nr, 'ru': 'Оснастка для ловли кальмара SASAME Ikametal S-007, № %s' % nr,
         'pl': 'Zestaw do połowu kałamarnic SASAME Ikametal S-007, nr %s' % nr}
    a = {'lt': 'Gamykloje surišta japoniška sistemėlė kalmarų žūklei iš valties („Ikametal“ būdas). Užtenka prijungti prie '
               'pagrindinio valo – mazgai tvirti ir vienodi. Pakuotėje 1 vnt.',
         'de': 'Fertig gebundenes japanisches System zum Kalmarangeln vom Boot (Ikametal-Methode). Einfach an die Hauptschnur hängen – '
               'die Knoten sind fest und gleichmäßig. 1 Stück pro Packung.',
         'en': 'Factory-tied Japanese rig for squid fishing from a boat (ikametal method). Just connect it to the main line – the knots '
               'are strong and consistent. 1 per pack.',
         'ru': 'Готовая японская оснастка для ловли кальмара с лодки (метод икаметал). Достаточно присоединить к основной леске – '
               'узлы прочные и одинаковые. 1 шт. в упаковке.',
         'pl': 'Fabrycznie wiązany japoński zestaw do połowu kałamarnic z łodzi (metoda ikametal). Wystarczy połączyć z linką główną – '
               'węzły są mocne i równe. 1 szt. w opakowaniu.'}
    s = {'lt': ['Nr. %s' % nr, 'kalmarams', 'paruošta sistemėlė'], 'de': ['Gr. %s' % nr, 'Kalmar', 'fertig gebunden'],
         'en': ['size %s' % nr, 'squid', 'ready-tied'], 'ru': ['№ %s' % nr, 'кальмар', 'готовая оснастка'],
         'pl': ['nr %s' % nr, 'kałamarnice', 'gotowy zestaw']}
    return blk(n, a, s)


def sasame_rig(kind, code, size):
    title = {'A': 'Jissen Otoshikomi A (FSM04)', 'B': 'Jissen Otoshikomi B (FSM05)', 'O': 'Jissen Oyogase (FSM94)'}[kind]
    n = {'lt': 'Jūrinė sistemėlė gyvam masalui SASAME %s, Nr. %s' % (title, size),
         'de': 'Meeres-System für Köderfisch SASAME %s, Gr. %s' % (title, size),
         'en': 'SASAME %s live-bait sea rig, size %s' % (title, size),
         'ru': 'Морская оснастка под живца SASAME %s, № %s' % (title, size),
         'pl': 'Zestaw morski na żywca SASAME %s, nr %s' % (title, size)}
    how = {'lt': '„Otoshikomi“ būdu', 'de': '(Otoshikomi-Methode)', 'en': '(otoshikomi method)', 'ru': '(метод отосикоми)',
           'pl': '(metoda otoshikomi)'} if kind != 'O' else \
        {'lt': '(„Oyogase“ būdas – laisvai plaukiojanti gyva žuvelė)', 'de': '(Oyogase-Methode, frei schwimmender Köderfisch)',
         'en': '(oyogase method – free-swimming live bait)', 'ru': '(метод оёгасэ – свободно плавающий живец)',
         'pl': '(metoda oyogase – swobodnie pływająca żywa rybka)'}
    a = {'lt': 'Gamykloje surišta japoniška jūrinė sistemėlė žūklei gyva žuvele %s. Suvyniota ant plastikinio ritinėlio: '
               'nesusipainioja, ją galima vėl suvynioti, prie pagrindinio valo prisegama per kelias sekundes. Gamintojo kodas %s.' % (how['lt'], code),
         'de': 'Fertig gebundenes japanisches Meeressystem zum Angeln mit lebendem Köderfisch %s. Auf einer Kunststoffspule: '
               'verheddert sich nicht, lässt sich wieder aufwickeln und ist in Sekunden an der Hauptschnur eingehängt. Herstellercode %s.' % (how['de'], code),
         'en': 'Factory-tied Japanese sea rig for fishing with live baitfish %s. Wound on a plastic spool: it does not tangle, can be '
               'wound up again and clips to the main line in seconds. Maker\'s code %s.' % (how['en'], code),
         'ru': 'Готовая японская морская оснастка для ловли на живца %s. Намотана на пластиковую катушку: не путается, её можно '
               'снова смотать, к основной леске пристёгивается за секунды. Код производителя %s.' % (how['ru'], code),
         'pl': 'Fabrycznie wiązany japoński zestaw morski do łowienia na żywą rybkę %s. Nawinięty na plastikową szpulkę: nie plącze '
               'się, można go ponownie nawinąć, do linki głównej wpina się w kilka sekund. Kod producenta %s.' % (how['pl'], code)}
    s = {'lt': ['Nr. %s' % size, 'gyvam masalui', 'ant ritinėlio'], 'de': ['Gr. %s' % size, 'Köderfisch', 'auf Spule'],
         'en': ['size %s' % size, 'live bait', 'on a spool'], 'ru': ['№ %s' % size, 'под живца', 'на катушке'],
         'pl': ['nr %s' % size, 'na żywca', 'na szpulce']}
    return blk(n, a, s)


# ------------------------------------------------------------------ prekės: raktas -> (laukiami SKU, c, i, tekstai, variantų pavadinimai)
NR_DE = lambda x: x.replace('Nr. ', 'Gr. ')  # noqa: E731
LT_PRODUCTS = {
    # meškerės
    'lt-01463': (['MBRDH165XH'], [0, 6, SEA], 'i-rod', deep_hunter('MBRDH165XH', 165, 1100, 1, 6, 460, 110, 'Jūrinė meškerė Maximus Deep Hunter 165cm Max 1100g MBRDH165XH'), None),
    'lt-01464': (['MBRDH165H'], [0, 6, SEA], 'i-rod', deep_hunter('MBRDH165H', 165, 800, 1, 6, 450, 110, 'Jūrinė meškerė Maximus Deep Hunter 165cm Max 800g MBRDH165H'), None),
    'lt-01465': (['MBRDH190XH'], [0, 6, SEA], 'i-rod', deep_hunter('MBRDH190XH', 190, 1100, 2, 7, 505, 100, 'Jūrinė meškerė Maximus Deep Hunter 190cm Max 1100g MBRDH190XH'), None),
    'lt-02104': (['MBRDH210XH'], [0, 6, SEA], 'i-rod', deep_hunter('MBRDH210XH', 210, 1100, 2, 8, 581, 105, 'Jūrinė meškerė Maximus Deep Hunter 210cm Max 1100g MBRDH210XH'), None),
    'lt-02052': (['CASU02C'], [0, 6, SEA], 'i-rod', surf_rod('Supplex Hybrid', 6), None),
    'lt-02053': (['CATA02B'], [0, 6, SEA], 'i-rod', surf_rod('Taslon-SX Tubular', 5), None),
    'lt-04291': (['MSESX274M'], [0, 6, SEA], 'i-rod', SEA_BASS, None),
    'lt-02067': (['TMS-602H'], [0, 6, SEA], 'i-rod', TROLL_ROD, None),
    # ritės
    'lt-02284': (['BSTT150'], [0, 6, SEA], 'i-rod', troll_reel('Troll 150', False, False), None),
    'lt-02285': (['BSTT150L'], [0, 6, SEA], 'i-rod', troll_reel('Troll 150L', True, False), None),
    'lt-02286': (['BSTT300L'], [0, 6, SEA], 'i-rod', troll_reel('Troll Pro 300L', True, True), None),
    # valai
    'lt-02607': (['PPBTG150060', 'PPBTG150080'], [3, SEA], 'i-spool', phantom(1500, 'multi'), None),
    'lt-02608': (['PPBTG30010'], [3, SEA], 'i-spool', phantom(300, 'green', ('10', '0.52', '54.8')), None),
    'lt-04619': (['F0K3_F71V001'], [3, 6, SEA], 'i-spool', toray('F71V', 200, '0.8', '5', 11), None),
    'lt-04620': (['F0K3_F71V002'], [3, 6, SEA], 'i-spool', toray('F71V', 200, '1', '6', 13), None),
    'lt-04621': (['F0K3_F71V003'], [3, 6, SEA], 'i-spool', toray('F71V', 200, '1.5', '7,5', 18), None),
    'lt-04622': (['F0K3_F727001'], [3, SEA], 'i-spool', toray('F727', 150, '0.8', '4'), None),
    'lt-04623': (['F0K3_F727002'], [3, SEA], 'i-spool', toray('F727', 150, '1', '5'), None),
    'lt-04624': (['F0K3_F727003'], [3, SEA], 'i-spool', toray('F727', 150, '1.5', '7,5'), None),
    'lt-04625': (['F0K3_F72B001'], [3, SEA], 'i-spool', toray('F72B', 200, '0.6', '3'), None),
    'lt-04626': (['F0K3_F72B002'], [3, SEA], 'i-spool', toray('F72B', 200, '0.8', '4'), None),
    'lt-04627': (['F0K3_F72B003'], [3, SEA], 'i-spool', toray('F72B', 200, '1', '5'), None),
    'lt-04628': (['F0K3_F72C001'], [3, SEA], 'i-spool', toray('F72C', 150, '0.8', '4', 12), None),
    'lt-04629': (['F0K3_F72C002'], [3, SEA], 'i-spool', toray('F72C', 150, '1', '5', 15), None),
    'lt-04630': (['F0K3_F72C003'], [3, SEA], 'i-spool', toray('F72C', 150, '1.2', '6', 18), None),
    'lt-04631': (['F0K3_F72C004'], [3, SEA], 'i-spool', toray('F72C', 150, '1.5', '7,5', 20), None),
    'lt-04632': (['F0K3_F72C005'], [3, SEA], 'i-spool', toray('F72C', 150, '2', '11', 25), None),
    'lt-04633': (['F0K3_F72F001'], [3, SEA], 'i-spool', toray('F72F', 150, '0.6', '3', 10), None),
    'lt-04634': (['F0K3_F72F002'], [3, SEA], 'i-spool', toray('F72F', 150, '0.8', '4', 12), None),
    'lt-04635': (['F0K3_F72F003'], [3, SEA], 'i-spool', toray('F72F', 150, '1', '5', 15), None),
    'lt-04636': (['F0K3_F72N002'], [3, SEA], 'i-spool', toray('F72N', 150, '0.3', '2,8'), None),
    'lt-04637': (['F0K3_F72N003'], [3, SEA], 'i-spool', toray('F72N', 150, '0.4', '3,2'), None),
    # kabliukai
    'lt-01075': (['L-9008-001', 'L-9010-200', 'L-9008-004', 'L-9010-400'], [4, 6, SEA], 'i-hook', assist('JH-51'),
                 {'L-9008-001': 'Nr. 1', 'L-9010-200': 'Nr. 2/0', 'L-9008-004': 'Nr. 4', 'L-9010-400': 'Nr. 4/0'}),
    'lt-01076': (['L-9108-001', 'L-9110-100', 'L-9110-200', 'L-9112-300', 'L-9112-400'], [4, 6, SEA], 'i-hook', assist('JH-62'),
                 {'L-9108-001': 'Nr. 1', 'L-9110-100': 'Nr. 1/0', 'L-9110-200': 'Nr. 2/0', 'L-9112-300': 'Nr. 3/0', 'L-9112-400': 'Nr. 4/0'}),
    'lt-03260': (['XO052'], [4, SEA], 'i-hook', yaiba('2'), None),
    'lt-03261': (['XO053'], [4, SEA], 'i-hook', yaiba('3'), None),
    'lt-03262': (['XO054'], [4, SEA], 'i-hook', yaiba('4'), None),
    'lt-03263': (['XO055'], [4, SEA], 'i-hook', yaiba('5'), None),
    'lt-03264': (['XO056'], [4, SEA], 'i-hook', yaiba('6'), None),
    # sistemėlės
    'lt-02887': (['S0073'], [6, SEA], 'i-rig', ikametal('3'), None),
    'lt-02888': (['S0074'], [6, SEA], 'i-rig', ikametal('4'), None),
    'lt-03298': (['FSM04714'], [6, SEA], 'i-rig', sasame_rig('A', 'FSM04714', '7 (14)'), None),
    'lt-03299': (['FSM04716'], [6, SEA], 'i-rig', sasame_rig('A', 'FSM04716', '7 (16)'), None),
    'lt-03300': (['FSM05710'], [6, SEA], 'i-rig', sasame_rig('B', 'FSM05710', '7 (10)'), None),
    'lt-03301': (['FSM05712'], [6, SEA], 'i-rig', sasame_rig('B', 'FSM05712', '7 (12)'), None),
    'lt-03302': (['FSM05714'], [6, SEA], 'i-rig', sasame_rig('B', 'FSM05714', '7 (14)'), None),
    'lt-03303': (['FSM05716'], [6, SEA], 'i-rig', sasame_rig('B', 'FSM05716', '7 (16)'), None),
    'lt-03304': (['FSM05814'], [6, SEA], 'i-rig', sasame_rig('B', 'FSM05814', '8 (14)'), None),
    'lt-03305': (['FSM05816'], [6, SEA], 'i-rig', sasame_rig('B', 'FSM05816', '8 (16)'), None),
    'lt-03306': (['FSM9412'], [6, SEA], 'i-rig', sasame_rig('O', 'FSM9412', '12'), None),
    'lt-03307': (['FSM9413'], [6, SEA], 'i-rig', sasame_rig('O', 'FSM9413', '13'), None),
    'lt-03308': (['FSM941410'], [6, SEA], 'i-rig', sasame_rig('O', 'FSM941410', '14 (10)'), None),
    'lt-03309': (['FSM941412'], [6, SEA], 'i-rig', sasame_rig('O', 'FSM941412', '14 (12)'), None),
}
# Atora prekės iš tiekėjo kainoraščio skyriaus „PRIEDAI JŪRINEI ŽŪKLEI“, kurios kataloge buvo tik bendrose kategorijose
ATORA_ADD7 = ['c07-kevlaras-5-m', 'c01-ball-bearing-swivels-nice-snap', 'c01-forged-split-rings']


def apply_lt(obj):
    byk = {p['k']: p for p in obj['p']}
    changed, skus = 0, {}
    for k, (want, c, icon, txt, labels) in LT_PRODUCTS.items():
        p = byk.get(k)
        if p is None:
            raise SystemExit('NERASTA prekė %s' % k)
        have = [str(v[0]) for v in p['v']]
        if sorted(have) != sorted(want):
            raise SystemExit('%s: SKU nesutampa (kataloge %s, laukta %s) – katalogas pasikeitė, patikrink rankiniu būdu' % (k, have, want))
        before = json.dumps(p, ensure_ascii=False, sort_keys=True)
        p['c'] = list(c)
        p['i'] = icon
        p['t'] = 'sea'
        for l in LANGS:
            p[l] = dict(txt[l])
        if len(p['v']) == 1:
            p['v'][0][1] = txt['lt']['n']
            p['v'][0][2] = txt['de']['n']
        elif labels:  # be sąrašo – esami variantų pavadinimai paliekami (pvz. „#6 0,41mm, 40,3kg“)
            for v in p['v']:
                v[1] = labels[str(v[0])]
                v[2] = NR_DE(labels[str(v[0])])
        if json.dumps(p, ensure_ascii=False, sort_keys=True) != before:
            changed += 1
        for v in p['v']:
            title = p['lt']['n'] if len(p['v']) == 1 else '%s, %s' % (p['lt']['n'], v[1])
            skus[str(v[0])] = (title, p['lt']['a'], CAT_LT[p['c'][0]])
    return changed, skus


def apply_index(h):
    n = 0
    for k in ATORA_ADD7:
        m = re.search(r'\{"k":"%s","c":\[([0-9,]*)\]' % re.escape(k), h)
        if not m:
            raise SystemExit('index.html: nerasta %s' % k)
        cs = [int(x) for x in m.group(1).split(',') if x]
        if SEA in cs:
            continue
        cs.append(SEA)
        h = h[:m.start(1)] + ','.join(map(str, cs)) + h[m.end(1):]
        n += 1
    return h, n


def apply_merchant(gm, skus):
    cnt = [0]

    def rep(m):
        sku = html.unescape(m.group(2))
        if sku not in skus:
            return m.group(0)
        title, desc, cat = skus[sku]
        body = m.group(3)
        for tag, val in (('title', title), ('description', desc), ('product_type', 'Žvejyba > ' + cat)):
            new = '<g:%s>%s</g:%s>' % (tag, html.escape(val, quote=False), tag)
            body = re.sub(r'<g:%s>[^<]*</g:%s>' % (tag, tag), lambda _m, new=new: new, body, count=1)
        if body != m.group(3):
            cnt[0] += 1
        return m.group(1) + m.group(2) + body
    gm = re.sub(r'(<item><g:id>)([^<]+)(</g:id>.*?</item>)', rep, gm, flags=re.S)
    return gm, cnt[0]


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    check = '--tik-patikra' in sys.argv
    cp = os.path.join(ROOT, 'catalog-lt.js')
    t = open(cp, encoding='utf-8', newline='').read()
    pre = 'window.CATALOG_LT='
    i = t.index(pre) + len(pre)
    obj, end = json.JSONDecoder().raw_decode(t, i)
    changed, skus = apply_lt(obj)
    hp = os.path.join(ROOT, 'index.html')
    h = open(hp, encoding='utf-8', newline='').read()
    h2, nidx = apply_index(h)
    mp = os.path.join(ROOT, 'google-merchant.xml')
    gm = open(mp, encoding='utf-8', newline='').read()
    gm2, nm = apply_merchant(gm, skus)
    sea = sum(1 for p in obj['p'] if SEA in p['c'])
    print('catalog-lt.js: pakeista prekių %d (iš %d sąraše), jų SKU %d; LT prekių „Jūrinė žūklė“ kategorijoje: %d'
          % (changed, len(LT_PRODUCTS), len(skus), sea))
    print('index.html: Atora prekių, kurioms pridėta „Jūrinė žūklė“: %d (iš %d)' % (nidx, len(ATORA_ADD7)))
    print('google-merchant.xml: pakeista įrašų %d' % nm)
    if check:
        return
    open(cp, 'w', encoding='utf-8', newline='').write(t[:i] + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + t[end:])
    if h2 != h:
        open(hp, 'w', encoding='utf-8', newline='').write(h2)
    if gm2 != gm:
        open(mp, 'w', encoding='utf-8', newline='').write(gm2)


if __name__ == '__main__':
    main()
