#!/bin/bash
cd /workspace/render
mkdir -p final
FONT=$(ls /usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc 2>/dev/null | head -1)
if [ -z "$FONT" ]; then FONT=$(find /usr/share/fonts -name "NotoSansCJK*" | head -1); fi
echo "FONT=$FONT"
ENC="-c:v libx264 -preset veryfast -crf 19 -maxrate 15M -bufsize 30M -movflags +faststart -pix_fmt yuv420p"

run() { echo "START $1 $(date +%T)"; shift; "$@" && echo "DONE $1" || echo "FAIL $1"; }

# --- mixer (panel stack) ---
ffmpeg -y -v error -framerate 30 -start_number 0 -i mixer/frames720-single/f%04d.png -framerate 30 -start_number 0 -i mixer/frames720-steady/f%04d.png -filter_complex "[0:v]scale=1080:608,drawtext=fontfile=$FONT:text='片渦のみ':fontsize=46:fontcolor=white:borderw=2:bordercolor=black:x=26:y=20[a];[1:v]scale=1080:608,drawtext=fontfile=$FONT:text='両渦・定常':fontsize=46:fontcolor=white:borderw=2:bordercolor=black:x=26:y=20[b];[a][b]vstack=inputs=2,pad=1080:1920:0:352:color=0x04080e[v]" -map "[v]" $ENC final/mixer-x.mp4 && echo "DONE mixer-x" || echo "FAIL mixer-x"
ffmpeg -y -v error -framerate 30 -start_number 0 -i mixer/frames-title2/f%04d.png -i final/mixer-x.mp4 -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0[v]" -map "[v]" $ENC final/mixer-tiktok.mp4 && echo "DONE mixer-tiktok" || echo "FAIL mixer-tiktok"

# --- fabric (panel stack) ---
ffmpeg -y -v error -framerate 30 -start_number 0 -i fabric/frames720-body/f%04d.png -framerate 30 -start_number 0 -i fabric/frames720-beads/f%04d.png -filter_complex "[0:v]scale=1080:608,drawtext=fontfile=$FONT:text='生地':fontsize=46:fontcolor=white:borderw=2:bordercolor=black:x=26:y=20[a];[1:v]scale=1080:608,drawtext=fontfile=$FONT:text='粒子':fontsize=46:fontcolor=white:borderw=2:bordercolor=black:x=26:y=20[b];[a][b]vstack=inputs=2,pad=1080:1920:0:352:color=0x0a0a0c[v]" -map "[v]" $ENC final/fabric-x.mp4 && echo "DONE fabric-x" || echo "FAIL fabric-x"
ffmpeg -y -v error -loop 1 -framerate 30 -t 2.5 -i fabric/frames720-title/f0000.png -i final/fabric-x.mp4 -filter_complex "[0:v]scale=1080:608,pad=1080:1920:0:656:color=0x0a0a0c[t];[t][1:v]concat=n=2:v=1:a=0[v]" -map "[v]" $ENC final/fabric-tiktok.mp4 && echo "DONE fabric-tiktok" || echo "FAIL fabric-tiktok"

# --- timer ---
ffmpeg -y -v error -framerate 30 -start_number 0 -i timer/frames-timer/f%04d.png $ENC final/timer-x.mp4 && echo "DONE timer-x" || echo "FAIL timer-x"
ffmpeg -y -v error -framerate 30 -start_number 0 -i timer/frames-timer-title/f%04d.png -i final/timer-x.mp4 -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0[v]" -map "[v]" $ENC final/timer-tiktok.mp4 && echo "DONE timer-tiktok" || echo "FAIL timer-tiktok"

# --- fireworks ---
ffmpeg -y -v error -framerate 30 -start_number 0 -i fireworks/frames-fireworks/f%04d.png $ENC final/fireworks-x.mp4 && echo "DONE fireworks-x" || echo "FAIL fireworks-x"
ffmpeg -y -v error -framerate 30 -start_number 0 -i fireworks/frames-fireworks-title/f%04d.png -i final/fireworks-x.mp4 -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0[v]" -map "[v]" $ENC final/fireworks-tiktok.mp4 && echo "DONE fireworks-tiktok" || echo "FAIL fireworks-tiktok"

# --- murmuration ---
ffmpeg -y -v error -framerate 24 -start_number 0 -i murmuration/frames-murmuration/f%04d.png $ENC final/murmuration-tiktok.mp4 && echo "DONE murmuration-tiktok" || echo "FAIL murmuration-tiktok"
ffmpeg -y -v error -framerate 24 -start_number 0 -i murmuration/frames-murmuration-x/f%04d.png $ENC final/murmuration-x.mp4 && echo "DONE murmuration-x" || echo "FAIL murmuration-x"

echo "ENCODE ALL DONE $(date +%T)"
ls -la final/
