"""Puts the LUX look on every guide, blog post, the blog list, author pages and the about, contact and policy pages.

Run from the repo root: python3 .github/scripts/lux_look.py
Safe to run again: pages that already have the look are skipped. New posts from the blog bot get it
automatically (see .github/workflows/product-carousel.yml). Article text, links, search tags and web
addresses are not changed. The header and footer are copied from index.html.
"""
import html
import pathlib
import re
from datetime import date

V = "20261230d"
MARK = "lux-read.css"
UNSPLASH = "https://images.unsplash.com/photo-{}?w=1200&amp;h=630&amp;q=75&amp;auto=format&amp;fit=crop"
# Real photos for posts that had a logo card, a drawn graphic or another post's photo.
HERO = {
    "affordable-luxury-boat-rental-for-anniversary-celebration": ("1602688095289-8d4853bc65ce", "Yachts passing a wooded island on a clear day"),
    "how-much-does-it-cost-to-rent-a-yacht-in-miami": ("1782329644873-64661d5d6d29", "Miami skyline seen from the back of a moving boat"),
    "luxury-yacht-rental-bachelor-party": ("1523496922380-91d5afba98a3", "Yacht bow over clear turquoise water, seen from above"),
    "luxury-yacht-rental-cost-per-day": ("1552160757-52790c6f4faf", "White motor yacht leaving a wake on dark blue water"),
}
INFO = ("about.html", "contact.html", "privacy.html", "terms.html", "affiliate-disclosure.html")
LAYOUT_CSS = (":root{--text:", "--navy:#0a1628", ":root{--accent:#D4AF37", ".gv-meta{", ".hero-image {", "body{margin:0;font:17px")


def cut(s, a, b):
    i = s.index(a)
    return s[i:s.index(b, i) + len(b)]


home = pathlib.Path("index.html").read_text(encoding="utf-8")
FS_CSS = cut(home, '<style id="fs-footer-css">', "</style>")
HEADER = cut(home, '<header class="lx-top">', "</header>").replace('href="#', 'href="/#')
FOOTER = cut(home, "<footer>", "</footer>").replace('href="#', 'href="/#')
FORM_JS = cut(home, '<script id="w3f-handler">', "</script>")


def hero_figure(slug):
    pid, alt = HERO[slug]
    return ('<figure class="hero-image"><img src="%s" alt="%s" width="1200" height="630" loading="eager" '
            'fetchpriority="high" decoding="async"></figure>' % (UNSPLASH.format(pid), alt))


def first_photo(slug):
    if slug in HERO:
        return UNSPLASH.format(HERO[slug][0])
    p = pathlib.Path("blog/%s.html" % slug)
    if p.exists():
        m = re.search(r'<figure class="(?:hero-image|post-hero)[^"]*">.*?<img[^>]*?\ssrc="([^"]+)"', p.read_text(encoding="utf-8"), re.S)
        if m:
            return m.group(1).replace("https://luxurytravel.party/", "/")
    return "/images/blog/yacht-marina-sunset.webp"


def guide_list(main):
    """The blog list: newest guide first and large, each with its own photo."""
    art = re.search(r"<article[^>]*>(.*)</article>", main, re.S).group(1)
    head, rest = re.match(r"(.*?</h1>)(.*)", art, re.S).groups()
    top, items, tail = re.match(r"(.*?)<h2>All guides</h2>\s*<p>[^<]*</p>\s*<ul>(.*?)</ul>(.*)", rest, re.S).groups()
    paras, before = re.match(r"(.*?)(<h2>.*)", top, re.S).groups()
    first, others = re.match(r"\s*(<p>.*?</p>)(.*)", paras, re.S).groups()
    cards = []
    for n, m in enumerate(re.finditer(r'<li><a href="([^"]+)">(.*?)</a>(?:\s*<br\s*/?>\s*<span class="meta">([\d-]+)</span>)?\s*(.*?)</li>', items, re.S)):
        href, title, day, text = m.groups()
        d = date.fromisoformat(day) if day else None
        when = '<time datetime="%s">%s %d, %d</time>' % (day, d.strftime("%B"), d.day, d.year) if d else ""
        slug = href.rstrip("/").split("/")[-1].replace(".html", "")
        cards.append('<li><a href="%s"><img src="%s" alt="" width="1200" height="630" loading="%s" decoding="async"><b>%s</b>'
                     '%s<span>%s</span></a></li>'
                     % (href, first_photo(slug), "eager" if n == 0 else "lazy", title, when, text.strip()))
    if len(cards) != items.count("<li>"):
        raise ValueError("a guide in the list could not be read")
    return ('<main id="main"><article class="rd-list"><div class="rd-head rd-bare">%s%s</div><div class="rd-in"><ul class="rd-guides">%s</ul></div>'
            '<div class="rd-about"><div><div>%s</div><div>%s</div></div></div>%s</article></main>'
            % (head, first.replace("<p>", '<p class="intro">', 1), "\n".join(cards), others, before, tail))


