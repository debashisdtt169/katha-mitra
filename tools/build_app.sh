#!/bin/bash
# Builds ~/Desktop/Katha Mitra.app — double-click starts the local server and opens the app window.
APP="$HOME/Desktop/Katha Mitra.app"
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS"
cat > "$APP/Contents/MacOS/KathaMitra" <<'SH'
#!/bin/bash
DIR="$HOME/katha-mitra"; URL="http://localhost:3930"
PY=$(command -v python3 || echo /usr/bin/python3); [ -x /usr/local/bin/python3 ] && PY=/usr/local/bin/python3
if ! curl -s -o /dev/null "$URL/api/library"; then
  nohup "$PY" "$DIR/server.py" > "$DIR/work/server.log" 2>&1 &
  for i in $(seq 1 60); do curl -s -o /dev/null "$URL/api/library" && break; sleep 0.25; done
fi
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
if [ -x "$CHROME" ]; then "$CHROME" --app="$URL" --start-maximized >/dev/null 2>&1 & else open "$URL"; fi
SH
chmod +x "$APP/Contents/MacOS/KathaMitra"
cat > "$APP/Contents/Info.plist" <<'PL'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Katha Mitra</string>
<key>CFBundleExecutable</key><string>KathaMitra</string>
<key>CFBundleIdentifier</key><string>local.katha-mitra</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1.0</string>
</dict></plist>
PL
touch "$APP"; echo "built $APP"
