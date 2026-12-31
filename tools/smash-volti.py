"""Ricava il volto di ogni lottatore dalla sua carta: smash/modelli/<id>-volto.webp
La pelle viene spianata dalla luce della foto e portata al colore scritto in smash-persone.json,
poi estesa oltre i bordi del viso così le guance e le tempie non mostrano lo sfondo.
Tutto in locale: nessuna foto lascia il computer. Uso: python tools/smash-volti.py [id ...]"""
import json, subprocess, sys
from pathlib import Path
import cv2, numpy as np

RADICE = Path(__file__).resolve().parent.parent
PERSONE = json.loads((RADICE / 'tools/smash-persone.json').read_text('utf8'))
LATO, METRI = 768, 0.2  # il quadrato copre 20 x 20 cm, centrato 2 cm sotto gli occhi
GIU = 0.02

def leggi(f):
    im = cv2.imdecode(np.fromfile(str(f), np.uint8), cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4:
        a = im[..., 3:].astype(np.float32) / 255
        return im[..., :3].astype(np.float32) / 255, a[..., 0]
    return im.astype(np.float32) / 255, np.ones(im.shape[:2], np.float32)

def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def esa(h): return np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32) / 255
def rampa(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def proietta(id_, v, k, cy):
    """Trova come è girata la testa nella foto (punti noti contro testa scolpita) e dice dove leggere ogni punto del viso."""
    z = np.frombuffer(subprocess.run(['node', str(RADICE / 'tools/smash-scolpisci.mjs'), 'quote', id_], capture_output=True, check=True).stdout, np.float32).reshape(256, 256)
    z = cv2.GaussianBlur(cv2.resize(z, (LATO, LATO), interpolation=cv2.INTER_CUBIC), (0, 0), 4)
    q = lambda p: (cy - p[1]) * k * v.get('stira', 1)
    G = (v['guance'][1] - v['guance'][0]) * k / 2
    noti = {'vicino': [-.0315, 0, 0], 'lontano': [.0315, 0, 0], 'naso': [0, q(v['naso']) + .0045, .027], 'bocca': [0, q(v['bocca']), .01], 'mento': [0, q([0, v['mento']]) + .004, -.002], 'orecchio': [-G - .004, -.012, -.088]}
    nomi = [n for n in noti if n in v['posa']]
    A, B = np.array([noti[n] for n in nomi]), np.array([v['posa'][n] for n in nomi], float)
    peso = np.array([.5 if n in ('orecchio', 'mento') else 1 for n in nomi])[:, None]
    def vedi(p, P): # imbardata, beccheggio, rollio, pixel per metro, centro
        (a, b, c), sc = p[:3], np.exp(p[3])
        Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); Rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
        Q = P @ (Rz @ Rx @ Ry).T
        return np.stack([Q[..., 0] * sc + p[4], p[5] - Q[..., 1] * sc], -1)
    p = np.array([.6, .1, 0, np.log(1 / k), B[:, 0].mean(), B[0, 1]])
    err = lambda p: np.concatenate([((vedi(p, A) - B) * peso).ravel(), p[1:3] * [3, 6]]) # la testa sta quasi dritta
    for _ in range(60):
        e = err(p); J = np.stack([(err(p + d) - e) / 1e-5 for d in np.eye(6) * 1e-5], 1)
        p = p - np.linalg.lstsq(J.T @ J + np.eye(6) * 1e-3, J.T @ e, rcond=None)[0]
    print(id_, 'girata di %.0f, chinata di %.0f gradi, errore %.1f px' % (*np.degrees(p[:2]), np.abs(vedi(p, A) - B).mean()))
    ys, xs = np.mgrid[0:LATO, 0:LATO]
    X, Y = -abs((xs / LATO - .5) * METRI), (.5 - ys / LATO) * METRI - GIU
    X = X - v.get('sguardo', 0) * np.exp(-((X + .0315) / .0075) ** 2 - (Y / .006) ** 2) # riporta l'iride al centro dell'occhio
    m = vedi(p, np.stack([X, Y, z], -1)).astype(np.float32)
    return m[..., 0], m[..., 1]

