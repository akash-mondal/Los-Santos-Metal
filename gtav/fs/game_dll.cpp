// gtav - entry point of the game DLL (Linux: gtav_game.so) built on the player's machine (see gtav_pch.h).
#include "gtav_pch.h"

#define GTAVFS_EXPORT __attribute__((visibility("default")))

extern "C" GTAVFS_EXPORT const rex::PPCImageInfo* gtav_game_image_config() {
  return &PPCImageConfig;
}
