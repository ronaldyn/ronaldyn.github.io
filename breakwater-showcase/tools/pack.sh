#!/bin/sh
# usage: sh pack.sh <dir with surf.bin u.bin p.bin times.txt> > ../data/run.js
b(){ base64 -w0 "$1/$2.bin"; }
printf 'const RUN={times:[%s],\nsurf:"%s",\nu:"%s",\np:"%s"};\n' "$(cat "$1/times.txt")" "$(b "$1" surf)" "$(b "$1" u)" "$(b "$1" p)"
