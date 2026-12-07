#!/usr/bin/env bash
# 𓃢 جيش أنوبيس: الفيديو الرئيسي بصوت impact + وش الحارس + طاقة بنفسجي/دهبي (WebP متحرك، فك واحد مشترك لكل الكراسي)
# bash tools/army/make.sh   (من tools/army/src لـ public/gifts/army*)
set -e
S=tools/army/src; O=public/gifts
# الفيديو الرئيسي (١٠ ثواني) + الصوت
ffmpeg -v error -y -i $S/main.mp4 -i $S/impact.wav -map 0:v -map 1:a -shortest -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart $O/army.mp4
# وش الحارس على الكرسي: لقطة ثابتة من الفيديو (عينين منوّرة وبرق ورا) رايح جاي علشان اللوب مايقطعش
ffmpeg -v error -y -ss 6.5 -t 1.5 -i $S/main.mp4 -filter_complex "crop=170:170:215:255,fps=12,scale=150:150:flags=lanczos,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1" -c:v libwebp_anim -loop 0 -q:v 70 $O/army-face.webp
# الطاقة اللي بتطير للكراسي: لهب بنفسجي/دهبي من آخر الفيديو (صورة واحدة، والحركة بالـ CSS علشان الموبايل)، الأسود بيبقى شفاف
KEY="format=rgba,geq=a='clip(max(max(r(X\,Y)\,g(X\,Y))\,b(X\,Y))*1.8-18\,0\,255)':r='clip(r(X\,Y)*255/max(alpha(X\,Y)\,1)\,0\,255)':g='clip(g(X\,Y)*255/max(alpha(X\,Y)\,1)\,0\,255)':b='clip(b(X\,Y)*255/max(alpha(X\,Y)\,1)\,0\,255)'"
ffmpeg -v error -y -ss 9.0 -i $S/main.mp4 -frames:v 1 -vf "crop=200:420:370:400,scale=96:200:flags=lanczos,${KEY/-18/-34}" -c:v libwebp -q:v 80 $O/army-energy.webp
ls -la $O/army*
# الأيقونة في لوحة الهدايا: python3 tools/army/icon.py
