# VMetal.app: the macOS launcher. First-run setup (the player's own discs + title update 27 -> data/,
# and gtav_game.dylib built from them), the game launcher, and "Build for iPhone" (src/main_mac.mm).
cmake_minimum_required(VERSION 3.25)
project(gtav_launcher LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# VMetal.app: the launcher is the bundle's executable; the package (gtav_fast, dylibs, rexglue,
# tools/) goes to Contents/Resources/gtav (tools/release/make_release_macos.py).
enable_language(OBJCXX)
add_executable(gtav_launcher MACOSX_BUNDLE
    src/main_mac.mm
    src/install.cpp
    src/sources.cpp)
set_target_properties(gtav_launcher PROPERTIES
    OUTPUT_NAME VMetal
    MACOSX_BUNDLE_INFO_PLIST ${CMAKE_CURRENT_SOURCE_DIR}/src/Info.plist.in
    XCODE_ATTRIBUTE_CLANG_ENABLE_OBJC_ARC YES)
# The app icon: our V (docs/art/icon-mac.png, drawn by docs/art/banner.html?icon=mac) as AppIcon.icns.
set(GTAV_ICON_PNG ${CMAKE_CURRENT_SOURCE_DIR}/../docs/art/icon-mac.png)
set(GTAV_ICNS ${CMAKE_CURRENT_BINARY_DIR}/AppIcon.icns)
add_custom_command(OUTPUT ${GTAV_ICNS}
    COMMAND ${CMAKE_COMMAND} -E rm -rf AppIcon.iconset
    COMMAND ${CMAKE_COMMAND} -E make_directory AppIcon.iconset
    COMMAND sips -z 16 16 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_16x16.png
    COMMAND sips -z 32 32 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_16x16@2x.png
    COMMAND sips -z 32 32 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_32x32.png
    COMMAND sips -z 64 64 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_32x32@2x.png
    COMMAND sips -z 128 128 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_128x128.png
    COMMAND sips -z 256 256 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_128x128@2x.png
    COMMAND sips -z 256 256 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_256x256.png
    COMMAND sips -z 512 512 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_256x256@2x.png
    COMMAND sips -z 512 512 ${GTAV_ICON_PNG} --out AppIcon.iconset/icon_512x512.png
    COMMAND ${CMAKE_COMMAND} -E copy ${GTAV_ICON_PNG} AppIcon.iconset/icon_512x512@2x.png
    COMMAND iconutil -c icns AppIcon.iconset -o ${GTAV_ICNS}
    DEPENDS ${GTAV_ICON_PNG} WORKING_DIRECTORY ${CMAKE_CURRENT_BINARY_DIR} VERBATIM)
target_sources(gtav_launcher PRIVATE ${GTAV_ICNS})
set_source_files_properties(${GTAV_ICNS} PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
target_compile_options(gtav_launcher PRIVATE $<$<COMPILE_LANGUAGE:OBJCXX>:-fobjc-arc>)
target_link_libraries(gtav_launcher PRIVATE "-framework Cocoa" "-framework UniformTypeIdentifiers")

# "Build for iPhone" (RunIphone) translates the shaders with the uniform-buffer rewrite (a C++ port of
# tools/shaders/ubo_constants.py, in adreno_shader_fix.cpp).
target_sources(gtav_launcher PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/../gtav/src/native/adreno_shader_fix.cpp)
