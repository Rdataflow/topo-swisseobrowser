#!/usr/bin/env python3
"""Search engine files of the production site (README, Search engines).

Usage: python3 tools/seo.py <site dir> <official address>

 1. Points the canonical link of the page and the help page, and the addresses in the structured data (JSON-LD)
    of the page, at the official address. They are committed with the integration address, so a local copy and the
    integration site (noindex) stay harmless.
 2. Writes robots.txt and sitemap.xml at the root of the site.

Only the production deploy runs it: the integration site is a project page (served under /topo-swisseobrowser/),
where a robots.txt would not be read, and it carries a noindex tag instead (pages.yml).
The official address is not PROD_URL on purpose: PROD_URL can still be the CloudFront domain, and a canonical
address on a second host would split the ranking of the page.
"""
import datetime
import pathlib
import re
import sys

INT = "https://swisstopo.github.io/topo-swisseobrowser"


def main(site, base):
    site = pathlib.Path(site)
    base = base.rstrip("/")
    for name in ("index.html", "docs/index.html"):
        f = site / name
        s = f.read_text(encoding="utf8")
        out, n = re.subn(r'(<link rel="canonical" href=")' + re.escape(INT) + r'([^"]*")', r"\g<1>" + base + r"\2", s)
        if n != 1:
            sys.exit(f"::error::{f} has no canonical link with the integration address")
        if name == "index.html":
            m = re.search(r'<script type="application/ld\+json">(.*?)</script>', out, re.S)
            if not m or INT not in m.group(1):
                sys.exit(f"::error::{f} has no structured data with the integration address")
            out = out.replace(m.group(0), m.group(0).replace(INT, base))
        f.write_text(out, encoding="utf8", newline="\n")

    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    (site / "robots.txt").write_text(
        "User-agent: *\nAllow: /\n\nSitemap: " + base + "/sitemap.xml\n", encoding="utf8", newline="\n")
    urls = [base + "/", base + "/docs/index.html"]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        xml.append("  <url><loc>" + u + "</loc><lastmod>" + today + "</lastmod></url>")
    xml.append("</urlset>")
    (site / "sitemap.xml").write_text("\n".join(xml) + "\n", encoding="utf8", newline="\n")
    print("search engine files written for " + base)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
