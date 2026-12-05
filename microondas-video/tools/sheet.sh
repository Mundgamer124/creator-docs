#!/bin/bash
# Renderiza instantes e monta uma folha de contato: tools/sheet.sh saida.jpg t1 t2 ...
set -e
out="$1"; shift
dir=$(mktemp -d /tmp/claude-0/s/895763949410/scratchpad/snapXXXX)
node "$(dirname "$0")/snap.mjs" "$dir" "$@" 2>&1 | grep -v "404\|GPU stall\|PCFSoft" || true
inputs=(); filt=""; i=0
for f in "$dir"/*.jpg; do inputs+=(-i "$f"); filt+="[$i]"; i=$((i+1)); done
ffmpeg -v error -y "${inputs[@]}" -filter_complex "${filt}hstack=$i,scale=$((i*420)):-1" "$out"
