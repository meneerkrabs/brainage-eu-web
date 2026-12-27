#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# != 1 || $1 != *.nds || -d $1 ]]; then
  echo "Usage: $0 DESTINATION.nds" >&2
  exit 2
fi
dest=$1
expected=6b7beaf059af57c6b53717f851554aa83996d43b9d455dcc176a44fa55f75b43
sha256() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 < "$1" | cut -d' ' -f1; fi; }
if [[ -f $dest && $(sha256 "$dest") == "$expected" ]]; then
  echo "Reusing verified ROM: $dest"
  exit 0
fi

# Stage on the destination filesystem so replacement is atomic.
dir=$(dirname -- "$dest")
mkdir -p -- "$dir"
tmp=$(mktemp -d "$dir/.andp.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
fetch=(curl --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 180 --output "$tmp/download")
if [[ -n ${ANDP_ROM_URL:-} ]]; then
  "${fetch[@]}" -- "$ANDP_ROM_URL"
else
  "${fetch[@]}" \
    --user-agent 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' \
    --referer 'https://www.planetemu.net/en/rom/nintendo-nintendo-ds-decrypted/dr-kawashima-s-brain-training-how-old-is-your-brain-europe-en-fr-de-es-it-nl' \
    --data 'id=866218&download=1' https://www.planetemu.net/download/rom
fi

# A custom URL may serve a raw dump or ZIP. Never extract archive paths.
python3 - "$tmp/download" "$tmp/rom" <<'PY'
import os, shutil, sys, zipfile
src, dst = sys.argv[1:]
if zipfile.is_zipfile(src):
    with zipfile.ZipFile(src) as archive:
        entries = [i for i in archive.infolist() if i.filename.lower().endswith('.nds')]
        if len(entries) != 1:
            sys.exit(f'Expected one .nds in ZIP, found {len(entries)}')
        with archive.open(entries[0]) as rom, open(dst, 'wb') as out:
            shutil.copyfileobj(rom, out)
else:
    os.replace(src, dst)
PY
actual=$(sha256 "$tmp/rom")
if [[ $actual != "$expected" ]]; then
  echo "ROM SHA-256 mismatch: expected $expected, got $actual" >&2
  exit 1
fi
mv -f -- "$tmp/rom" "$dest"
echo "Verified ROM: $dest (SHA-256 $actual)"