def article(main, slug):
    open_tag = re.search(r"<article[^>]*>", main)
    inner = main[open_tag.end():main.rindex("</article>")]
    before = re.sub(r"^<main[^>]*>|<div class=\"wrap\">", "", main[:open_tag.start()]).strip()
    if slug in HERO:
        inner = re.sub(r'<figure class="hero-image[^"]*">.*?</figure>', lambda m: hero_figure(slug), inner, count=1, flags=re.S)
    # Drawn step graphics repeat the list beside them, so only the list stays.
    inner = re.sub(r'<figure class="gv-figure">\s*<svg.*?</figure>', "", inner, flags=re.S)
    if "<h1" in before:
        head, body = before, inner
    else:
        fig = re.search(r'<figure class="(?:hero-image|post-hero)', inner)
        end = fig.start() if fig else re.search(r"</h1>(\s*<p class=\"(?:byline|gv-meta)\".*?</p>)*", inner, re.S).end()
        head, body = before + inner[:end], inner[end:]
    bare = "" if re.match(r'\s*<figure class="(?:hero-image|post-hero)', body) else " rd-bare"
    plain = "" if 'class="toc"' in body else ' class="rd-plain"'
    return '<main id="main"><article%s><div class="rd-head%s">%s</div>%s</article></main>' % (plain, bare, head, body)


def info(main):
    """About, contact and policy pages: heading band, then the text."""
    inner = re.search(r"<article[^>]*>(.*)</article>", main, re.S).group(1)
    inner = re.sub(r'<p><a href="/">[^<]*Back home</a></p>', "", inner, count=1)
    head, body = re.match(r"\s*(<h1.*?</h1>)(.*)", inner, re.S).groups()
    return '<main id="main"><article class="rd-plain rd-info"><div class="rd-head rd-bare">%s</div>%s</article></main>' % (head, body)


def convert(path):
    s = path.read_text(encoding="utf-8")
    if MARK in s or 'http-equiv="refresh"' in s or "<main" not in s:
        return False
    slug = path.stem
    main = cut(s, "<main", "</main>")
    new = guide_list(main) if path.as_posix() == "blog/index.html" else info(main) if path.as_posix() in INFO else article(main, slug)
    a, z = s.index("<body"), s.index("</main>") + 7
    head, tail = s[:a], s[z:]
    head = re.sub(r"<style[^>]*>(.*?)</style>\s*", lambda m: "" if 'id="fs-footer-css"' in m.group(0) or any(k in m.group(1) for k in LAYOUT_CSS) else m.group(0), head, flags=re.S)
    links = ('<link rel="preload" href="/assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>\n%s\n'
             '<link rel="stylesheet" href="/assets/css/lux.css?v=20261230c"><link rel="stylesheet" href="/assets/css/lux-read.css?v=%s">\n' % (FS_CSS, V))
    head = head.replace("</head>", links + "</head>", 1)
    page = "/" + path.as_posix().replace("index.html", "").replace(".html", "")
    foot = FOOTER.replace('name="source_page" value="/"', 'name="source_page" value="%s"' % page)
    tail = re.sub(r"<footer.*?</footer>", "", tail, flags=re.S)
    tail = re.sub(r"(<!-- gs-powered-by -->\s*)?<div class=\"gs-powered-by\".*?</div>", "", tail, flags=re.S)
    tail = re.sub(r'<script id="w3f-handler">.*?</script>', "", tail, flags=re.S)
    store = re.search(r'\s*<div class="chambelli-store".*?</div>', tail, re.S)
    if store:
        tail = tail.replace(store.group(0), "", 1)
    out = (head + '<body class="rd">\n<a class="skip" href="#main">Skip to the article</a>\n' + HEADER + "\n" + new
           + (store.group(0) if store else "") + "\n" + foot + "\n" + FORM_JS + tail)
    path.write_text(out, encoding="utf-8")
    return True


if __name__ == "__main__":
    done = []
    pages = sorted(pathlib.Path("guides").glob("*.html")) + sorted(pathlib.Path("blog").glob("*.html")) + sorted(pathlib.Path("author").glob("*/index.html")) + [pathlib.Path(p) for p in INFO]
    for p in pages:
        try:
            if convert(p):
                done.append(p.as_posix())
        except Exception as e:  # leave a page it cannot read exactly as it was
            print("::warning::left as it was:", p, "-", e)
    print("pages given the LUX look:", len(done))
