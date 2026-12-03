#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
export PYINSTALLER_CONFIG_DIR="$PWD/build/cache"
python -m PyInstaller --noconfirm OcuField.spec
if [[ $(uname) == Darwin ]]; then
    codesign --force --deep -s - dist/OcuField.app
fi
