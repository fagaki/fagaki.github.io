#!/usr/bin/env python3
"""Check that every recipe exists in every site language and lines up with its original."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RECIPES = ROOT / "_recipes"


def parse(path):
    text = path.read_text(encoding="utf-8")
    _, front, body = text.split("---", 2)
    tags = re.search(r"^tags:\s*\[(.*)\]", front, re.M)
    origin = re.search(r"^translated_from:\s*(\S+)", front, re.M)
    ingredients = re.findall(r"^  - (.+)$", front, re.M)
    steps = re.findall(r"^\d+\. (.+)$", body, re.M)
    return {
        "tags": len(tags.group(1).split(",")) if tags else 0,
        "origin": origin.group(1) if origin else None,
        "ingredients": ingredients,
        "steps": steps,
        "has_title": bool(re.search(r"^title:\s*\S", front, re.M)),
        "has_author": bool(re.search(r"^author:\s*\S", front, re.M)),
    }


def main():
    codes = re.findall(
        r"^- code:\s*(\S+)", (ROOT / "_data/languages.yml").read_text(encoding="utf-8"), re.M
    )
    names = sorted({p.stem for p in RECIPES.glob("*/*.md")})
    errors = []
    for name in names:
        files = {c: RECIPES / c / f"{name}.md" for c in codes}
        parsed = {}
        for code, path in files.items():
            if not path.exists():
                errors.append(f"{name}: missing in {code}")
                continue
            try:
                parsed[code] = parse(path)
            except ValueError:
                errors.append(f"{name} [{code}]: front matter not found")
        originals = [c for c, r in parsed.items() if r["origin"] is None]
        if len(originals) != 1:
            errors.append(f"{name}: expected one original, found {originals}")
            continue
        src = parsed[originals[0]]
        for code, r in parsed.items():
            where = f"{name} [{code}]"
            if not (r["has_title"] and r["has_author"]):
                errors.append(f"{where}: title or author missing")
            if r["origin"] not in (None, originals[0]):
                errors.append(f"{where}: translated_from is {r['origin']}, original is {originals[0]}")
            for key in ("ingredients", "steps"):
                if len(r[key]) != len(src[key]):
                    errors.append(f"{where}: {len(r[key])} {key}, original has {len(src[key])}")
            if r["tags"] != src["tags"]:
                errors.append(f"{where}: {r['tags']} tags, original has {src['tags']}")
            if code == "fa" and any(re.search(r"[0-9]", s) for s in r["ingredients"] + r["steps"]):
                errors.append(f"{where}: ASCII digits in Farsi text")
    print(f"{len(names)} recipes, {len(codes)} languages, {len(errors)} problems")
    for e in errors:
        print(" -", e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
