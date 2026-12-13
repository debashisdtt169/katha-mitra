#!/usr/bin/env python3
"""Katha Mitra — story-format 3D films for NCERT biology (NEET) and history of science.
Serves the app on http://localhost:3930 and turns any typed topic into a new film by running
headless Claude Code (`claude -p`) on the user's own Claude subscription. No API key."""
import glob, json, os, re, subprocess, sys, threading, time, uuid, base64
from datetime import datetime
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, unquote

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "tools"))
from validate import parse_loose, repair_story  # noqa: E402

PORT = int(os.environ.get("KATHA_PORT", "3930"))
BUILTIN, MINE, THUMBS, WORK = ROOT / "stories/builtin", ROOT / "stories/mine", ROOT / "stories/thumbs", ROOT / "work"
for d in (MINE, THUMBS, WORK):
    d.mkdir(parents=True, exist_ok=True)
MODELS = {"fast": "claude-sonnet-5-5", "best": "claude-opus-5-5"}


def find_claude():
    cands = glob.glob(os.path.expanduser("~/.nvm/versions/node/*/bin/claude")) + [
        "/opt/homebrew/bin/claude", "/usr/local/bin/claude", os.path.expanduser("~/.local/bin/claude"),
        os.path.expanduser("~/.claude/local/claude")]
    best, best_v = None, ()
    for c in cands:
        if not os.path.exists(c):
            continue
        try:
            out = subprocess.run([c, "--version"], capture_output=True, text=True, timeout=20).stdout
            v = tuple(int(x) for x in re.findall(r"(\d+)\.(\d+)\.(\d+)", out)[0])
        except Exception:
            continue
        if v > best_v:
            best, best_v = c, v
    return best


CLAUDE = find_claude()


def system_prompt():
    skill = (ROOT / "skill/SKILL.md").read_text().split("---", 2)[-1]
    actors = (ROOT / "skill/reference/actors.md").read_text()
    example = (BUILTIN / "heart-circulation.json").read_text()
    return ("You are the film writer inside Katha Mitra, an app that plays story-format interactive 3D films for "
            "Indian NEET students (NCERT Biology Class 11 and 12) and history of science. You write ONE film as JSON.\n\n"
            + skill + "\n\n# Actor catalogue\n" + actors + "\n\n# Example film (for format and tone; do not copy its content)\n"
            + example + "\n\n# Output\nReply with the film JSON only: one JSON object, no prose before or after, no code fences.")


def meta(p, kind):
    try:
        s = json.loads(p.read_text())
    except Exception:
        return None
    return {"id": p.stem, "kind": kind, "title": s.get("title"), "titleEm": s.get("titleEm"), "kicker": s.get("kicker"),
            "pitch": s.get("pitch"), "class": s.get("class"), "chapter": s.get("chapter"), "topic": s.get("topic"),
            "scenes": len(s.get("scenes") or []), "quiz": len(s.get("quiz") or []), "created": s.get("created"),
            "thumb": f"/stories/thumbs/{p.stem}.jpg" if (THUMBS / f"{p.stem}.jpg").exists() else None}


def library():
    films = sorted([m for p in BUILTIN.glob("*.json") if (m := meta(p, "builtin"))], key=lambda m: (m["class"] or 99, m["chapter"] or 99))
    mine = [m for p in sorted(MINE.glob("*.json"), key=lambda p: -p.stat().st_mtime) if (m := meta(p, "mine"))]
    return {"syllabus": json.loads((ROOT / "stories/syllabus.json").read_text()), "films": films, "mine": mine,
            "claude": bool(CLAUDE), "jobs": [public_job(j) for j in JOBS.values() if j["state"] == "running"]}


def story_path(sid):
    sid = re.sub(r"[^a-z0-9-]", "", sid.lower())
    for d in (MINE, BUILTIN):
        if (d / f"{sid}.json").exists():
            return d / f"{sid}.json"
    return None


# ---------------- generation jobs ----------------
JOBS = {}


