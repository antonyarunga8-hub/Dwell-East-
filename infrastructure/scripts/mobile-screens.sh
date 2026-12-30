#!/usr/bin/env bash
# Used by the mobile build workflow: runs the public screens on the open simulator or emulator and saves pictures.
# Usage: mobile-screens.sh <output folder>
set -euo pipefail
out="$1"; mkdir -p "$out"
flow="$PWD/apps/mobile/.maestro/public-screens.yaml"
curl -fsSL -o "$RUNNER_TEMP/maestro.zip" "https://github.com/mobile-dev-inc/maestro/releases/download/cli-$MAESTRO_VERSION/maestro.zip"
echo "$MAESTRO_SHA256  $RUNNER_TEMP/maestro.zip" | shasum -a 256 -c -
unzip -q "$RUNNER_TEMP/maestro.zip" -d "$RUNNER_TEMP"
# Keep the logs with the build, also when a step fails.
keep() { cp "$RUNNER_TEMP/web.log" "$out/../web.log" 2>/dev/null || true; cp -R "$HOME/.maestro/tests" "$out/../maestro-logs" 2>/dev/null || true; }
trap keep EXIT
cd "$out"
"$RUNNER_TEMP/maestro/bin/maestro" test "$flow"
# Some Maestro versions save pictures in their own folder. Bring over only the ones the flow asked for.
for n in discover search saved inbox account; do
  [ -f "$n.png" ] || find "$HOME/.maestro/tests" -name "$n.png" -exec cp {} "$out/$n.png" \;
done
test "$(ls *.png | wc -l)" -ge 5
