#!/bin/sh
# Register the native-messaging host for the Claude Browser Bridge.
# Usage:  ./install.sh <EXTENSION_ID>
# Get <EXTENSION_ID> from brave://extensions after loading ./extension unpacked.
set -e

EXT_ID="$1"
if [ -z "$EXT_ID" ]; then
  echo "usage: ./install.sh <EXTENSION_ID>  (from brave://extensions)"; exit 1
fi

DIR="$(cd "$(dirname "$0")" && pwd)"
NODE="$(command -v node)"
if [ -z "$NODE" ]; then echo "node not found in PATH"; exit 1; fi

# 1) wrapper the browser launches (absolute paths — the browser's PATH is minimal)
WRAP="$DIR/host/native-host"
cat > "$WRAP" <<EOF
#!/bin/sh
exec "$NODE" "$DIR/host/bridge.mjs" --native-host
EOF
chmod +x "$WRAP"

# 2) native-messaging manifest, installed for every Chromium browser found
"$NODE" --input-type=module - "$DIR" "$EXT_ID" <<'EOF'
import { pathToFileURL } from 'node:url';
const [root, extId] = process.argv.slice(2);
const { detectedBrowsers, manifestDirs, manifestFile, writeManifest } = await import(pathToFileURL(`${root}/host/native-hosts.mjs`));
const browsers = detectedBrowsers();
if (!browsers.length) { console.log('no Chromium-family browser found'); process.exit(1); }
for (const dir of manifestDirs(browsers)) { writeManifest(dir, { root, extId }); console.log('installed manifest ->', manifestFile(dir)); }
EOF

echo
echo "Done. Now register the MCP server with Claude Code:"
echo "  claude mcp add browser-bridge -- \"$NODE\" \"$DIR/host/bridge.mjs\""
echo
echo "Then fully quit & reopen your browser so it picks up the native host."
