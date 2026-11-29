#!/usr/bin/env python3
"""КиберЩит — проверка внутренних ссылок, якорей и ассетов статического сайта.

Запуск:  python3 scripts/check_links.py
Код возврата 0 — битых ссылок нет, 1 — найдены проблемы.
Внешние ссылки (http/https) не загружаются, а выводятся отдельным списком
для ручной проверки (официальные справочные ресурсы).
"""

from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urlparse, unquote

ROOT = Path(__file__).resolve().parent.parent
SITE_DIRS = [ROOT, ROOT / "modules"]
SKIP_DIRS = {".git", "node_modules", "docs", "scripts", "tests", "assets"}


class Collector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []   # (tag, attr, url)
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        for attr in ("href", "src"):
            if attr in a and a[attr] is not None:
                self.refs.append((tag, attr, a[attr]))


def collect(path: Path) -> Collector:
    c = Collector()
    c.feed(path.read_text(encoding="utf-8"))
    return c


def main() -> int:
    pages = sorted(
        p for d in SITE_DIRS if d.exists()
        for p in d.glob("*.html")
    )
    if not pages:
        print("HTML-страницы не найдены", file=sys.stderr)
        return 1

    parsed = {p: collect(p) for p in pages}
    broken = []
    external = set()
    checked = 0

    for page, data in parsed.items():
        for tag, attr, url in data.refs:
            url = url.strip()
            if not url or url.startswith(("mailto:", "tel:", "javascript:", "data:")):
                continue
            u = urlparse(url)
            if u.scheme in ("http", "https"):
                external.add(url)
                continue
            checked += 1
            if url.startswith("#") or url == "":
                # внутренний якорь текущей страницы
                frag = unquote(u.fragment)
                if frag and frag not in data.ids:
                    broken.append(f"{page.relative_to(ROOT)}: якорь #{frag} не найден")
                continue
            if url.startswith("/"):
                # корневые ссылки допустимы только в self-contained 404 (там их нет)
                target = ROOT / u.path.lstrip("/")
            else:
                target = (page.parent / unquote(u.path)).resolve()
            if not target.exists():
                broken.append(f"{page.relative_to(ROOT)}: {tag}[{attr}] -> {url} (файл не найден)")
                continue
            if u.fragment and target.suffix == ".html":
                target_ids = parsed.get(target) or collect(target)
                if unquote(u.fragment) not in target_ids.ids:
                    broken.append(f"{page.relative_to(ROOT)}: {url} (якорь не найден в {target.name})")

    print(f"Проверено страниц: {len(pages)}")
    print(f"Проверено внутренних ссылок/ассетов: {checked}")
    print(f"Внешних ссылок (ручная проверка): {len(external)}")
    for u in sorted(external):
        print(f"  external: {u}")
    if broken:
        print(f"\nБИТЫХ ССЫЛОК: {len(broken)}")
        for b in broken:
            print(f"  ✗ {b}")
        return 1
    print("\n✓ Битых внутренних ссылок, якорей и ассетов не найдено.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
