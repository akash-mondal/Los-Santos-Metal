# GTAV.app: the macOS launcher. First-run setup (the player's own discs + title update 27 -> data/,
# and gtav_game.dylib built from them), the game launcher, and "Build for iPhone" (src/main_mac.mm).
cmake_minimum_required(VERSION 3.25)
project(gtav_launcher LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# GTAV.app: the launcher is the bundle's executable; the package (gtav_fast, dylibs, rexglue,
# tools/) goes to Contents/Resources/gtav (tools/release/make_release_macos.py).
enable_language(OBJCXX)
add_executable(gtav_launcher MACOSX_BUNDLE
    src/main_mac.mm
    src/install.cpp
    src/sources.cpp)
set_target_properties(gtav_launcher PROPERTIES
    OUTPUT_NAME GTAV
    MACOSX_BUNDLE_INFO_PLIST ${CMAKE_CURRENT_SOURCE_DIR}/src/Info.plist.in
    XCODE_ATTRIBUTE_CLANG_ENABLE_OBJC_ARC YES)
target_compile_options(gtav_launcher PRIVATE $<$<COMPILE_LANGUAGE:OBJCXX>:-fobjc-arc>)
target_link_libraries(gtav_launcher PRIVATE "-framework Cocoa" "-framework UniformTypeIdentifiers")

# "Build for iPhone" (RunIphone) translates the shaders with the uniform-buffer rewrite (a C++ port of
# tools/shaders/ubo_constants.py, in adreno_shader_fix.cpp).
target_sources(gtav_launcher PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/../gtav/src/native/adreno_shader_fix.cpp)
