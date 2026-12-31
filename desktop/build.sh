#!/bin/sh
# Builds the computer version from dist/. Run "npm run build" first.
#   desktop/build.sh        for this computer only: desktop/out/play
#   desktop/build.sh all    the downloads for Windows and Mac
set -e
cd "$(dirname "$0")"
rm -rf game out; cp -r ../dist game; mkdir out
export CGO_ENABLED=0
make() { GOOS=$1 GOARCH=$2 go build -trimpath -ldflags "-s -w" -o "$3" .; }
if [ "$1" != all ]; then go build -o out/play .; exit; fi
make windows amd64 "out/The Digital Detective.exe"
make darwin arm64 out/arm; make darwin amd64 out/intel
python3 - <<'P'
# One Mac file for both kinds of Mac: a "universal" binary is a small table followed by the two programs.
import struct
parts = [(0x01000007, 3, open('out/intel', 'rb').read()), (0x0100000C, 0, open('out/arm', 'rb').read())]
head, body, at = struct.pack('>II', 0xCAFEBABE, 2), b'', 1 << 14
for cpu, sub, data in parts:
    head += struct.pack('>IIIII', cpu, sub, at, len(data), 14)
    pad = -len(data) % (1 << 14); body += data + b'\0' * pad; at += len(data) + pad
open('out/The Digital Detective', 'wb').write(head.ljust(1 << 14, b'\0') + body)
P
chmod +x "out/The Digital Detective"; rm out/arm out/intel
cp "READ ME FIRST.txt" ../public/audio/CREDITS.md out/
{ for m in github.com/Microsoft/go-winio golang.org/x/sys; do echo "== $m"; cat "$(go list -m -f '{{.Dir}}' $m)/LICENSE"; done; echo "== Go"; cat "$(go env GOROOT)/LICENSE"; } > out/LICENSES.txt
cd out
zip -qj "Digital Detective for Windows.zip" "The Digital Detective.exe" "READ ME FIRST.txt" CREDITS.md LICENSES.txt
zip -qj "Digital Detective for Mac.zip" "The Digital Detective" "READ ME FIRST.txt" CREDITS.md LICENSES.txt
