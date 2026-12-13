#!/usr/bin/env bash
# Encodes accepted Flow assets from assets-src/flow into public/media.
set -euo pipefail

SRC="assets-src/flow"
OUT="public/media"
mkdir -p "$OUT"

# Every frame is a keyframe so that seeking to any scroll position decodes one frame.
SCRUBBED=(V1-lobby V5-lift V6a-corridor V6b-door V6b2-hall V7-terrace V7b-railing)
LOOPS=(V2-garden-kitchen V3-living V4-terrace)
STILLS=(P0-paper P1-hero P1m-hero P2-cafe P3-playground P4-court P5-spa P6-rooftop P7-parking P11-bedroom P12-bath P13-hall)
MACROS=(P17-macro-garden P18-macro-brick P19-macro-glazing P20-macro-entrance)

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

poster() {
  ffmpeg -v error -y -i "$OUT/$1.mp4" -frames:v 1 "$TMP/$1.png"
  cwebp -quiet -q 80 "$TMP/$1.png" -o "$OUT/$1-poster.webp"
}

for id in "${SCRUBBED[@]}"; do
  ffmpeg -v error -y -i "$SRC/$id.mp4" -an \
    -vf "scale=1280:720:flags=lanczos" \
    -c:v libx264 -preset slow -crf 24 -g 1 -keyint_min 1 -sc_threshold 0 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/$id.mp4"
  poster "$id"
done

# Autoplay fallback in case scrubbing V1 stutters (spec risk note).
ffmpeg -v error -y -i "$SRC/V1-lobby.mp4" -an \
  -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart "$OUT/V1-lobby-autoplay.mp4"

# Ping-pong loop: forward, then reversed without its first and last frames, so the turnarounds do not hold a frame twice.
for id in "${LOOPS[@]}"; do
  n=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$SRC/$id.mp4")
  PINGPONG="[0:v]split[f][r];[r]reverse,trim=start_frame=1:end_frame=$((n - 1)),setpts=PTS-STARTPTS[rv];[f][rv]concat=n=2:v=1"
  h=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$SRC/$id.mp4")
  [ "$h" -gt 1080 ] && h=1080
  ffmpeg -v error -y -i "$SRC/$id.mp4" -an -filter_complex "$PINGPONG,scale=-2:$h" \
    -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart "$OUT/$id.mp4"
  ffmpeg -v error -y -i "$OUT/$id.mp4" -an \
    -c:v libvpx-vp9 -b:v 0 -crf 36 -row-mt 1 -deadline good "$OUT/$id.webm"
  poster "$id"
done

for id in "${STILLS[@]}"; do
  w=$(sips -g pixelWidth "$SRC/$id.jpg" | awk '/pixelWidth/{print $2}')
  h=$(sips -g pixelHeight "$SRC/$id.jpg" | awk '/pixelHeight/{print $2}')
  resize=()
  if [ "$w" -ge "$h" ] && [ "$w" -gt 2560 ]; then resize=(-resize 2560 0); fi
  if [ "$h" -gt "$w" ] && [ "$h" -gt 2560 ]; then resize=(-resize 0 2560); fi
  cwebp -quiet -q 80 ${resize[@]+"${resize[@]}"} "$SRC/$id.jpg" -o "$OUT/$id.webp"
done

for id in "${MACROS[@]}"; do
  cwebp -quiet -q 82 -resize 800 800 "$SRC/$id.jpg" -o "$OUT/$id.webp"
done

ls -l "$OUT"
