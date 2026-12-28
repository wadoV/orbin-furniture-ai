#!/bin/bash
cd "$(dirname "$0")"
for cfg in "ES mm" "EN mm" "PT in"; do
  set -- $cfg
  node export_all.mjs $1 $2 golden ../fase1_run_$1_$2 > $HOME/run_$1_$2.log 2>&1
done
echo done > $HOME/runall.done
