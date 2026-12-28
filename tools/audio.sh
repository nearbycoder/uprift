#!/usr/bin/env bash
# Optional re-encode from local 48 kHz stereo masters. Game builds use the
# committed MP3s, so regenerating the score is never needed for development.
set -eu
mkdir -p public/audio
for j in {0..19}; do
  original="${1:-.tools/sound}/take-$j.wav"
  target="public/audio/$(printf '%02d' "$j").mp3"
  if [[ ! -s "$original" || ( "$target" -nt "$original" && "$target" -nt "$0" ) ]]; then continue; fi
  case "$j" in
    1) end=60.01 ;;
    5) end=59.98 ;;
    8) end=60.63 ;;
    9) end=62.18 ;;
    17) end=63.4 ;;
    *) end=64 ;;
  esac
  fade=$(awk -v end="$end" 'BEGIN { print end-0.31 }')
  ffmpeg -nostdin -loglevel error -y -i "$original" -t "$end" -af "loudnorm=I=-17:TP=-2:LRA=9,aresample=48000,afade=t=in:d=0.023,afade=t=out:st=$fade:d=0.31" -ar 48000 -map_metadata -1 -codec:a libmp3lame -b:a 160k "$target"
  ffmpeg -nostdin -hide_banner -i "$target" -af 'silencedetect=noise=-42dB:d=1,volumedetect' -f null - 2>&1 | grep -E 'Duration|silence_|mean_volume|max_volume'
done
