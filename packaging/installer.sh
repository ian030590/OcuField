#!/usr/bin/env bash
set -eu
version=${1:?version required}
mkdir -p build
stage=$(mktemp -d "$PWD/build/installer.XXXXXX")
trap 'rm -rf "$stage"' EXIT
if [[ $(uname) == Darwin ]]; then
    ditto dist/OcuField.app "$stage/OcuField.app"
    ln -s /Applications "$stage/Applications"
    hdiutil create -volname OcuField -srcfolder "$stage" -format UDZO "dist/OcuField-$version-macos-arm64.dmg"
else
    mkdir -p "$stage"/{DEBIAN,opt,usr/bin,usr/share/applications}
    cp -a dist/OcuField "$stage/opt/ocufield"
    ln -s /opt/ocufield/OcuField "$stage/usr/bin/ocufield"
    cp packaging/ocufield.desktop "$stage/usr/share/applications/"
    cat > "$stage/DEBIAN/control" <<CONTROL
Package: ocufield
Version: $version
Architecture: amd64
Maintainer: OcuRehab
Depends: libgl1, libglu1-mesa, libgtk-3-0, libx11-6, libxinerama1, libxxf86vm1, libwebkit2gtk-4.0-37, libnotify4, libsdl2-2.0-0, tk8.6, fontconfig, fonts-noto-cjk
Description: OcuField peripheral visual field training
CONTROL
    chmod 0755 "$stage" "$stage/DEBIAN"
    dpkg-deb --root-owner-group --build "$stage" "dist/ocufield_${version}_amd64.deb"
fi
