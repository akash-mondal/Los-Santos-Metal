"""Assemble the macOS player release: VMetal.app with the
setup window, the runtime, the tools that build the game on the player's Mac, and licenses. Nothing
from the game or the console ships: no XEX/XEXP, disc or title-update files, no generated C++, no
compiled game code, no shaders, no dumps.

usage: make_release_macos.py OUT_DIR --llvm DIR --expected FILE --licenses DIR [--sdk DIR] [--zip]
  OUT_DIR     a new or empty folder; VMetal.app, README.txt and LICENSES/ go into it
  --llvm      the unpacked official LLVM 19.1.7 macOS arm64 release (LLVM-19.1.7-macOS-ARM64):
              bin/clang-19, bin/lld, lib/clang/19/include
  --expected  tools/release/expected.txt
  --licenses  folder with LLVM.txt and DirectXShaderCompiler.txt
  --sdk       the SDK install prefix (default rexglue-sdk/out/install/mac-arm64)
  --zip       also write OUT_DIR.zip next to it (ditto, keeps the signatures)
Builds first (tools/release/build_release_macos.sh, fresh trees under build/release-mac):
gtav-fast (gtav/ with -DGTAV_GAME_DLL=ON), launcher (loader/), xenosrecomp (thirdparty/XenosRecomp,
BUILD_SHARED_LIBS=OFF), all for macOS 15 against the SDK in rexglue-sdk/out/install/mac-rel.
Run scan_release_macos.sh on OUT_DIR before publishing.

App layout (the bundle is read-only once signed; the launcher copies the runtime into the game
folder the player picks, see loader/src/install.cpp):
  VMetal.app/Contents/MacOS/VMetal               setup window + launcher (loader/src/main_mac.mm)
  VMetal.app/Contents/Resources/gtav/            the package (install.cpp's root)
    gtav_fast, lib*.dylib, vulkan/             runtime: copied to the game folder before each launch
    rexglue                                    ReXGlue codegen
    tools/llvm/                                clang + ld64.lld
    tools/game_dll/                            freestanding header, simde, interface lists, manifest,
                                               partition seed, libSystem.tbd, expected hashes
    tools/shaders/                             XenosRecomp, dxc, libdxcompiler (-> game folder tools/)
"""
import argparse
import os
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

MARKER = "vmetal_release.txt"
# Third-party code linked into the SDK runtime / codegen and XenosRecomp.
SDK_THIRDPARTY = ["FFmpeg", "aes_128", "cli11", "crypto/des", "disasm", "disruptorplus", "dxbc", "fmt",
                  "glslang", "imgui", "inja", "libmspack", "o1heap", "pe", "sdl3", "simde", "spdlog",
                  "spirv-headers", "spirv-tools", "stb", "tiny-aes-c", "tomlplusplus", "tracy", "utfcpp",
                  "vulkan-headers", "vulkan-loader", "vulkan-memory-allocator", "xxHash"]
XR_THIRDPARTY = ["fmt", "smol-v", "xxHash", "zstd"]

FFMPEG_NOTICE = """\
FFmpeg (https://ffmpeg.org) is used under the GNU Lesser General Public License, version 2.1 or
later (sdk-FFmpeg.txt; the LGPL text is FFmpeg's COPYING.LGPLv2.1). It is linked statically into
librexruntime.dylib, configured without GPL or non-free parts (decoders mp3, wmav2, xmaframes only),
from the Xenia FFmpeg branch (github.com/wmarti/FFmpeg, xenia-ffmpeg-canary-full) as pinned by the
ReXGlue SDK.

The complete source of librexruntime.dylib, FFmpeg included, and of everything else in this release
is https://github.com/akash-mondal/V-Metal at this release's commit with the upstream trees and
patches its README names (Build it). To use a modified FFmpeg, rebuild the SDK from them and
replace librexruntime.dylib.
"""