def public_job(j):
    return {k: j[k] for k in ("id", "topic", "state", "stage", "pct", "error", "story", "warnings", "started")}


def run_claude(job, prompt, model):
    cmd = [CLAUDE, "-p", prompt, "--model", model, "--output-format", "stream-json", "--verbose",
           "--include-partial-messages", "--tools", "", "--disable-slash-commands", "--no-session-persistence",
           "--system-prompt", system_prompt()]
    env = dict(os.environ)
    env["PATH"] = os.path.dirname(CLAUDE) + ":" + env.get("PATH", "/usr/bin:/bin")
    p = subprocess.Popen(cmd, cwd=WORK, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env)
    job["proc"] = p
    final, text, deadline = None, "", time.time() + 1200
    for line in p.stdout:
        if time.time() > deadline:
            p.kill()
            raise RuntimeError("Claude took more than 20 minutes. Try again, or pick the faster model.")
        try:
            ev = json.loads(line)
        except Exception:
            continue
        if ev.get("type") == "stream_event":
            d = ev.get("event", {}).get("delta", {})
            if d.get("type") == "text_delta":
                text += d.get("text", "")
                n = text.count('"hud"')
                job["stage"] = f"Writing scene {max(n, 1)}" if '"quiz"' not in text else "Writing the NEET questions"
                job["pct"] = min(95, 8 + len(text) / 160)
            elif d.get("type") == "thinking_delta":
                job["stage"] = "Planning the story"
        elif ev.get("type") == "result":
            final = ev
    p.wait()
    if job.get("cancelled"):
        raise RuntimeError("Cancelled.")
    if not final:
        err = (p.stderr.read() or "")[-400:]
        raise RuntimeError("Claude gave no answer. " + (err or "Is Claude Code signed in? Run `claude` once in Terminal."))
    out = str(final.get("result") or "")
    if final.get("is_error") or re.search(r"hit your .*limit|usage limit|rate limit", out, re.I):
        raise RuntimeError("Claude could not finish: " + (out or str(final.get("subtype")))[:300])
    return out or text


def generate(job):
    try:
        if not CLAUDE:
            raise RuntimeError("Claude Code is not installed or not found. Install it and sign in with `claude` in Terminal.")
        t = job["topic"]
        ctx = f" It belongs to NCERT Biology Class {job['cls']}" + (f", Chapter {job['chapter']} ({job['chapterTitle']})" if job.get("chapter") else "") + "." if job.get("cls") else ""
        prompt = (f"Write a Katha Mitra film about: {t}.{ctx}\n"
                  + (f"Extra wishes from the teacher: {job['notes']}\n" if job.get("notes") else "")
                  + "Make it a story (open with the discovery or a vivid moment if there is real history), 4–7 scenes, "
                    "3D actors from the catalogue in every scene, at least two interactions, NCERT-accurate facts and "
                    "4 NEET-style quiz questions of mixed types. JSON only.")
        job["stage"] = "Asking Claude to write the film"
        raw = run_claude(job, prompt, MODELS.get(job.get("model"), MODELS["fast"]))
        try:
            s = parse_loose(raw)
        except Exception as e:
            job["stage"], job["pct"] = "Fixing the film file", 90
            raw = run_claude(job, "This Katha Mitra film JSON does not parse (" + str(e)[:200] + "). Return the corrected "
                             "complete JSON only.\n\n" + raw[:60000], MODELS["fast"])
            s = parse_loose(raw)
        job["warnings"] = repair_story(s)
        base, n = s["id"], 2
        while (BUILTIN / f"{s['id']}.json").exists() or (MINE / f"{s['id']}.json").exists():
            s["id"] = f"{base}-{n}"; n += 1
        s["topic"], s["created"] = t, datetime.now().isoformat(timespec="minutes")
        s.setdefault("class", job.get("cls"))
        (MINE / f"{s['id']}.json").write_text(json.dumps(s, ensure_ascii=False, indent=1))
        try:  # build every 3D model headlessly; failures fall back to cards, so report them as warnings
            node = os.path.join(os.path.dirname(CLAUDE), "node")
            r = subprocess.run([node if os.path.exists(node) else "node", str(ROOT / "tools/buildcheck.mjs"), str(MINE / f"{s['id']}.json")],
                               capture_output=True, text=True, timeout=60)
            job["warnings"] += [l.strip() for l in r.stdout.splitlines()[1:] if l.strip()]
        except Exception:
            pass
        job.update(state="done", stage="Ready", pct=100, story=s["id"])
    except Exception as e:
        job.update(state="error", error=str(e), stage="Failed")


