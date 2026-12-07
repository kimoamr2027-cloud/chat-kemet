#!/usr/bin/env bash
# 🧟 لعنة المومياء: الفيديو الرئيسي + لفايف الكتان + وش المومياء (WebP متحرك، فك واحد مشترك لكل الكراسي)
# bash tools/mummy/make.sh   (من tools/mummy/src لـ public/gifts/mummy*)
set -e
S=tools/mummy/src; O=public/gifts
# الفيديو الرئيسي (١٠ ثواني بالصوت)
ffmpeg -v error -y -i $S/main.mp4 -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart $O/mummy.mp4
# الإضاءة بتبقى شفافية: الأسود يختفي، والنور يفضل بلونه (unpremultiply)
KEY="format=rgba,geq=a='clip(max(max(r(X\,Y)\,g(X\,Y))\,b(X\,Y))*1.8-18\,0\,255)':r='clip(r(X\,Y)*255/max(alpha(X\,Y)\,1)\,0\,255)':g='clip(g(X\,Y)*255/max(alpha(X\,Y)\,1)\,0\,255)':b='clip(b(X\,Y)*255/max(alpha(X\,Y)\,1)\,0\,255)'"
for n in wrap ribbon; do
  ffmpeg -v error -y -i $S/$n.mp4 -vf "fps=15,scale=180:180:flags=lanczos,$KEY" -c:v libwebp_anim -loop 0 -q:v 72 -lossless 0 $O/mummy-$n.webp
done
# وش المومياء على الكرسي (دايرة بالـ CSS)
ffmpeg -v error -y -i $S/face.mp4 -vf "fps=12,crop=200:200:28:6,scale=150:150:flags=lanczos" -c:v libwebp_anim -loop 0 -q:v 70 $O/mummy-face.webp
ls -la $O/mummy*
# الأيقونة في لوحة الهدايا: python3 tools/mummy/icon.py