# Never in a release, whatever the source lists say.
FORBIDDEN_EXT = {".xex", ".xexp", ".rpf", ".iso", ".spv", ".bin", ".pdb", ".ilk", ".obj", ".lib", ".exp",
                 ".timestamp", ".dmp", ".log", ".hlsl"}


def find_license(folder):
    for name in ("LICENSE", "LICENSE.txt", "LICENSE.TXT", "LICENSE.md", "COPYING", "COPYING.txt",
                 "LICENSE.MIT", "COPYING.LGPLv2.1", "LICENSE.rst"):
        p = folder / name
        if p.is_file():
            return p
    hits = sorted((p for p in folder.rglob("*") if p.is_file() and p.name.upper().startswith(("LICEN", "COPYING"))),
                  key=lambda p: (len(p.parts), str(p)))
    return hits[0] if hits else None


def header_notice(folder):
    """No license file: the leading comment of the first source file, which carries the notice."""
    for p in sorted(folder.rglob("*"), key=lambda p: (len(p.parts), str(p))):
        if p.suffix.lower() in (".c", ".h", ".hpp", ".cpp"):
            lines = p.read_text(errors="replace").splitlines()
            # stb-style headers keep the license at the end.
            tail = [i for i, l in enumerate(lines) if "ALTERNATIVE A - MIT License" in l]
            text = lines[tail[0] - 2:] if tail else lines[:45]
            return f"(license notice from {p.relative_to(folder.parent).as_posix()})\n\n" + "\n".join(text) + "\n"
    return None


REPO = Path(__file__).resolve().parents[2]
BUILD = REPO / "build" / "release-mac" / "gtav-fast"
LAUNCHER = REPO / "build" / "release-mac" / "launcher" / "VMetal.app"
SDK = REPO / "rexglue-sdk"
XR_BUILD = REPO / "build" / "release-mac" / "xenosrecomp"
XR = REPO / "thirdparty" / "XenosRecomp"
DXC = XR / "thirdparty" / "dxc-bin"
FS = REPO / "gtav" / "fs"

LICENSES = [
    (REPO / "LICENSE", "V-Metal-GPL-3.0.txt"),
    (REPO / "LICENSE", "third_party/GPL-3.0.txt"),  # binutils' PowerPC disassembler (SDK)
    (SDK / "LICENSE", "ReXGlue-SDK.txt"),
    (XR / "LICENSE.md", "XenosRecomp.txt"),
]


# Libraries a shipped Mach-O may load: macOS's own, or ones in the package.
# The Tracy profiler stays out of player builds (issue #18; the SDK option defaults off since
# f7707d5): a runtime that still links libTracyClient.dylib fails check_macho below.
PACKAGED_LIBS = {"@rpath/librexruntime.dylib", "@rpath/librexgpu-xenos.dylib",
                 "@rpath/libdxcompiler.dylib",
                 "@rpath/libvulkan.1.dylib", "@rpath/libMoltenVK.1.dylib",
                 "@rpath/gtav_game.dylib"}  # gtav_game.dylib: built by the installer


