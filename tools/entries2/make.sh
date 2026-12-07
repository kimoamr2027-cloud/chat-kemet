#!/usr/bin/env bash
# 🎬 دخلتين جداد: «حارس أنوبيس» (بوابة المعبد) و«الفرعون المجنّح»
# bash tools/entries2/make.sh   (من tools/entries2/src لـ public/entries)
set -e
S=tools/entries2/src; O=public/entries
# أنوبيس: الفيديو ٦ ثواني والبرواز بيكمل في آخر ثانية — بنثبّت آخر فريم ١٫٦ ثانية علشان الصورة والاسم يبانوا
ffmpeg -v error -y -i $S/anubis-gate.mp4 -vf "tpad=stop_mode=clone:stop_duration=1.6" -af "apad=pad_dur=1.6" -c:v libx264 -crf 25 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart -t 7.6 $O/anubis-gate.mp4
# الفرعون: ٤٨٠×٨٦٤ → ٤٨٠×٨٥٤ (نفس نسبة صندوق الدخلات)
ffmpeg -v error -y -i $S/pharaoh-wings.mp4 -vf "crop=480:854:0:5" -c:v libx264 -crf 25 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart $O/pharaoh-wings.mp4
# صور المتجر
ffmpeg -v error -y -ss 2.6 -i $S/anubis-gate.mp4 -frames:v 1 -vf "scale=360:640" -q:v 4 $O/anubis-gate.jpg
ffmpeg -v error -y -ss 3.3 -i $S/pharaoh-wings.mp4 -frames:v 1 -vf "crop=480:854:0:5,scale=360:640" -q:v 4 $O/pharaoh-wings.jpg
ls -la $O/anubis-gate.* $O/pharaoh-wings.*
# ⭐ دخلة مشاهير: «الساحر» (فيها الصورة والاسم جاهزين) — بنشيل علامة CapCut من فوق على اليمين
ffmpeg -v error -y -i $S/sahir.mov -vf "delogo=x=328:y=22:w=132:h=36" -c:v libx264 -crf 25 -preset slow -pix_fmt yuv420p -r 30 -c:a aac -b:a 96k -movflags +faststart $O/sahir.mp4
ffmpeg -v error -y -ss 6 -i $S/sahir.mov -frames:v 1 -vf "delogo=x=328:y=22:w=132:h=36,scale=360:640" -q:v 4 $O/sahir.jpg
ls -la $O/sahir.*
