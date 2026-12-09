"""One-off: convert the Pelican posts in ../content/posts to Astro content files.

Pelican metadata becomes YAML front matter, and the Jinja macros become plain HTML:
- img_figure(src, caption, alt) -> <figure>
- lightbox(src, caption, id, text) -> a link to the photo

Run from site/: python3 scripts/convert_pelican_posts.py
"""

import html
import json
import re
from pathlib import Path

SRC = Path("../content/posts")
DEST = Path("src/content/posts")

KWARG = re.compile(r"""(\w+)\s*=\s*(['"])(.*?)\2""", re.S)


def kwargs(call: str) -> dict[str, str]:
    return {k: v for k, _, v in KWARG.findall(call)}


def figure(match: re.Match) -> str:
    a = kwargs(match.group(1))
    alt = html.escape(a.get("alt", a.get("caption", "")), quote=True)
    caption = html.escape(a.get("caption", ""))
    return (
        f'<figure>\n<a href="{a["src"]}"><img src="{a["src"]}" alt="{alt}" loading="lazy"></a>\n'
        f"<figcaption>{caption}</figcaption>\n</figure>"
    )


def photo_link(match: re.Match) -> str:
    a = kwargs(match.group(1))
    title = html.escape(a.get("caption", ""), quote=True)
    return f'<a href="{a["src"]}" class="photo-link" title="{title}">{a["text"]}</a>'


def convert(path: Path) -> str:
    head, body = path.read_text().split("\n\n", 1)
    meta = dict(line.split(": ", 1) for line in head.splitlines())
    body = re.sub(r"\{%\s*from .*?%\}\n?", "", body)
    body = re.sub(r"\{\{\s*img_figure\((.*?)\)\s*\}\}", figure, body, flags=re.S)
    body = re.sub(r"\{\{\s*lightbox\((.*?)\)\s*\}\}", photo_link, body, flags=re.S)
    body = body.replace('class="fst-italic text-muted"', 'class="post-note"')
    assert "{{" not in body and "{%" not in body, f"unconverted macro in {path}"
    front = {
        "title": meta["Title"],
        "date": meta["Date"].split(" ")[0],
        "summary": meta["Summary"],
        "banner": meta.get("Banner"),
        "draft": meta.get("Status", "published") != "published",
    }
    lines = ["---"] + [f"{k}: {json.dumps(v)}" for k, v in front.items() if v is not None] + ["---", ""]
    return "\n".join(lines) + body.lstrip()


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for path in sorted(SRC.glob("*.md")):
        (DEST / path.name).write_text(convert(path))
        print("converted", path.name)


if __name__ == "__main__":
    main()
