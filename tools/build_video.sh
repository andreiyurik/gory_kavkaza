#!/usr/bin/env bash
set -euo pipefail
src="$1"
out="public/video"
mkdir -p "$out"
echo "[" > src/data/videos.json
first=1
for f in "$src"/*.mp4 "$src"/*.mov; do
  name=$(basename "$f")
  case "$name" in 9f1f26b3dd8b11efaa59ee3df3972c50-1.mp4) continue;; esac
  id=$(echo "${name%.*}" | tr -c 'a-zA-Z0-9' '_' | cut -c1-24)
  ffmpeg -y -loglevel error -i "$f" -t 45 -vf "scale='min(720,iw)':-2" -c:v libx264 -crf 29 -preset medium -an -movflags +faststart "$out/$id.mp4"
  ffmpeg -y -loglevel error -i "$out/$id.mp4" -frames:v 1 -ss 0.5 -vf "scale=640:-2" "$out/$id.webp"
  dims=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$out/$id.mp4")
  [ $first -eq 0 ] && echo "," >> src/data/videos.json
  first=0
  printf '{"id":"%s","w":%s,"h":%s}' "$id" "${dims%x*}" "${dims#*x}" >> src/data/videos.json
done
echo "]" >> src/data/videos.json
