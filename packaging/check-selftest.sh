#!/usr/bin/env bash
set -eu
output=$(mktemp -d)
trap 'rm -rf "$output"' EXIT
if [[ $(uname) == Darwin ]]; then
    command=(dist/OcuField.app/Contents/MacOS/OcuField)
else
    command=(xvfb-run -a dist/OcuField/OcuField)
fi
if "${command[@]}" --self-test "$output"; then
    test -s "$output/selftest.json"
else
    test ! -e "$output/selftest.json"
    error="$output/selftest-error.txt"
    cat "$error"
    if [[ $(uname) == Darwin ]]; then
        grep -Eq '^(ocufield.experiment.GraphicsCheckError: GRAPHICS_CHECK_FAILED|RuntimeError: No screens available\.$)' "$error"
    else
        grep -q '^ocufield.experiment.GraphicsCheckError: GRAPHICS_CHECK_FAILED' "$error"
        grep -Ei 'GL_RENDERER=[^/]*(llvmpipe|softpipe)' "$error"
    fi
    echo "::warning::Hosted display could not verify rendering or pixel alignment."
fi
