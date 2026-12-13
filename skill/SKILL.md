---
name: katha-mitra
description: Write story-format interactive 3D films for Katha Mitra, Debashis's NCERT Class 11/12 biology (NEET) and history-of-science film app at ~/katha-mitra. A film is one JSON file of scenes (3D actors like cell, heart, dna, neuron, person, microscope, globe), cinematic camera shots, tap-through captions, sliders/steps/explore interactions and a NEET quiz. Use when asked to make, write, fix or extend a Katha Mitra film or add a topic, chapter, actor or world to the app.
---

# Katha Mitra films

The app (`~/katha-mitra`, Desktop "Katha Mitra.app", http://localhost:3930) plays a film from one JSON file. You write the JSON; the engine (three.js) builds the 3D models, camera, captions, sound and quiz. Ready films live in `stories/builtin/`, generated ones in `stories/mine/`. `stories/syllabus.json` is the NCERT chapter list shown in the library.

Before writing, read `reference/actors.md` (every actor type, its params and its parts, generated from the engine) and one example film in `stories/builtin/` (heart-circulation.json is a good model). Check a film from `~/katha-mitra` with `python3 tools/validate.py stories/mine/<id>.json` (structure) and `node tools/buildcheck.mjs stories/mine/<id>.json` (builds every 3D model headlessly).

## How a good film feels

- A **story**, not a slideshow: open with a person, a moment or a question ("In 1665, Robert Hooke sliced a thin piece of cork."), then go inside the thing. History-of-science openers work well: who, when, where, what they saw.
- 4–7 scenes, 1–4 beats per scene. Each beat is one tap. `h` is the big line (one sentence, ≤ 90 characters, plain words). `p` is the small line under it (1–2 sentences, the NCERT fact, numbers and terms students are tested on).
- Every scene shows something 3D and moving. Use `card` only for a summary or comparison, never for more than one scene in three.
- At least two scenes with an interaction (slider, steps or explore) so the student touches the science.
- NCERT-accurate. Use the exact NCERT terms, numbers and examples that NEET asks. No invented facts, quotes or dates. If unsure of a detail, leave it out.
- End with 3–5 NEET-style quiz questions, mixing types: single, statements, match, assertion.
- Language: simple English for Indian students; unicode for subscripts and symbols (CO₂, H₂O, Na⁺, 5′→3′, →, ×).

## Story JSON

```json
{
  "id": "kebab-case-id", "title": "Catching Sunlight", "titleEm": "Sunlight",
  "kicker": "NCERT Class 11 · Chapter 11 · Photosynthesis in Higher Plants",
  "pitch": "One or two sentences shown on the title screen.",
  "class": 11, "chapter": 11, "mood": "warm",
  "scenes": [ ... ], "quiz": [ ... ], "sources": ["NCERT Biology Class 11, Ch 11"]
}
```
`titleEm` is the word(s) of the title shown in gold italics. `mood`: wonder, warm, calm, pulse, electric, epic, dark (sets music).

### Scene
```json
{
  "hud": "1628", "loc": "London · William Harvey", "world": "study",
  "actors": [ { "id": "h", "type": "heart", "at": "left", "size": 1, "params": { "rate": 60 } } ],
  "shot": { "type": "orbit", "on": "h", "az": 15, "el": 10, "speed": 0.5 },
  "beats": [ { "h": "Big line.", "p": "Small line.", "do": [ ... ], "shot": { ... } } ],
  "interact": { ... }
}
```
- `hud` big corner word (a year, a stage name); `loc` small caps line under it.
- `world`: void, cell, nucleus, blood, body, tissue, leaf, garden, pond, lab, study, map, space, ocean, soil, clinic. Match the place: history → study/lab, plants → leaf/garden, inside body → body/blood/tissue, molecules → nucleus/void.
- `actors`: `id` (short, unique in the scene; reuse the same id+type in the next scene to keep the model and glide the camera), `type` (from actors.md; unknown types become a card), `at` (center, left, right, far-left, far-right, front, back, top, bottom, or `[x,y,z]` in metres), `size` (scale, default 1), `params`, optional `label` (text), `hidden: true` (appear later with show), `spin`, `bob`, `rot` [x,y,z] degrees.
  Keep 1–3 actors per scene. Two side by side: `left` + `right`.
- `shot`: `type` orbit (slow circle), still, front, side, push (slow dolly in), pull, close, wide, top, low, track, pan, fly. `on` an actor id or `"id.part"`; `az`/`el` degrees; `dist` multiplier (1 = framed, 0.6 = closer); `speed` for orbit; `fov`. A beat can have its own `shot` to move the camera to a part.

### Beat actions (`do`)
Each action: `{ "a": "<verb>", "on": "id" or "id.part", ... , "dur": seconds, "delay": seconds }`.
- `to` animate numeric params: `{ "a": "to", "on": "d", "params": { "unzip": 0.8 }, "dur": 4 }` (the main way to make things happen: phase, unzip, inhale, light, reveal, draw, value, grow, open, fire, release...).
- `set` set params instantly (also for text/list params).
- `label` show a label with a leader line on an actor or part: `{ "a": "label", "on": "h.left_ventricle", "text": "Left ventricle" }`.
- `glow` highlight an actor or part; `pulse` one pulse; `show` / `hide`; `move` `{ "to": [x,y,z] }`; `size` `{ "v": 1.4 }`; `spin` `{ "v": 0.5 }`;
- `burst` particles `{ "color": "gold" }`; `flash`; `shake`; `sfx` `{ "v": "chime" }` (pop, chime, whoosh, zap, split, thump, sparkle, bell, swell, click, bubble, spark, beat); `focus` move camera to an actor/part.
Part names must come from that actor's parts list in actors.md (fuzzy matching helps but be exact).

### Interactions (`interact`, one per scene, shown after the beats)
- slider: `{ "type": "slider", "on": "h", "p": "phase", "from": 0, "to": 1, "left": "Systole", "right": "Diastole" }`
- steps: `{ "type": "steps", "on": "m", "p": "phase", "count": 5, "labels": ["**Prophase**: chromosomes condense", ...] }` (param goes 1..count)
- toggle: `{ "type": "toggle", "on": "x", "p": "cut", "a": 0, "b": 1, "left": "Whole", "right": "Cut open" }`
- explore: `{ "type": "explore", "on": "cell", "hint": "Tap an organelle" }` (tap parts to see their NCERT one-liner)
- orbit: `{ "type": "orbit", "hint": "Drag to look around" }`

### Quiz
```json
{ "q": "Question?", "options": ["A", "B", "C", "D"], "answer": 1, "why": "Explanation." }
{ "q": "Which statements are correct?", "statements": ["...", "...", "...", "..."], "options": ["A and B only", ...], "answer": 0, "why": "..." }
{ "q": "Match the column.", "left": ["...x4"], "right": ["...x4"], "options": ["A-I, B-II, C-III, D-IV", ...], "answer": 2, "why": "..." }
{ "assertion": "...", "reason": "...", "answer": 0, "why": "..." }
```
`answer` is 0-based. Assertion options are fixed: 0 both true and R explains A; 1 both true, R does not explain A; 2 A true R false; 3 A false R true (or both false — say which in why).

## Rules that break films
- Plain JSON only: no comments, no trailing commas, numbers like 0.5 never .5.
- Every `on` must name an actor id in that scene (or `id.part`).
- Params must exist on that actor type (see actors.md); numbers inside the given range.
- Do not put long paragraphs on cards; 3–5 short bullets.

## Adding to the engine
New actor: add `defineActor(...)` in a file under `web/engine/actors/` (see util.js and basic.js for the contract), import it in `actors/index.js`, then run `node tools/catalogue.mjs` to refresh `reference/actors.md`. New world: add to `WORLDS` in `web/engine/worlds.js`. New syllabus topic: edit `stories/syllabus.json` (add `"film": "<id>"` to link a ready film).
