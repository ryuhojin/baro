#!/usr/bin/env python3
"""Build the self-contained BARO catalog from the same files as the hosted site."""

import argparse
import base64
import json
import mimetypes
import os
from pathlib import Path
import re
import stat
import tempfile
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
CSS_URL = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)""", re.IGNORECASE)
SCRIPT_TAG = re.compile(r"<script\b[^>]*>\s*</script\s*>", re.IGNORECASE)
MAX_SAFE_ROW = 2**53 - 1
LIST_FIELDS = {"row", "brand", "name", "koName", "storePick", "status"}


def attribute(tag, name):
    match = re.search(rf"""\s{re.escape(name)}\s*=\s*(?:"([^"]*)"|'([^']*)')""", tag, re.IGNORECASE)
    return next((part for part in match.groups() if part is not None), "") if match else ""


def local_path(reference, folder):
    url = urlsplit(reference)
    if url.scheme or url.netloc or url.path.startswith("/") or not url.path:
        raise ValueError(f"Expected a local file under dist, got {reference!r}")
    path = (folder / unquote(url.path)).resolve()
    try:
        path.relative_to(DIST)
    except ValueError as error:
        raise ValueError(f"File is outside dist: {reference!r}") from error
    if not path.is_file():
        raise ValueError(f"File declared by the catalog is missing: {path.relative_to(DIST)}")
    return path


def asset_url(reference, folder=DIST):
    if reference.startswith(("data:", "#")):
        return reference
    path = local_path(reference, folder)
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    payload = base64.b64encode(path.read_bytes()).decode("ascii")
    fragment = urlsplit(reference).fragment
    return f"data:{mime};base64,{payload}" + (f"#{fragment}" if fragment else "")


def json_for_html(value):
    # '<' also covers mixed-case closing tags and the HTML script comment syntax.
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    ).replace("\u2028", r"\u2028").replace("\u2029", r"\u2029")


def inline_styles(reference):
    path = local_path(reference, DIST)

    def replace_url(match):
        url = next(value for value in match.groups() if value is not None)
        return f'url("{asset_url(url, path.parent)}")'

    css = CSS_URL.sub(replace_url, path.read_text(encoding="utf-8"))
    if re.search(r"</style\b", css, re.IGNORECASE):
        raise ValueError(f"Unexpected closing style tag in {reference}")
    return "<style>\n" + css + "\n</style>"


def read_json(filename):
    def reject_constant(value):
        raise ValueError(f"Invalid JSON constant {value}")

    path = DIST / "data" / filename
    try:
        return json.loads(path.read_text(encoding="utf-8"), parse_constant=reject_constant)
    except ValueError as error:
        raise ValueError(f"Invalid dist/data/{filename}: {error}") from error


def read_catalog():
    items = read_json("cigars.json")
    if not isinstance(items, list):
        raise ValueError("dist/data/cigars.json must be an array of cigar objects")
    listed_ids = set()
    visible_items = {}
    for index, item in enumerate(items):
        where = f"dist/data/cigars.json entry {index + 1}"
        if not isinstance(item, dict):
            raise ValueError(f"{where} must be an object")
        row = item.get("row")
        if type(row) not in (int, float) or not 1 <= row <= MAX_SAFE_ROW or int(row) != row:
            raise ValueError(f"{where} needs a positive, JavaScript-safe integer row")
        key = str(int(row))
        if key in listed_ids:
            raise ValueError(f"{where} repeats row {key}")
        if any(not isinstance(item.get(field), str) or not item[field].strip() for field in ("brand", "name")):
            raise ValueError(f"{where} needs a nonblank brand and name")
        if "koName" in item and not isinstance(item["koName"], str):
            raise ValueError(f"{where} needs a string koName when provided")
        if "storePick" in item and not isinstance(item["storePick"], bool):
            raise ValueError(f"{where} needs a boolean storePick when provided")
        status = item.get("status", "입고")
        if status not in ("입고", "품절", "삭제"):
            raise ValueError(f"{where} status must be 입고, 품절 or 삭제")
        listed_ids.add(key)
        if status != "삭제":
            visible_items[key] = item

    source_details = read_json("cigar-details.json")
    if not isinstance(source_details, dict):
        raise ValueError("dist/data/cigar-details.json must be an object keyed by row")
    details = {}
    for key, detail in source_details.items():
        if not re.fullmatch(r"[1-9][0-9]*", key) or len(key) > 16 or int(key) > MAX_SAFE_ROW:
            raise ValueError(f"Invalid row key in dist/data/cigar-details.json: {key!r}")
        if key not in visible_items:
            continue
        where = f"dist/data/cigar-details.json row {key}"
        if not isinstance(detail, dict):
            raise ValueError(f"{where} must be an object")
        misplaced = LIST_FIELDS.intersection(detail)
        if misplaced:
            fields = ", ".join(sorted(misplaced))
            raise ValueError(f"Move {fields} from {where} to dist/data/cigars.json")
        details[key] = detail
    return list(visible_items.values()), details


