set dotenv-filename := ".env.ios"

# Start the development server.
dev:
  bun run dev

# Run typecheck, unit tests, simulations, core purity, and lint.
check:
  bun run check

# Run unit tests. Arguments go to Vitest: `just unit tests/unit/bay.test.ts`.
unit *args:
  bun run unit {{args}}

# Run all deterministic simulations.
sim:
  bun run sim

# Run browser end-to-end tests. Arguments go to Playwright:
# `just e2e bay.spec --project=chromium`, `just e2e --last-failed`.
e2e *args:
  bun run e2e {{args}}

# Run only the specs that draw. They need a real GPU, so CI leaves them to us.
render:
  bun run e2e --project=chromium --grep @render

# Build production and harness bundles and check both hook directions.
build:
  bun run build

# Build the harness and sync it into the native shell.
ios-sync:
  bun run build:harness
  CLOVERHOLLOW_WEB_DIR=dist-harness bunx cap sync ios

# Build, install, and launch the harness on the iPhone 17 simulator.
ios-sim:
  just ios-sync
  bun tools/ios/run.ts

# Run the Xcode project in the native IDE.
ios-open:
  open ios/App/App.xcodeproj

# Run the automated AXe-backed native smoke test.
ios-smoke:
  just ios-sim
  bun tools/ios/smoke.ts

# Compile the production game for a real iOS device (unsigned; proves the arm64 build).
ios-device-build:
  bun tools/ios/device.ts

# Build the production game with free personal-team signing and install it on
# the connected iOS device. Needs CLOVERHOLLOW_TEAM_ID (see .env.ios.example).
ios-device:
  bun tools/ios/device.ts --install

# Compile the harness (QA) game for a real iOS device (unsigned; includes QA tools).
ios-device-dev-build:
  bun tools/ios/device.ts --harness

# Copy the test build's flight log off the iOS device and show what led up to each crash.
ios-flight:
  bun tools/ios/flight.ts

# Sign and install the harness (QA) on the connected iOS device; needs CLOVERHOLLOW_TEAM_ID.
ios-device-dev:
  bun tools/ios/device.ts --install --harness
