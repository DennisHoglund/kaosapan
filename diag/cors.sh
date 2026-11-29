#!/usr/bin/env bash
# Kollar CORS-headers på webb-tv-strömmen och socket.riksdagen.se
set -u
O="https://www.riksdagen.se"
ID="${1:-2442611250058603321}"
BASE="https://mamstream.riksdagen.se/VOD1/_definst_/smil:HD/${ID}.smil"

hdr() { # url
  echo "== GET $1"
  curl -s -o /tmp/body -D - -H "Origin: $O" "$1" | grep -i -E "^HTTP/|access-control|content-type|location" || echo "(inget svar)"
  echo
}

hdr "$BASE/playlist.m3u8"
echo "--- playlist:"; cat /tmp/body; echo
for c in $(grep -v '^#' /tmp/body | tr -d '\r'); do hdr "$BASE/$c"; done

echo "== OPTIONS (preflight) playlist"
curl -s -o /dev/null -D - -X OPTIONS -H "Origin: $O" -H "Access-Control-Request-Method: GET" "$BASE/playlist.m3u8" | grep -i -E "^HTTP/|access-control"
echo

# Gammal/ogiltig session – vad svarar servern då, och med CORS?
hdr "$BASE/chunklist_w1611903571_b500000.m3u8"
hdr "$BASE/chunklist_w0000000000_b500000.m3u8"
hdr "https://mamstream.riksdagen.se/VOD1/_definst_/smil:HD/0000000000000000000.smil/playlist.m3u8"

hdr "https://socket.riksdagen.se/socket.io/?EIO=4&transport=polling"
hdr "https://socket.riksdagen.se/socket.io/?EIO=4&transport=polling&sid=ogiltig"
