#!/bin/bash
# Show which MAFFT programs the `mafft` script runs, with their exact arguments.
# usage: MAFFT_PREFIX=/path/to/mafft-install ./trace_mafft_script.sh <input.fasta> [mafft options...]
# (MAFFT_PREFIX is the folder that contains bin/mafft and libexec/mafft/)
PREFIX=${MAFFT_PREFIX:-/usr/local}
in=$1; shift
bash -x "$PREFIX/bin/mafft" "$@" "$in" 2>&1 >/dev/null \
  | grep -E "^\++ *$PREFIX/libexec/mafft/[a-z0-9]+" | grep -v "/version$" \
  | sed "s|$PREFIX/libexec/mafft/||; s/^+* *//"