# ---------------- HTTP ----------------
class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ROOT), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}") if n else {}

    def allowed(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        origin = self.headers.get("Origin")
        return host in ("localhost", "127.0.0.1") and (not origin or re.match(r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$", origin))

    def do_GET(self):
        if not self.allowed():
            return self.send_error(403)
        path = unquote(urlparse(self.path).path)
        if path in ("/", "/index.html"):
            self.path = "/web/index.html"
            return super().do_GET()
        if path == "/api/library":
            return self.send_json(library())
        if path.startswith("/api/story/"):
            p = story_path(path.rsplit("/", 1)[-1])
            if not p:
                return self.send_json({"error": "not found"}, 404)
            return self.send_json(json.loads(p.read_text()))
        if path.startswith("/api/job/"):
            j = JOBS.get(path.rsplit("/", 1)[-1])
            return self.send_json(public_job(j) if j else {"error": "no such job"}, 200 if j else 404)
        if path.startswith(("/web/", "/stories/")) and ".." not in path:
            return super().do_GET()
        self.send_error(404)

    def do_POST(self):
        if not self.allowed():
            return self.send_error(403)
        path = urlparse(self.path).path
        try:
            b = self.body()
        except Exception:
            return self.send_json({"error": "bad request"}, 400)
        if path == "/api/generate":
            topic = str(b.get("topic") or "").strip()[:300]
            if len(topic) < 3:
                return self.send_json({"error": "Type a topic first."}, 400)
            jid = uuid.uuid4().hex[:10]
            JOBS[jid] = {"id": jid, "topic": topic, "cls": b.get("cls"), "chapter": b.get("chapter"),
                         "chapterTitle": b.get("chapterTitle"), "notes": str(b.get("notes") or "")[:600],
                         "model": b.get("model"), "state": "running", "stage": "Starting", "pct": 3,
                         "error": None, "story": None, "warnings": [], "started": time.time()}
            threading.Thread(target=generate, args=(JOBS[jid],), daemon=True).start()
            return self.send_json({"job": jid})
        if path == "/api/cancel":
            j = JOBS.get(b.get("job"))
            if j and j.get("proc"):
                j["cancelled"] = True
                j["proc"].kill()
            return self.send_json({"ok": True})
        if path == "/api/delete":
            sid = re.sub(r"[^a-z0-9-]", "", str(b.get("id", "")))
            p = MINE / f"{sid}.json"
            if not sid or not p.exists():
                return self.send_json({"error": "Only your own films can be deleted."}, 400)
            p.unlink()
            (THUMBS / f"{sid}.jpg").unlink(missing_ok=True)
            return self.send_json({"ok": True})
        if path == "/api/thumb":
            sid = re.sub(r"[^a-z0-9-]", "", str(b.get("id", "")))
            m = re.match(r"^data:image/jpeg;base64,(.+)$", str(b.get("data", "")))
            if sid and m and story_path(sid) and len(m.group(1)) < 3_000_000:
                (THUMBS / f"{sid}.jpg").write_bytes(base64.b64decode(m.group(1)))
                return self.send_json({"ok": True})
            return self.send_json({"error": "bad thumb"}, 400)
        self.send_error(404)


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print(f"Katha Mitra on http://localhost:{PORT}  (claude: {CLAUDE})", flush=True)
    srv.serve_forever()
