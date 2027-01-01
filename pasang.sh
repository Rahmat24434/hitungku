#!/bin/bash
set -euo pipefail
rm pasang.sh
echo '7805a7f3becaeb7c41fd3266f7e58d7c30294b7d7170f2321966514d513b1693  kirim.zip' | sha256sum -c
unzip -oq kirim.zip
rm kirim.zip
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add -A
git commit -qm 'Tautan ke contekan SPT Coretax di dua halaman SPT'
git push