def disegnato(id_):
    """Volti senza foto: il Gatto Dorato e l'ombra mascherata che sta al posto delle carte segrete."""
    n = LATO * 2; P = lambda x, y: (int((x / METRI + .5) * n), int((.5 - (y + GIU) / METRI) * n)); mm = n / METRI / 1000
    def arco(im, c, r, a, b, col, s): cv2.ellipse(im, P(*c), (int(r[0] * mm), int(r[1] * mm)), 0, a, b, col, int(s * mm), cv2.LINE_AA)
    if id_ == 'gatto':
        im = np.full((n, n, 3), (58, 166, 224), np.uint8); im = np.clip(im + np.random.default_rng(3).normal(0, 9, (n, n, 1)), 0, 255).astype(np.uint8)
        for s in (-1, 1):
            arco(im, (s * .042, -.004), (22, 15), 195, 345, (18, 14, 20), 4.2); arco(im, (s * .0165, -.034), (17, 13), 15, 165, (30, 24, 190), 2.6)
            for k in range(3): cv2.line(im, P(s * .062, -.03 - k * .012), P(s * .092, -.024 - k * .017), (30, 24, 190), int(1.6 * mm), cv2.LINE_AA)
            cv2.circle(im, P(s * .06, -.045), int(9 * mm), (70, 110, 232), -1, cv2.LINE_AA)
        cv2.circle(im, P(0, -.022), int(6 * mm), (120, 215, 250), -1, cv2.LINE_AA)
    else:
        im = np.full((n, n, 3), (28, 21, 23), np.uint8)
        for y in np.arange(-.12, -.012, .0075): arco(im, (0, y), (90, 9), 20, 160, (40, 31, 34), 1.4)
        cv2.ellipse(im, P(0, .001), (int(60 * mm), int(13 * mm)), 0, 0, 360, (52, 62, 92), -1, cv2.LINE_AA)
        for s in (-1, 1):
            cv2.ellipse(im, P(s * .0315, 0), (int(12 * mm), int(5 * mm)), -s * 8, 0, 360, (255, 214, 226), -1, cv2.LINE_AA); cv2.circle(im, P(s * .0315, 0), int(4.4 * mm), (255, 92, 150), -1, cv2.LINE_AA)
            cv2.line(im, P(s * .012, .010), P(s * .05, .017), (22, 16, 18), int(5 * mm), cv2.LINE_AA)
    im = cv2.GaussianBlur(cv2.resize(im, (LATO, LATO), interpolation=cv2.INTER_AREA), (0, 0), .8)
    cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tofile(str(RADICE / f'smash/modelli/{id_}-volto.webp'))