def build():
    items, details = read_catalog()

    images = {"mark.svg"}
    for row, detail in details.items():
        image = detail.get("image")
        if image is None or image == "":
            continue
        if not isinstance(image, str):
            raise ValueError(f"Expected an image path in dist/data/cigar-details.json row {row}")
        images.add(image)
    assets = {image: asset_url(image) for image in sorted(images)}
    html = (DIST / "index.html").read_text(encoding="utf-8")
    scripts = []

    def replace_link(match):
        tag = match.group()
        href = attribute(tag, "href")
        rel = attribute(tag, "rel").lower().split()
        if "stylesheet" in rel:
            return inline_styles(href)
        if "icon" in rel and href and not href.startswith("data:"):
            return tag.replace(href, asset_url(href), 1)
        return tag

    def collect_script(match):
        tag = match.group()
        src = attribute(tag, "src")
        if not src:
            return tag
        js = local_path(src, DIST).read_text(encoding="utf-8")
        # Classic deferred scripts run in declaration order after the DOM exists.
        scripts.append("<script>\n" + re.sub(r"</script", r"<\\/script", js, flags=re.IGNORECASE) + "\n</script>")
        return ""

    def embed_image(match):
        tag = match.group()
        src = attribute(tag, "src")
        return tag.replace(src, asset_url(src), 1) if src and not src.startswith("data:") else tag

    html = re.sub(r"<link\b[^>]*>", replace_link, html, flags=re.IGNORECASE)
    html = SCRIPT_TAG.sub(collect_script, html)
    html = re.sub(r"<img\b[^>]*>", embed_image, html, flags=re.IGNORECASE)
    if not all(end in html for end in ("</head>", "</body>")):
        raise ValueError("The page template must have a closing head and body")

    license_text = (DIST / "fonts" / "Pretendard-OFL.txt").read_text(encoding="utf-8")
    html = html.replace("</head>", "<style>/*!\n" + license_text + "\n*/</style>\n</head>", 1)
    boot = [
        '<script type="application/json" id="catalog-json">' + json_for_html(items) + "</script>",
        '<script type="application/json" id="cigar-details-json">' + json_for_html(details) + "</script>",
        "<script>window.assetImages=" + json_for_html(assets) + ";</script>",
        *scripts,
    ]
    return html.replace("</body>", "\n".join(boot) + "\n</body>", 1)


def write_atomic(output, html):
    output.parent.mkdir(parents=True, exist_ok=True)
    mode = stat.S_IMODE(output.stat().st_mode) if output.exists() else 0o644
    temporary = tempfile.NamedTemporaryFile(dir=output.parent, prefix=".baro-", delete=False)
    path = Path(temporary.name)
    try:
        with temporary:
            temporary.write(html.encode("utf-8"))
            temporary.flush()
            os.fsync(temporary.fileno())
        os.chmod(path, mode)
        os.replace(path, output)
    finally:
        path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "BARO-CIGAR-LIST.html", help="Output HTML path")
    args = parser.parse_args()
    try:
        write_atomic(args.output, build())
    except (OSError, ValueError) as error:
        parser.exit(1, f"Offline build failed: {error}\n")
    print(f"Built {args.output} ({args.output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
