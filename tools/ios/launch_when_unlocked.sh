#!/bin/bash
# Waits for the phone to unlock, launches the app with its console, logs to $1 (default build/ios/run.log).
D=${DEVICE:?set DEVICE to your iPhone (xcrun devicectl list devices)}; B=${BUNDLE_ID:?set BUNDLE_ID to your app id, e.g. com.yourname.gtav}; L=${1:-build/ios/run.log}
until xcrun devicectl device info lockState --device $D 2>/dev/null | grep -q "passcodeRequired: false"; do sleep 3; done
exec xcrun devicectl device process launch --device $D --console --terminate-existing "$B" > "$L" 2>&1
