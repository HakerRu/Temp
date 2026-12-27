#!/usr/bin/env bash
# Install local Argos 1.9 models into the ignored server data directory.
set -euo pipefail
umask 077
mkdir -p .data/translate-models
python3 -m venv .data/translate-venv
.data/translate-venv/bin/python -m pip install --only-binary=:all: ctranslate2==4.9.5 sentencepiece==0.2.3
cd .data/translate-models
install_model() {
  local pair="$1" digest="$2" archive="$1.model"
  if [[ ! -f "$archive" ]]; then
    curl -fsSL --retry 3 "https://argos-net.com/v1/translate-${pair}-1_9.argosmodel" -o "$archive.download"
    mv "$archive.download" "$archive"
  fi
  echo "$digest  $archive" | shasum -a 256 -c -
  unzip -oq "$archive" "translate-${pair}-1_9/*"
}
install_model ru_en e9ba8bf722d10a4a4c39f74289d5938fd47eac08dbe4ed0afd22d89445a5c3ac
install_model en_ru 591d743ae103752b88ffc38785c50421320f4eff93c8967e0d3d2e14d4e27811