def copy(src, dst, exe=False):
    if not src.is_file():
        sys.exit(f"missing: {src}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    os.chmod(dst, 0o755 if exe else 0o644)


def is_macho(p):
    return p.read_bytes()[:4] in (b"\xcf\xfa\xed\xfe", b"\xca\xfe\xba\xbe")


def thin(path):
    """arm64 slice only (dxc ships universal)."""
    archs = subprocess.run(["lipo", "-archs", str(path)], capture_output=True, text=True).stdout.split()
    if len(archs) > 1:
        subprocess.run(["lipo", str(path), "-thin", "arm64", "-output", str(path)], check=True)


def check_macho(out, ios_dir=None):
    bad = []
    for p in sorted(out.rglob("*")):
        if not p.is_file() or p.is_symlink() or not is_macho(p):
            continue
        if ios_dir and ios_dir in p.parents:
            continue  # check_ios_shell
        libs = subprocess.run(["otool", "-L", str(p)], capture_output=True, text=True).stdout
        for line in libs.splitlines()[1:]:
            lib = line.strip().split(" (")[0]
            if lib.startswith(("/usr/lib/", "/System/Library/")) or lib in PACKAGED_LIBS:
                continue
            if lib == f"@rpath/{p.name}":
                continue  # a dylib's own install name
            bad.append(f"{p.relative_to(out)} needs {lib}")
        cmds = subprocess.run(["otool", "-l", str(p)], capture_output=True, text=True).stdout
        for line in cmds.splitlines():
            line = line.strip()
            if line.startswith("path /") or line.startswith("name /Users"):
                bad.append(f"{p.relative_to(out)} has an absolute path: {line}")
        minos = [l.split()[1] for l in cmds.splitlines() if l.strip().startswith("minos ")]
        if minos and tuple(int(x) for x in minos[0].split(".")[:2]) > (15, 0):
            bad.append(f"{p.relative_to(out)} needs macOS {minos[0]} (build for 15.0)")
    if bad:
        sys.exit("shipped binaries that would fail on players' Macs:\n" + "\n".join(bad))


# The iOS shell (tools/ios/make_shell.sh): everything next to the exe; the game library is made by
# the player's Mac (install.cpp RunIphone).
IOS_LIBS = {"@rpath/librexruntime.dylib", "@rpath/librexgpu-xenos.dylib", "@rpath/libMoltenVK.dylib",
            "@rpath/gtav_game.dylib"}


def check_ios_shell(app):
    bad = []
    for p in sorted(app.rglob("*")):
        if not p.is_file() or not is_macho(p):
            continue
        cmds = subprocess.run(["otool", "-l", str(p)], capture_output=True, text=True).stdout
        if "platform 2" not in cmds:
            bad.append(f"{p.name} is not an iOS binary")
        libs = subprocess.run(["otool", "-L", str(p)], capture_output=True, text=True).stdout
        for line in libs.splitlines()[1:]:
            lib = line.strip().split(" (")[0]
            if lib.startswith(("/usr/lib/", "/System/Library/")) or lib in IOS_LIBS or lib == f"@rpath/{p.name}":
                continue
            bad.append(f"ios/{p.name} needs {lib}")
        for line in cmds.splitlines():
            line = line.strip()
            if line.startswith("path /") or line.startswith("name /Users"):
                bad.append(f"ios/{p.name} has an absolute path: {line}")
        minos = [l.split()[1] for l in cmds.splitlines() if l.strip().startswith("minos ")]
        if minos and tuple(int(x) for x in minos[0].split(".")[:2]) > (17, 0):
            bad.append(f"ios/{p.name} needs iOS {minos[0]} (build for 17.0)")
    if subprocess.run(["otool", "-L", str(app / "gtav")], capture_output=True, text=True).stdout.count(
            "@rpath/gtav_game.dylib") != 1:
        bad.append("ios/gtav is not the shell build (it must load gtav_game.dylib)")
    if bad:
        sys.exit("iOS shell problems:\n" + "\n".join(bad))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--llvm", required=True)
    ap.add_argument("--expected", required=True)
    ap.add_argument("--licenses", required=True)
    ap.add_argument("--sdk", default=str(SDK / "out" / "install" / "mac-arm64"))
    ap.add_argument("--zip", action="store_true")
    ap.add_argument("--ios-shell", help="tools/ios/make_shell.sh output folder (the iPhone step's ios/)")
    ap.add_argument("--allow-newer-os", action="store_true", help="skip the macOS 15 floor check (testing)")
    a = ap.parse_args()
    sdk_install = Path(a.sdk)

    out = Path(a.out).resolve()
    if out.exists() and any(p.name != ".DS_Store" for p in out.iterdir()):
        if not (out / MARKER).is_file() or len(out.parts) < 3:
            sys.exit(f"refusing to clear {out}: not an earlier release folder")
        # Empty it in place: Finder writes .DS_Store into an open folder while it is removed.
        for p in out.iterdir():
            if p.is_dir() and not p.is_symlink():
                shutil.rmtree(p)
            else:
                p.unlink(missing_ok=True)
    out.mkdir(parents=True, exist_ok=True)

    app = out / "VMetal.app"
    shutil.copytree(LAUNCHER, app, symlinks=True)
    pkg = app / "Contents" / "Resources" / "gtav"
    files = [
        (BUILD / "gtav_fast", "gtav_fast", True),
        (sdk_install / "lib" / "librexruntime.dylib", "librexruntime.dylib", True),
        (sdk_install / "lib" / "librexgpu-xenos.dylib", "librexgpu-xenos.dylib", True),
        (sdk_install / "bin" / "rexglue", "rexglue", True),  # rpath @loader_path: librexruntime
        (sdk_install / "lib" / "libvulkan.1.dylib", "vulkan/lib/libvulkan.1.dylib", True),
        (sdk_install / "lib" / "libMoltenVK.dylib", "vulkan/lib/libMoltenVK.dylib", True),
        (sdk_install / "share" / "vulkan" / "icd.d" / "MoltenVK_icd.json",
         "vulkan/share/vulkan/icd.d/MoltenVK_icd.json", False),
        # Shader translation on the player's Mac (shader_compiler.cpp); copied to <game>/tools.
        (BUILD / "tools" / "XenosRecomp", "tools/shaders/XenosRecomp", True),
        (BUILD / "tools" / "dxc", "tools/shaders/dxc", True),
        (DXC / "lib" / "arm64" / "libdxcompiler.dylib", "tools/shaders/lib/libdxcompiler.dylib", True),
        (XR / "XenosRecomp" / "shader_common.h", "tools/shaders/shader_common.h", False),
        # Game library build inputs: our freestanding header, the hook list, the export lists.
        (FS / "gtav_pch.h", "tools/game_dll/fs/gtav_pch.h", False),
        (FS / "layout_check.h", "tools/game_dll/fs/layout_check.h", False),
        (FS / "game_dll.cpp", "tools/game_dll/fs/game_dll.cpp", False),
        (FS / "include" / "stdlib.h", "tools/game_dll/fs/include/stdlib.h", False),
        (FS / "include" / "malloc.h", "tools/game_dll/fs/include/malloc.h", False),
        (REPO / "tools" / "game_dll" / "libSystem.tbd", "tools/game_dll/libSystem.tbd", False),
        (BUILD / "game_interface" / "gtav_hooks.h", "tools/game_dll/interface/gtav_hooks.h", False),
        (BUILD / "game_interface" / "gtav_game.exports", "tools/game_dll/interface/gtav_game.exports", False),
        (BUILD / "game_interface" / "gtav_game.undefs", "tools/game_dll/interface/gtav_game.undefs", False),
        # Codegen inputs: function addresses and sizes only.
        (REPO / "gtav" / "gtav_manifest.toml", "tools/game_dll/gtav_manifest.toml", False),
        (REPO / "tools" / "game_dll" / "codegen.partition.json", "tools/game_dll/codegen.partition.json", False),
    ]
    for src, rel, exe in files:
        copy(src, pkg / rel, exe)
    copy(Path(a.expected), pkg / "tools/game_dll/expected.txt")
    # simde (MIT): the SSE-on-NEON headers the generated code compiles against, as in the SDK build.
    shutil.copytree(SDK / "thirdparty" / "simde" / "simde", pkg / "tools/game_dll/fs/include/simde",
                    ignore=shutil.ignore_patterns("*.md", "*.txt", ".*"))
    thin(pkg / "tools/shaders/lib/libdxcompiler.dylib")
    # libvulkan finds MoltenVK through the ICD manifest next to it (as in the dev build tree).
    subprocess.run(["strip", "-S", "-x"] + [str(pkg / f) for f in
                    ("gtav_fast", "librexruntime.dylib", "librexgpu-xenos.dylib",
                     "rexglue", "tools/shaders/XenosRecomp")], check=True, capture_output=True)

    ios_dir = None
    if a.ios_shell:  # tools/ios/make_shell.sh output: the iPhone step's inputs (install.cpp RunIphone)
        shutil.copytree(Path(a.ios_shell), pkg / "ios")
        ios_dir = pkg / "ios" / "VMetal.app"
        check_ios_shell(ios_dir)

    llvm = Path(a.llvm)
    copy(llvm / "bin" / "clang-19", pkg / "tools/llvm/bin/clang++", True)
    copy(llvm / "bin" / "lld", pkg / "tools/llvm/bin/ld64.lld", True)  # lld picks Mach-O from the name
    shutil.copytree(llvm / "lib" / "clang" / "19" / "include", pkg / "tools/llvm/lib/clang/19/include")

    lic = out / "LICENSES"
    for src, name in LICENSES:
        copy(src, lic / name)
    copy(Path(a.licenses) / "LLVM.txt", lic / "LLVM.txt")
    copy(Path(a.licenses) / "DirectXShaderCompiler.txt", lic / "DirectXShaderCompiler.txt")
    for base, names, prefix in ((SDK / "thirdparty", SDK_THIRDPARTY, "sdk-"), (XR / "thirdparty", XR_THIRDPARTY, "xenosrecomp-")):
        for n in names:
            dst = lic / "third_party" / (prefix + n.replace("/", "-") + ".txt")
            p = find_license(base / n)
            if p:
                copy(p, dst)
            elif notice := header_notice(base / n):
                dst.write_text(notice)
            else:
                sys.exit(f"no license found in {base / n}")
    for p in ((SDK / "thirdparty" / "moltenvk"),):
        if lp := find_license(p):
            copy(lp, lic / "third_party" / "sdk-moltenvk.txt")
    (lic / "third_party" / "FFmpeg-NOTICE.txt").write_text(FFMPEG_NOTICE)
    copy(REPO / "tools" / "release" / "README_MACOS.txt", out / "README.txt")
    shutil.copytree(lic, app / "Contents" / "Resources" / "LICENSES")

    if not a.allow_newer_os:
        check_macho(app, ios_dir)
    bad = [p for p in out.rglob("*") if p.is_file() and p.suffix.lower() in FORBIDDEN_EXT]
    if bad:
        sys.exit("forbidden files in release:\n" + "\n".join(str(p) for p in bad))

    # Ad-hoc signature, inside out (no --deep: it skips files outside the code locations).
    machos = [p for p in app.rglob("*") if p.is_file() and not p.is_symlink() and is_macho(p)
              and p != app / "Contents" / "MacOS" / "VMetal"]
    for p in machos:
        subprocess.run(["codesign", "--force", "--sign", "-", str(p)], check=True, capture_output=True)
    subprocess.run(["codesign", "--force", "--sign", "-", str(app)], check=True)
    subprocess.run(["codesign", "--verify", "--strict", str(app)], check=True)

    with open(app / "Contents" / "Info.plist", "rb") as f:
        version = plistlib.load(f).get("CFBundleShortVersionString", "?")
    (out / MARKER).write_text(f"V Metal release folder {version} (made by tools/release/make_release_macos.py)\n")

    total = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    count = sum(1 for p in out.rglob("*") if p.is_file())
    print(f"{count} files, {total / 2**20:.0f} MB -> {out}")
    if a.zip:
        z = out.parent / (out.name + ".zip")
        z.unlink(missing_ok=True)
        # No ._ AppleDouble entries (xattrs such as com.apple.provenance): unzipped off a Mac they
        # become real files (v0.2.0-macos had 1,873 of them; harmless on a Mac).
        subprocess.run(["ditto", "-c", "-k", "--norsrc", "--noextattr", "--noacl", "--keepParent", str(out), str(z)],
                       check=True)
        print(f"zip {z.stat().st_size / 2**20:.0f} MB -> {z}")


if __name__ == "__main__":
    main()
