#!/bin/bash
set -euo pipefail
rm pasang.sh
echo '399d3cba01abe50d12d0d61b8c07b8078163d0b8adfad88ca7dc96cdae390357  kirim.zip' | sha256sum -c
unzip -oq kirim.zip
rm kirim.zip
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add -A
git commit -qm 'Tautan target khatam Ramadan'
git push
