# Changelog

## 1.0.1 (2026-12-31)

- Smooth animation timing: advance by a capped time step per frame so slow BLE links slow the animation down instead of skipping.
- Leave a minimum 50 ms gap between frames so other BLE devices get radio time.

## 1.0.0 (2026-12-26)

- Initial release.
- 17 built-in animations: Rainbow, Rainbow chase, Chase, Comet, Sparkle, Christmas, Fire, Pulse, Wave, Candy Cane, Aurora, Snowfall, Fireworks, Meteor shower, Plasma, Twinkle stars, Sunset.
- Previous/next buttons and keyboard navigation.
- Play/pause, FPS slider (1–30), speed slider (0.25–3x), brightness slider (5–100%).
- Power toggle in the header.
- Fixed-width measured FPS number in the header.
- Streams `0x59` paint frames via `lednetwf_ble/paint/update`.
