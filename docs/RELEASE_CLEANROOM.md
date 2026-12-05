# Clean-room releases (macOS and iPhone)

How a `VMetal.app` is built and checked so that it can be shared without any of the game in it.
Read all of it before publishing a build.

## The rule

A release holds **no Rockstar Games or Microsoft game code or data**: no XEX/XEXP, no disc, TU or
RPF files, no extracted assets, no generated C++, no compiled game code (no executable or library
with the recompiled game linked in), no game shaders in any form (binary, HLSL, SPIR-V, Metal
libraries), no dumps, traces or logs. The player brings their own Disc 1, Disc 2 and Title Update
27, and everything game-derived is made on their own Mac. Never use the leaked Rockstar source, not
even for names.

What may ship: our code (GPL-3.0-or-later, `LICENSE`), the ReXGlue SDK runtime and codegen tool
(BSD, with `rexglue-sdk-gtav.patch`), XenosRecomp (MIT, `xenosrecomp-gtav.patch`), plume (MIT,
`plume-gtav.patch`), dxc (NCSA), LLVM clang + lld (Apache-2.0 with LLVM exception), simde (MIT),
our manifest (`gtav/gtav_manifest.toml`: function addresses and sizes, our analysis), the codegen
partition seed (`tools/game_dll/codegen.partition.json`: addresses), the hook list, and
`tools/release/expected.txt` (file sizes and SHA-256 hashes only).

## What the player's Mac does

`loader/src/main_mac.mm` (AppKit) and `install.cpp` / `sources.cpp`:
- The signed bundle stays unmodified (a quarantined app may also be translocated to a read-only
  path), so the package (`VMetal.app/Contents/Resources/gtav`, install.cpp's *root*) is read-only.
  Everything made goes to the **game folder** (*home*, default `~/Library/Application
  Support/V Metal`): `data/` and `gtav_game.dylib`. `SyncRuntime()` copies `gtav_fast`, the
  dylibs, `vulkan/` and the shader tools there before every launch, so `gtav_fast` finds
  `gtav_game.dylib` through its `@executable_path` rpath.
- Install copies Disc 2, the title update and the Disc 1 install partitions into `data/`, checking
  every file against `expected.txt`; runs the ReXGlue codegen on the executable (every generated
  file is checked against `expected.txt` too: codegen is deterministic); compiles the generated C++
  with the bundled clang 19.1.7 (`--target=arm64-apple-macos15 -nostdinc++ -nostdlibinc
  -fno-stack-protector -O2 -std=gnu++23 -mcpu=apple-m1 -fno-exceptions -fno-rtti
  -fno-threadsafe-statics -fno-math-errno`) against our freestanding header `fs/gtav_pch.h` and
  simde; and links `gtav_game.dylib` with the bundled `ld64.lld` against
  `tools/game_dll/libSystem.tbd` and the package's `librexruntime.dylib`. Mach-O cannot link
  against an executable, so the hooks and bridge functions are `-U` symbols (`gtav_game.undefs`)
  that dyld binds to `gtav_fast` (built with `-export_dynamic`) at load time.
- The game translates its shaders on the player's Mac while it runs (XenosRecomp + dxc in
  `<home>/tools`).
- **Build for iPhone** (hold Option when opening the app) builds `gtav_game.dylib` for iOS and
  translates the shaders for the phone into an unsigned `iphone/VMetal.ipa`. That file contains the
  player's compiled game: it is for their own phone only.

## Building a release

`tools/release/build_release_macos.sh OUT LLVM_DIR LICENSES_DIR [--zip]` (with `IOS_SHELL=1`, also
the iPhone shell) builds everything shipped for macOS 15 with `-ffile-prefix-map` (no build paths;
the SDK's Vulkan loader gets `SYSCONFDIR=/etc`), then `make_release_macos.py` assembles the app. It
refuses binaries that need a library outside macOS and the package, have an absolute rpath or need
a newer macOS, and signs every Mach-O ad hoc, inside out. The release is not notarized: players use
Open Anyway, or `xattr -dr com.apple.quarantine VMetal.app`.

LLVM: the official `LLVM-19.1.7-macOS-ARM64.tar.xz` (`clang-19` becomes `clang++`, `lld` becomes
`ld64.lld`, plus `lib/clang/19/include`). `LICENSES_DIR` holds `LLVM.txt` (llvm/LICENSE.TXT at
llvmorg-19.1.7) and `DirectXShaderCompiler.txt`. dxc comes prebuilt with XenosRecomp
(`thirdparty/XenosRecomp/thirdparty/dxc-bin`, arm64).

## The taint scan

Before publishing, run `tools/release/scan_release_macos.sh RELEASE_DIR [GEN_DIR [SOURCE...]]`.
It compares every file of the package byte for byte (content-defined windows, any offset) against
the game's decrypted executable (made by `scripts/extract_basefile.py` on first use and kept outside
the repo), the title update's patch and `update.rpf`, the generated C++ and the game's shaders.
Control files (the SDK sources and templates, XenosRecomp, simde, clang's headers) mark what is
public; zlib's CRC tables count as public too. Any window shared with the game that is not in a
control file fails the scan. Publish nothing that does not pass.

## Licensing and source

- This project: **GPL-3.0-or-later** (`LICENSE`); required anyway, as the SDK links binutils'
  PowerPC disassembler (GPL-3).
- **FFmpeg** (LGPL-2.1-or-later, configured without its GPL parts) is linked statically into the SDK
  runtime. A binary release must carry FFmpeg's notice and the complete corresponding source: this
  repository at the release's commit plus the upstream trees at the commits and with the patches
  the README's Build it section names (the SDK with every submodule, FFmpeg included).
- dxc/dxcompiler are Microsoft open source (NCSA) and ship. The Xbox 360 retail key is not in this
  repository: the runtime and `extract_basefile.py` take it from the ReXGlue SDK.
