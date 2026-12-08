#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Actualiza las cifras de suscriptores de la web con datos reales de la
YouTube Data API v3. Se ejecuta a diario con GitHub Actions.

- Lee YT_API_KEY del entorno (secreto del repositorio, nunca en el codigo).
- Guarda stats.json. Si un canal baja respecto al valor guardado, se conserva
  el valor mayor (la web no muestra bajadas) y se anota en "bajadas".
- Reescribe las cifras en el HTML (ES y EN) a partir de stats.json.
"""
import json, math, os, re, sys, urllib.request, urllib.parse
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATS = os.path.join(RAIZ, "stats.json")

# slug de ficha -> handle del canal principal. MagaGames no muestra cifra de subs.
CREADORES = {
    "xturbo": "xTurbo_",
    "dagar": "dagar-minecraft",
    "arsel": "ARSEEL",
    "danomc": "DanoMC",
    "marzy": "TheMarZy",
    "mateo": "mateo.ferruz",
}
EXTRA = {"magagames": "MagaGamesMc", "dagar-roblox": "Dagar-Roblox"}  # solo para el total / canal secundario


def api(handle, key):
    q = urllib.parse.urlencode({"part": "statistics", "forHandle": "@" + handle, "key": key})
    with urllib.request.urlopen("https://www.googleapis.com/youtube/v3/channels?" + q, timeout=30) as r:
        d = json.load(r)
    items = d.get("items") or []
    if not items:
        raise RuntimeError("sin datos para @" + handle)
    st = items[0]["statistics"]
    if st.get("hiddenSubscriberCount"):
        raise RuntimeError("suscriptores ocultos en @" + handle)
    return int(st["subscriberCount"])


def fmt(n, en):
    """Un decimal, truncado (como hace YouTube). 7450000 -> 7,4M / 7.4M. Bajo 1M: 63K."""
    if n >= 1_000_000:
        v = math.floor(n / 100_000) / 10
        s = f"{v:.1f}"
        suf = "M"
    else:
        v = math.floor(n / 100) / 10
        s = f"{v:.1f}" if v < 100 else str(int(v))
        suf = "K"
    if s.endswith(".0"):
        s = s[:-2]
    return (s if en else s.replace(".", ",")) + suf


def main():
    key = os.environ.get("YT_API_KEY", "").strip()
    if not key:
        sys.exit("Falta YT_API_KEY")
    prev = {}
    if os.path.exists(STATS):
        prev = json.load(open(STATS, encoding="utf-8")).get("canales", {})
    canales, bajadas = {}, []
    for slug, handle in {**CREADORES, **EXTRA}.items():
        actual = api(handle, key)  # si falla algo, el script aborta y no toca nada
        antes = prev.get(slug, {}).get("subs", 0)
        if actual < antes:
            bajadas.append({"canal": slug, "api": actual, "mostrado": antes})
        canales[slug] = {"handle": handle, "subs": max(actual, antes), "subs_api": actual}
    total = sum(c["subs"] for c in canales.values() if c["handle"] not in ("Dagar-Roblox",))
    out = {
        "actualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "fuente": "YouTube Data API v3",
        "total_subs": total,
        "canales": canales,
        "bajadas": bajadas,
    }
    json.dump(out, open(STATS, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    open(STATS, "a").write("\n")
    patch_html(out)
    for b in bajadas:
        print("BAJADA no mostrada:", b)


def sub(pat, repl, txt, flags=re.S):
    return re.sub(pat, repl, txt, flags=flags)


def patch_html(st):
    c = st["canales"]
    total_m = math.floor(st["total_subs"] / 1_000_000)
    prosa_es = max(5, (total_m // 5) * 5)
    files = []
    for base, en in (("", False), ("en/", True)):
        for f in ("index.html", "creadores.html", "agencia.html", "marcas.html", "soy-creador.html", "contacto.html"):
            files.append((base + f, en, None))
        for slug in CREADORES:
            files.append((f"{base}creadores/{slug}.html", en, slug))
    for rel, en, ficha in files:
        p = os.path.join(RAIZ, rel)
        if not os.path.exists(p):
            continue
        t0 = t = open(p, encoding="utf-8").read()
        # tarjetas del roster (index y listado)
        for slug in CREADORES:
            n = fmt(c[slug]["subs"], en)
            t = sub(r'(<a class="carta[^"]*"[^>]*href="[^"]*creadores/%s">(?:(?!</a>).)*?<span class="carta-subs">)[^<]*(<small>)' % slug, r"\g<1>%s\g<2>" % n, t)
        # ficha: primer dato (suscriptores) y canal principal
        if ficha:
            n = fmt(c[ficha]["subs"], en)
            t = sub(r'(<div class="dato"><b>)[^<]*(</b><span>(?:suscriptores|subscribers|YouTube subscribers))', r"\g<1>%s\g<2>" % n, t, 0)
            h = re.escape(CREADORES[ficha])
            t = sub(r'(href="https://www\.youtube\.com/@%s"[^>]*><span>[^<]*</span><span class="canal-sub">)[^<]*?( &#8599;)' % h, r"\g<1>%s\g<2>" % n, t)
            if ficha == "dagar":
                nr = fmt(c["dagar-roblox"]["subs"], en)
                t = sub(r'(<div class="dato"><b>)[^<]*(</b><span>(?:en su canal de Roblox|on his Roblox channel))', r"\g<1>%s\g<2>" % nr, t, 0)
                t = sub(r'(href="https://www\.youtube\.com/@Dagar-Roblox"[^>]*><span>[^<]*</span><span class="canal-sub">)[^<]*?( &#8599;)', r"\g<1>%s\g<2>" % nr, t)
        # marcador del roster y frases con el total
        t = sub(r'data-fin="\d+"( data-prefijo="\+" data-sufijo="M">)\+\d+M(</span><span class="des">(?:suscriptores en el roster|subscribers across the roster))',
                r'data-fin="%d"\g<1>+%dM\g<2>' % (total_m, total_m), t)
        t = sub(r"más de \d+ millones de suscriptores", "más de %d millones de suscriptores" % prosa_es, t)
        t = sub(r"over \d+ million (combined )?subscribers", lambda m: "over %d million %ssubscribers" % (prosa_es, m.group(1) or ""), t)
        if t != t0:
            open(p, "w", encoding="utf-8").write(t)
            print("actualizado", rel)


if __name__ == "__main__":
    main()
