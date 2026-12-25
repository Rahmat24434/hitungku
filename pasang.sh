#!/bin/bash
set -euo pipefail
rm pasang.sh
echo 'e20d7f0261f1aa6d72857e19623bb7fec3786bf7ba50664cc82c2a9c02955f90  kirim.zip' | sha256sum -c
unzip -oq kirim.zip
rm kirim.zip
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add -A
git commit -qm 'Gambar pratinjau dan arsip sumber memakai alamat baru'
git push
