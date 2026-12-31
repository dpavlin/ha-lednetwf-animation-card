# LEDnetWF Animation Card

A custom Home Assistant Lovelace card for LEDnetWF BLE lights that streams custom animations as `0x59` paint frames through the [`lednetwf_ble`](https://github.com/8none1/lednetwf_ble) integration's paint websocket API.

![LEDnetWF Animation Card](screenshot.png)

## Features

- 17 built-in animations: Rainbow, Rainbow chase, Chase, Comet, Sparkle, Christmas, Fire, Pulse, Wave, Candy Cane, Aurora, Snowfall, Fireworks, Meteor shower, Plasma, Twinkle stars, Sunset.
- Previous/next buttons and keyboard navigation.
- Play/pause, FPS slider (1–30), speed slider (0.25–3x), brightness slider (5–100%).
- Power toggle in the header (turns the light on/off; turning off stops the animation).
- Measured FPS displayed as a fixed-width number in the header (no reflow).
- Works with the `lednetwf_ble` paint API (`lednetwf_ble/paint/update`).

## Requirements

- Home Assistant with the [`lednetwf_ble`](https://github.com/8none1/lednetwf_ble) integration **v4.0.0 or later** (paint API support).
- A LEDnetWF light that supports painting (`0xA3`, `0xA4`, `0xA7`, `0xA9` product IDs; the card uses the light's `led_count` attribute).
- The light must be set up in Home Assistant and connected over Bluetooth.

## Installation

### HACS (recommended)

1. Open HACS → **Lovelace** (or **Frontend**).
2. Click the three-dot menu → **Custom repositories**.
3. Add `https://github.com/dpavlin/ha-lednetwf-animation-card` with category **Lovelace**.
4. Install **LEDnetWF Animation Card**.
5. Add the resource if HACS does not do it automatically:
   - URL: `/hacsfiles/ha-lednetwf-animation-card/lednetwf-animation-card.js`
   - Type: **JavaScript Module**
6. Reload the dashboard / hard-refresh.

### Manual

1. Copy `lednetwf-animation-card.js` to `/config/www/lednetwf-animation-card.js`.
2. In Home Assistant: **Settings → Dashboards → Resources → Add resource**:
   - URL: `/local/lednetwf-animation-card.js?v=1`
   - Type: **JavaScript Module**
3. Hard-refresh the dashboard.

## Configuration

Add the card to a dashboard (YAML mode or manual card):

```yaml
type: custom:lednetwf-animation-card
entity: light.living_room_lednetwf0200a362195c_195c
fps: 10          # optional, default 10, range 1-30
brightness: 100  # optional, default 100, range 5-100
speed: 1         # optional, default 1, range 0.25-3
```

Replace `entity` with your LEDnetWF light entity ID.

## Usage

- **Power toggle**: turns the light on/off. Turning off stops the animation.
- **Play/Pause**: starts/stops streaming frames. The last frame stays on the light when paused.
- **FPS**: frames per second sent to the light (1–30).
- **Speed**: animation speed multiplier (0.25–3x).
- **Brightness**: scales the RGB values of the generated frames (5–100%).
- **Measured FPS**: the number in the header shows the actual send rate while playing; `—` when paused.

### Keyboard shortcuts

Focus the card first (click it or Tab to it):

| Key | Action |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | previous / next animation |
| `Space` | play / pause |
| `-` / `+` | FPS -1 / +1 |
| `[` / `]` | brightness -5 / +5 |
| `PageUp` / `PageDown` | speed +0.25 / -0.25 |
| `Home` / `End` | first / last animation |

## Animations

| # | Name | Description |
| --- | --- | --- |
| 1 | Rainbow | Rotating rainbow along the strip |
| 2 | Rainbow chase | Rainbow comet with a fading tail |
| 3 | Chase | Cyan chase with a fading tail |
| 4 | Comet | Warm white comet with a long tail |
| 5 | Sparkle | Random colored sparkles |
| 6 | Christmas | Red/green bands with white twinkles |
| 7 | Fire | Flickering red/orange/yellow fire |
| 8 | Pulse | Whole strip breathing through hues |
| 9 | Wave | Moving rainbow brightness wave |
| 10 | Candy Cane | Red/white smooth stripes scrolling |
| 11 | Aurora | Green/teal/purple flowing waves |
| 12 | Snowfall | Drifting white/ice-blue twinkles on dark blue |
| 13 | Fireworks | Random bursts with expanding rings and flash |
| 14 | Meteor shower | Three colored comets with fading tails |
| 15 | Plasma | Smooth cyan/blue/purple/red sine plasma |
| 16 | Twinkle stars | Warm white/gold stars on deep blue |
| 17 | Sunset | Orange → pink → purple shifting gradient |

## How it works

The `lednetwf_ble` integration exposes a paint websocket API:

- `lednetwf_ble/paint/subscribe` — returns the current picture and LED count.
- `lednetwf_ble/paint/update` — applies pixels or a pattern string and sends a `0x59` frame to the light.

The card generates a pattern string for each frame and calls `lednetwf_ble/paint/update` with:

```json
{
  "type": "lednetwf_ble/paint/update",
  "entity_id": "light.living_room_lednetwf0200a362195c_195c",
  "pattern": "#FF0000*54",
  "replace": true,
  "full": true,
  "motion": { "name": "still" }
}
```

`motion: {name: "still"}` forces the controller's own motion off so the streamed picture is not animated by the device. The controller does not store custom effects; animations run while the card is playing.

The card advances the animation by a capped time step per frame (`MAX_ANIM_STEP = 0.1 s`), so if the BLE link is slower than 10 fps the animation slows down smoothly instead of skipping. A minimum 50 ms gap (`MIN_FRAME_GAP_MS`) is left between frames so other BLE devices get radio time.

## Troubleshooting

- **"Configuration error"**: the resource did not load. Check the resource URL and type (JavaScript Module), then hard-refresh. Bump the `?v=N` query string after updating the file.
- **`led_count_unknown`**: the light has not reported its LED count yet. Wait for the light to connect; the card uses the `led_count` attribute from the light state.
- **Light does not respond**: LEDnetWF lights accept one BLE connection at a time. Close the vendor app (ZENGGE / Magic Hue / Magic Home Pro) and any other Bluetooth connections.
- **Measured FPS shows `—`**: the card is paused or no frame has been measured yet.
- **Frames are slow**: BLE write latency and the controller's processing limit the achievable frame rate. Lower the FPS slider if needed.

## Development

The animations are defined in the `ANIMATIONS` array in `lednetwf-animation-card.js`. Each entry has:

```js
{
  id: 'my_effect',
  name: 'My Effect',
  fn: (t, n, opts) => {
    // t: time in seconds (already scaled by speed)
    // n: LED count
    // opts.brightness: 5-100
    // return an array of n [r, g, b] triples (0-255)
  },
}
```

Add your entry, run `node --check lednetwf-animation-card.js`, bump the resource `?v=N`, and redeploy.

## Credits

- [`8none1/lednetwf_ble`](https://github.com/8none1/lednetwf_ble) — Home Assistant integration and protocol documentation.
- [`8none1/zengge_lednetwf`](https://github.com/8none1/zengge_lednetwf) — retired predecessor with the original reverse engineering notes.
- [`rabidpaperclip/magichome2-ble`](https://github.com/rabidpaperclip/magichome2-ble) — archived BLE protocol docs + ESPHome integration for MagicHome2/SurpLife/YIQU lights.
- [`mjg59/python-zengge`](https://github.com/mjg59/python-zengge) — Python module for controlling Zengge Bluetooth LED bulbs.
- [`Bluetooth-Devices/led-ble`](https://github.com/Bluetooth-Devices/led-ble) — Python library for controlling a wide range of LED BLE devices.

## License

MIT — see [LICENSE](LICENSE).
