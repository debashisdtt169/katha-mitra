# Katha Mitra

Story-style interactive 3D films for NCERT biology and history. Pick a built-in story, or type any topic and Katha Mitra writes a new one.

## Run it

```bash
python3 server.py
```

Then open the address it prints. Writing new stories uses Claude Code (`claude -p`) with your own Claude sign-in; no API key is needed. The built-in stories in `stories/builtin` work without it.

`tools/build_app.sh` builds a macOS app. `skill/` holds the Claude Code skill that writes the stories.

## Author

Debashis Dutta
