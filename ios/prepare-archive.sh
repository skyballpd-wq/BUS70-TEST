#!/bin/bash
# Stage an iPhone release candidate on a Mac. Does not upload, export, enroll or invite.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Darwin ]]; then echo "Requires macOS, Xcode and XcodeGen." >&2; exit 2; fi
for cmd in xcodegen xcodebuild xcrun git node ditto; do command -v "$cmd" >/dev/null; done
mode="${1:---check}"
case "$mode" in
  --check) ;;
  --archive)
    [[ "${TEAM_ID:-}" =~ ^[A-Z0-9]{10}$ && "${APP_ID:-}" =~ ^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9-]+)+$ && "${BUILD_NO:-}" =~ ^[1-9][0-9]*$ ]] || { echo "Set TEAM_ID, APP_ID and BUILD_NO for your registered app." >&2; exit 2; }
    [[ -n "${ARCHIVE_PATH:-}" && "$ARCHIVE_PATH" = /*.xcarchive && ! -e "$ARCHIVE_PATH" ]] || { echo "Choose a new absolute ARCHIVE_PATH ending in .xcarchive outside this repository." >&2; exit 2; }
    case "$ARCHIVE_PATH" in "$PWD"/*) exit 2;; esac ;;
  *) echo "Use --check or --archive" >&2; exit 2;;
esac
git diff --quiet HEAD -- ios driver-outbox.js driver-automation.js icons/bus70-512.png || { echo "Commit or review local changes first."; exit 2; }
node tests/ios-install.test.js
node tests/ios-native-engine.test.js
node tests/ios-arrival-policy.test.js
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
git archive HEAD ios driver-automation.js driver-outbox.js icons/bus70-512.png | tar -x -C "$stage"
cd "$stage/ios"
mkdir -p Resources/Assets.xcassets/AppIcon.appiconset
echo '{"info":{"author":"xcode","version":1}}' >Resources/Assets.xcassets/Contents.json
cat >Resources/Assets.xcassets/AppIcon.appiconset/Contents.json <<'JSON'
{"images":[{"filename":"Bus70.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}
JSON
xcrun swift - <<'SWIFT'
import AppKit
let img = NSImage(contentsOfFile:"../icons/bus70-512.png")!
let canvas = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:1024,pixelsHigh:1024,bitsPerSample:8,samplesPerPixel:3,hasAlpha:false,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:canvas)!
NSColor(calibratedRed:0.90,green:0.97,blue:1,alpha:1).setFill()
NSBezierPath(rect:NSRect(x:0,y:0,width:1024,height:1024)).fill()
NSGraphicsContext.current?.imageInterpolation = .high
img.draw(in:NSRect(x:64,y:64,width:896,height:896))
NSGraphicsContext.current = nil
try canvas.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"Resources/Assets.xcassets/AppIcon.appiconset/Bus70.png"))
SWIFT
xcodegen generate
base=(-project SoshinDriver.xcodeproj -scheme SoshinDriver -configuration Release -destination 'generic/platform=iOS' -derivedDataPath "$stage/derived" ASSETCATALOG_COMPILER_APPICON_NAME=AppIcon)
xcodebuild build "${base[@]}" CODE_SIGNING_ALLOWED=NO
if [[ "$mode" == --archive ]]; then
  xcodebuild archive "${base[@]}" -archivePath "$ARCHIVE_PATH" DEVELOPMENT_TEAM="$TEAM_ID" PRODUCT_BUNDLE_IDENTIFIER="$APP_ID" CURRENT_PROJECT_VERSION="$BUILD_NO"
  app="$ARCHIVE_PATH/Products/Applications/SoshinDriver.app"
  codesign --verify --deep --strict "$app"
  codesign -dv --verbose=4 "$app" 2>&1 | grep -Fx "TeamIdentifier=$TEAM_ID"
  [[ "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" == "$APP_ID" ]]
  [[ "$(plutil -extract CFBundleVersion raw "$app/Info.plist")" == "$BUILD_NO" ]]
  echo "Local archive verified. Review in Xcode Organizer before any distribution."
fi