def volto(id_):
    if not PERSONE[id_]['volto']['foto']: return disegnato(id_)
    p = PERSONE[id_]; v = p['volto']; o1, o2 = map(np.array, v['occhi'])
    k = .063 / (o2[0] - o1[0]); cx, cy = (o1 + o2) / 2
    im, al = leggi(RADICE / v['foto']); ks = k * v.get('stira', 1) # le carte dipinte hanno visi più corti del vero
    if v.get('specchia'): im, al = im[:, ::-1].copy(), al[:, ::-1].copy() # viso girato dall'altra parte
    px = METRI / LATO / k
    a, py = np.radians(v.get('giro', 0)), METRI / LATO / ks # testa inclinata: si legge la foto di traverso
    u, w0, c, s = -LATO / 2 * px, GIU / ks - LATO / 2 * py, np.cos(a), np.sin(a)
    M = np.float32([[c * px, -s * py, cx + c * u - s * w0], [s * px, c * py, cy + s * u + c * w0]])
    if 'posa' in v: # viso girato: la foto si riproietta sulla testa scolpita, e il lato nascosto si copia dall'altro
        mx, my = proietta(id_, v, k, cy)
        w = lambda a: cv2.remap(a, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    else: w = lambda a: cv2.warpAffine(a, M, (LATO, LATO), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    t, a = np.clip(w(im), 0, 1), w(al)
    if px < .4: # foto piccola: ammorbidisce i gradini dei pixel e riprende i contorni
        s = .32 / px
        t = cv2.bilateralFilter(cv2.GaussianBlur(t, (0, 0), s), 0, .1, s * 1.6)
        t = np.clip(t + (t - cv2.GaussianBlur(t, (0, 0), s * 2.2)) * 1.1, 0, 1)
    ys, xs = np.mgrid[0:LATO, 0:LATO].astype(np.float32)
    X = (xs / LATO - .5) * METRI; Y = (.5 - ys / LATO) * METRI - GIU
    q = lambda y: (cy - y) * ks
    mento, att, boc = q(v['mento']), q(v['attaccatura']), q(v['bocca'][1])
    G, J = (v['guance'][1] - v['guance'][0]) * k / 2, (v['mandibola'][1] - v['mandibola'][0]) * k / 2
    cxg = (sum(v['guance']) / 2 - cx) * k
    # mezza larghezza del viso a ogni quota
    larg = np.interp(-Y[:, 0], [-att, -.01, .02, -boc, -(boc + mento) / 2, -mento], [G * .74, G * .95, G * .95, J * .96, J * .74, J * .3])[:, None]
    dentro = np.minimum(np.minimum(larg * .93 - abs(X - cxg * .5), att - .004 - Y), Y - mento - .002)
    m = rampa(0, .007, dentro) * a
    L = lin(t).astype(np.float32)
    if v.get('tinta'): # carta tutta di un colore: si tiene solo il chiaroscuro e si ridà il colore alla pelle
        g = L.mean(2, keepdims=True); c = lin(esa(p['pelle'])); lab = np.exp(-(X / .021) ** 4 - ((Y - boc) / .009) ** 2)[..., None]
        L = L + (g * c / c.mean() * (1 + lab * [-.22, -.2, .08]) - L) * v['tinta']
    if v.get('occhi_spenti'): # bagliore disegnato negli occhi
        w = np.exp(-((abs(X) - .0315) / .017) ** 4 - (Y / .011) ** 4)[..., None]; L = L + (L.min(2, keepdims=True) * [.8, .9, 1.1] - L) * w
    L = L.astype(np.float32)
    # riempie fuori dal viso con i colori dei bordi, allargando a poco a poco
    pelle = lin(esa(p['pelle'])).astype(np.float32)
    guance = (abs(abs(X) - .034) < .011) & (abs(Y + .034) < .009) & (m > .9)
    media = np.median(L[guance], axis=0)
    L *= pelle / media
    # luce della foto: si toglie solo la parte larga e morbida
    morb = cv2.GaussianBlur(L * m[..., None], (0, 0), LATO * .085) / (cv2.GaussianBlur(m, (0, 0), LATO * .085)[..., None] + 1e-4)
    L *= np.clip(pelle / np.maximum(morb, .02), .55, 1.8) ** .6
    if v.get('contrasto'): # carta dipinta con ombre forti: si attenuano, le dà la luce del gioco
        b = cv2.GaussianBlur(L * m[..., None], (0, 0), 26) / (cv2.GaussianBlur(m, (0, 0), 26)[..., None] + 1e-4)
        L = b * (np.maximum(L, 1e-4) / np.maximum(b, 1e-3)) ** v['contrasto']; g = L.mean(2, keepdims=True)
        tono = g * pelle / pelle.mean(); L = tono + (L - tono) * v['contrasto'] ** 3
    if 'occhiali' in p: # la montatura si toglie dalla pelle: la mette lo scultore, in rilievo
        o = {'cx': .0335, 'cy': -.0025, 'largo': .0255, 'alto': .0175, 'tondo': .009} | {n: c for n, c in p['occhiali'].items() if n != 'colore'}
        d = np.hypot(np.maximum(abs(abs(X) - o['cx']) - o['largo'] + o['tondo'], 0), np.maximum(abs(Y - o['cy']) - o['alto'] + o['tondo'], 0)) - o['tondo']
        ponte = (abs(X) < o['cx'] - o['largo'] + .004) & (abs(Y - o['cy'] - o['alto'] * .45) < .009)
        g = L.mean(2); buio = g < cv2.GaussianBlur(g, (0, 0), 30) * .82
        via = cv2.dilate((((abs(d) < .0052) | ponte) & buio & (m > .2)).astype(np.uint8), np.ones((9, 9), np.uint8))
        L = lin(cv2.inpaint((srgb(L) * 255).astype(np.uint8), via, 9, cv2.INPAINT_TELEA) / 255).astype(np.float32)
    fuori, peso = L * m[..., None], m.copy()
    for s in (4, 9, 20, 45, 90, 180):
        b, c = cv2.GaussianBlur(L * m[..., None], (0, 0), s), cv2.GaussianBlur(m, (0, 0), s)
        manca = np.clip(1 - peso, 0, 1) * rampa(.02, .3, c)
        fuori += b / (c[..., None] + 1e-5) * manca[..., None]; peso += manca
    fuori += pelle * np.clip(1 - peso, 0, 1)[..., None]
    out = (srgb(fuori) * 255).round().astype(np.uint8)
    dest = RADICE / f'smash/modelli/{id_}-volto.webp'
    cv2.imencode('.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tofile(str(dest))
    print(id_, dest.stat().st_size // 1024, 'KB', 'px foto per mm %.2f' % (.001 / k))

if __name__ == '__main__':
    for i in sys.argv[1:] or [k for k in PERSONE if k != '_']: volto(i)
