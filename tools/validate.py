#!/usr/bin/env python3
"""Validate and repair a Katha Mitra story. Usage: python3 tools/validate.py story.json [--fix]
Also imported by server.py (repair_story)."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORLDS = {"void", "cell", "nucleus", "blood", "body", "tissue", "leaf", "garden", "pond", "lab", "study", "map", "space", "ocean", "soil", "clinic"}
VERBS = {"to", "set", "show", "hide", "move", "size", "spin", "label", "glow", "pulse", "burst", "sfx", "flash", "shake", "text", "focus"}


def known_types():
    try:
        md = (ROOT / "skill/reference/actors.md").read_text()
    except OSError:
        return None
    names = set(re.findall(r"^### (\w+)", md, re.M))
    al = md.split("## Aliases", 1)
    if len(al) > 1:
        names |= set(re.findall(r"(\w+)→", al[1]))
    return names


def parse_loose(txt):
    """Pull the JSON object out of model output and fix the usual slips."""
    txt = txt.strip()
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", txt, re.S)
    if m:
        txt = m.group(1)
    else:
        a, b = txt.find("{"), txt.rfind("}")
        if a >= 0 and b > a:
            txt = txt[a:b + 1]
    txt = re.sub(r"([:\[,]\s*)(-?)\.(\d)", r"\1\g<2>0.\3", txt)   # .5 -> 0.5
    txt = re.sub(r",\s*([}\]])", r"\1", txt)                     # trailing commas
    return json.loads(txt)


def repair_story(s):
    """Fix what can be fixed in place; return list of warnings."""
    warn = []
    types = known_types()
    s.setdefault("title", "Untitled film")
    s["id"] = re.sub(r"[^a-z0-9-]+", "-", str(s.get("id") or s["title"]).lower()).strip("-")[:60] or "film"
    scenes = s.get("scenes") or []
    if not scenes:
        raise ValueError("film has no scenes")
    for i, sc in enumerate(scenes, 1):
        if sc.get("world") not in WORLDS:
            if sc.get("world"):
                warn.append(f"scene {i}: unknown world {sc.get('world')!r} → void")
            sc["world"] = "void"
        ids = set()
        for a in sc.get("actors") or []:
            a.setdefault("id", a.get("type", "a"))
            ids.add(a["id"])
            if types and a.get("type") not in types:
                warn.append(f"scene {i}: unknown actor type {a.get('type')!r} (will show as a card)")
        sc.setdefault("beats", [{"h": sc.get("hud", ""), "p": ""}])
        for b in sc["beats"]:
            keep = []
            for d in b.get("do") or []:
                tgt = str(d.get("on", "")).split(".")[0]
                if d.get("a") not in VERBS:
                    warn.append(f"scene {i}: dropped unknown action {d.get('a')!r}")
                elif tgt and tgt not in ids and d.get("a") not in ("sfx", "flash", "shake"):
                    warn.append(f"scene {i}: dropped action on missing actor {tgt!r}")
                else:
                    keep.append(d)
            if "do" in b:
                b["do"] = keep
        it = sc.get("interact")
        if it and it.get("on") and str(it["on"]).split(".")[0] not in ids:
            warn.append(f"scene {i}: dropped interaction on missing actor {it['on']!r}")
            sc.pop("interact")
    q = []
    for j, x in enumerate(s.get("quiz") or [], 1):
        n = 4 if "assertion" in x else len(x.get("options") or [])
        if not isinstance(x.get("answer"), int) or not (0 <= x["answer"] < max(n, 1)):
            warn.append(f"quiz {j}: bad answer index, dropped")
            continue
        q.append(x)
    s["quiz"] = q
    return warn


if __name__ == "__main__":
    p = Path(sys.argv[1])
    try:
        s = parse_loose(p.read_text())
    except Exception as e:
        print("NOT VALID JSON:", e); sys.exit(1)
    try:
        w = repair_story(s)
    except ValueError as e:
        print("BROKEN:", e); sys.exit(1)
    print("\n".join(w) if w else "OK: no problems")
    print(f"{len(s['scenes'])} scenes, {sum(len(x.get('beats', [])) for x in s['scenes'])} beats, {len(s['quiz'])} quiz questions")
    if "--fix" in sys.argv:
        p.write_text(json.dumps(s, ensure_ascii=False, indent=1)); print("written")
