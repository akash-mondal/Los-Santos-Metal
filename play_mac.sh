#!/bin/sh
# Run a gtav_fast you built from source on the game GTAV.app installed (for working on the code).
# Usage: play_mac.sh [logname] [extra runtime flags...]
#   GTAV_HOME   the app's game folder (default ~/Library/Application Support/GTAV Recomp): its
#               data/ and the gtav_game.dylib Install compiled from your discs
#   GTAV_BUILD  the folder holding your gtav_fast (default build/gtav)
#   GTAV_SDK    the ReXGlue SDK install it was built against (default rexglue-sdk/out/install/mac-rel)
#   GTAV_FPS    frame-rate lock (default 0, uncapped); GTAV_LOG_LEVEL=debug for verbose logs
# Logs go to logs/<logname>.log here. The game library and the SDK's runtime libraries are linked
# next to gtav_fast, which loads them from its own folder; nothing of the game is copied here.
R="$(cd "$(dirname "$0")" && pwd)"
H="${GTAV_HOME:-$HOME/Library/Application Support/GTAV Recomp}"
BUILD="${GTAV_BUILD:-$R/build/gtav}"
[ -f "$H/gtav_game.dylib" ] || { echo "No $H/gtav_game.dylib: install the game with GTAV.app first."; exit 1; }
[ -x "$BUILD/gtav_fast" ] || { echo "No $BUILD/gtav_fast: build it first (README, Build it)."; exit 1; }
SDK="${GTAV_SDK:-$R/rexglue-sdk/out/install/mac-rel}"
ln -sf "$H/gtav_game.dylib" "$BUILD/gtav_game.dylib"
for lib in librexruntime.dylib librexgpu-xenos.dylib libMoltenVK.dylib libvulkan.1.dylib; do
  [ -f "$SDK/lib/$lib" ] && ln -sf "$SDK/lib/$lib" "$BUILD/$lib"
done
name=${1:-play}; [ $# -gt 0 ] && shift
mkdir -p "$R/logs"
cd "$BUILD" || exit 1
exec ./gtav_fast \
  --game_data_root="$H/data/game" \
  --user_data_root="$H/data/user" \
  --update_data_root="$H/data/update" \
  --gtav_native_spirv_dir="$H/data/spirv" \
  --gpu_plugin=xenos --headless=true --gtav_native=on --gpu_skip_rendering=true \
  --mnk_mode=true --mnk_mouse=true --vsync=false --gtav_native_vsync=false \
  --gtav_fps_limit=${GTAV_FPS:-0} --log_level=${GTAV_LOG_LEVEL:-info} \
  --log_max_file_size_mb=256 --log_max_files=2 \
  --log_file="$R/logs/$name.log" "$@"
