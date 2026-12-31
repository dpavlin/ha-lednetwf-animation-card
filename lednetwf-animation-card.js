/* LEDnetWF custom animation card: streams 0x59 paint frames over the
 * integration's paint websocket API.
 *
 * Config:
 *   type: custom:lednetwf-animation-card
 *   entity: light.living_room_lednetwf0200a362195c_195c
 *   fps: 10          # optional, default 10
 *   brightness: 100  # optional, default 100
 *   speed: 1         # optional, default 1
 *
 * Keyboard (focus the card first):
 *   ArrowLeft / ArrowRight   previous / next animation
 *   Space                    play / pause
 *   - / +                    FPS -1 / +1
 *   [ / ]                    brightness -5 / +5
 *   PageUp / PageDown        speed +0.25 / -0.25
 *   Home / End               first / last animation
 */

const WS_UPDATE = 'lednetwf_ble/paint/update';
// Maximum animation time advanced per frame (seconds). If the BLE link is
// slower than 10 fps, the animation slows down smoothly instead of skipping.
const MAX_ANIM_STEP = 0.1;
// Minimum gap between the end of one frame send and the next frame (ms), so
// other BLE devices get radio time.
const MIN_FRAME_GAP_MS = 50;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hsvToRgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function rgbToHex(rgb) {
  return '#' + rgb.map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
}

function colorsToPattern(colors) {
  const parts = [];
  let i = 0;
  while (i < colors.length) {
    const hex = rgbToHex(colors[i]);
    let j = i + 1;
    while (j < colors.length && rgbToHex(colors[j]) === hex) j++;
    const count = j - i;
    parts.push(count > 1 ? `${hex}*${count}` : hex);
    i = j;
  }
  return parts.join(',');
}

function scaleRgb(rgb, brightness) {
  const f = brightness / 100;
  return [rgb[0] * f, rgb[1] * f, rgb[2] * f];
}

function mixRgb(a, b, f) {
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const ANIMATIONS = [
  {
    id: 'rainbow',
    name: 'Rainbow',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const hue = (i / n) * 360 + t * 60;
        out.push(scaleRgb(hsvToRgb(hue, 1, 1), opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'rainbow_chase',
    name: 'Rainbow chase',
    fn: (t, n, opts) => {
      const out = [];
      const head = (t * 12) % n;
      const tail = 10;
      for (let i = 0; i < n; i++) {
        let d = (head - i + n) % n;
        if (d > tail) {
          out.push([0, 0, 0]);
        } else {
          const fade = 1 - d / tail;
          const hue = (i / n) * 360 + t * 120;
          out.push(scaleRgb(hsvToRgb(hue, 1, fade), opts.brightness));
        }
      }
      return out;
    },
  },
  {
    id: 'chase',
    name: 'Chase',
    fn: (t, n, opts) => {
      const out = [];
      const head = (t * 18) % n;
      const tail = 8;
      for (let i = 0; i < n; i++) {
        let d = (head - i + n) % n;
        if (d > tail) {
          out.push([0, 0, 0]);
        } else {
          const fade = 1 - d / tail;
          out.push(scaleRgb([0, 220, 255], fade * opts.brightness));
        }
      }
      return out;
    },
  },
  {
    id: 'comet',
    name: 'Comet',
    fn: (t, n, opts) => {
      const out = [];
      const head = (t * 10) % n;
      const tail = 16;
      for (let i = 0; i < n; i++) {
        let d = (head - i + n) % n;
        if (d > tail) {
          out.push([0, 0, 0]);
        } else {
          const fade = Math.pow(1 - d / tail, 2);
          out.push(scaleRgb([255, 240, 200], fade * opts.brightness));
        }
      }
      return out;
    },
  },
  {
    id: 'sparkle',
    name: 'Sparkle',
    fn: (t, n, opts) => {
      const out = [];
      const frame = Math.floor(t * 12);
      for (let i = 0; i < n; i++) {
        const r = hash(i * 13.7 + frame * 7.3);
        if (r > 0.82) {
          const hue = hash(i + frame) * 360;
          out.push(scaleRgb(hsvToRgb(hue, 0.3, 1), opts.brightness));
        } else {
          out.push([0, 0, 0]);
        }
      }
      return out;
    },
  },
  {
    id: 'christmas',
    name: 'Christmas',
    fn: (t, n, opts) => {
      const out = [];
      const shift = Math.floor(t * 4) % 6;
      const frame = Math.floor(t * 10);
      for (let i = 0; i < n; i++) {
        const band = Math.floor((i + shift) / 3) % 2;
        let rgb = band === 0 ? [255, 0, 0] : [0, 200, 0];
        // white twinkles
        if (hash(i * 5.1 + frame * 3.7) > 0.9) rgb = [255, 255, 255];
        out.push(scaleRgb(rgb, opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'fire',
    name: 'Fire',
    fn: (t, n, opts) => {
      const out = [];
      const frame = Math.floor(t * 15);
      for (let i = 0; i < n; i++) {
        const noise = hash(i * 3.1 + frame * 1.7);
        const wave = 0.5 + 0.5 * Math.sin(i * 0.7 + t * 6);
        const v = clamp(0.35 + 0.65 * noise * wave, 0, 1);
        const hue = 10 + 35 * noise;
        out.push(scaleRgb(hsvToRgb(hue, 1, v), opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'pulse',
    name: 'Pulse',
    fn: (t, n, opts) => {
      const out = [];
      const hue = (t * 40) % 360;
      const v = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3));
      const rgb = scaleRgb(hsvToRgb(hue, 1, v), opts.brightness);
      for (let i = 0; i < n; i++) out.push(rgb);
      return out;
    },
  },
  {
    id: 'wave',
    name: 'Wave',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const v = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(i * 0.5 - t * 4));
        const hue = (i / n) * 360 + t * 30;
        out.push(scaleRgb(hsvToRgb(hue, 1, v), opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'candy_cane',
    name: 'Candy Cane',
    fn: (t, n, opts) => {
      const out = [];
      const period = 6;
      for (let i = 0; i < n; i++) {
        const s = 0.5 + 0.5 * Math.sin((i + t * 8) * (2 * Math.PI / period));
        out.push(scaleRgb([255, 255 * s, 255 * s], opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'aurora',
    name: 'Aurora',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = Math.sin(i * 0.32 + t * 1.1);
        const b = Math.sin(i * 0.17 - t * 0.7 + 1.3);
        const c = Math.sin(i * 0.53 + t * 0.5 + 2.4);
        const v = 0.25 + 0.75 * (0.5 + 0.5 * a * b);
        const hue = 130 + 120 * (0.5 + 0.5 * c);
        out.push(scaleRgb(hsvToRgb(hue, 0.85, v), opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'snowfall',
    name: 'Snowfall',
    fn: (t, n, opts) => {
      const out = [];
      const drift = Math.floor(t * 2);
      for (let i = 0; i < n; i++) {
        const idx = (i - drift + n * 10) % n;
        const seed = hash(idx * 7.3 + 1.1);
        const phase = (t * (0.4 + seed * 0.8) + seed * 10) % 1;
        const tw = Math.pow(Math.max(0, Math.sin(phase * Math.PI)), 8);
        const base = [0, 8, 25];
        const white = [220, 240, 255];
        const rgb = [
          base[0] + (white[0] - base[0]) * tw,
          base[1] + (white[1] - base[1]) * tw,
          base[2] + (white[2] - base[2]) * tw,
        ];
        out.push(scaleRgb(rgb, opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'fireworks',
    name: 'Fireworks',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push([0, 0, 0]);
      const period = 1.1;
      const lifetime = 1.6;
      const kNow = Math.floor(t / period);
      for (let k = kNow - 1; k <= kNow; k++) {
        const t0 = k * period;
        const age = t - t0;
        if (age < 0 || age > lifetime) continue;
        const pos = hash(k * 3.7 + 0.5) * n;
        const hue = hash(k * 5.1 + 1.3) * 360;
        const color = hsvToRgb(hue, 1, 1);
        const radius = age * 18;
        const env = Math.max(0, 1 - age / lifetime);
        const flashEnv = Math.max(0, 1 - age / 0.25);
        for (let i = 0; i < n; i++) {
          const d = Math.abs(i - pos);
          const ring = Math.exp(-Math.pow((d - radius) / 2.2, 2)) * env;
          const flash = Math.exp(-Math.pow(d / 2.5, 2)) * flashEnv;
          const v = Math.min(1, ring + flash);
          if (v > 0.01) {
            out[i][0] += color[0] * v;
            out[i][1] += color[1] * v;
            out[i][2] += color[2] * v;
          }
        }
      }
      return out.map((rgb) => scaleRgb(rgb.map((x) => Math.min(255, x)), opts.brightness));
    },
  },
  {
    id: 'meteor_shower',
    name: 'Meteor shower',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push([0, 0, 0]);
      const comets = [
        { speed: 14, offset: 0, tail: 12, hue: 200 },
        { speed: 9, offset: 18, tail: 16, hue: 320 },
        { speed: 20, offset: 36, tail: 8, hue: 50 },
      ];
      for (const c of comets) {
        const head = ((t * c.speed + c.offset) % n + n) % n;
        const color = hsvToRgb(c.hue, 1, 1);
        for (let i = 0; i < n; i++) {
          const d = (head - i + n) % n;
          if (d > c.tail) continue;
          const fade = Math.pow(1 - d / c.tail, 2);
          out[i][0] += color[0] * fade;
          out[i][1] += color[1] * fade;
          out[i][2] += color[2] * fade;
        }
      }
      return out.map((rgb) => scaleRgb(rgb.map((x) => Math.min(255, x)), opts.brightness));
    },
  },
  {
    id: 'plasma',
    name: 'Plasma',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const x = (i / n) * Math.PI * 2;
        const p = (
          Math.sin(x * 2 + t * 1.1) +
          Math.sin(x * 3 - t * 0.8 + 1.7) +
          Math.sin(x * 1.5 + t * 0.6 + 3.1)
        ) / 3;
        const hue = 300 + 120 * p;
        const v = 0.6 + 0.4 * Math.sin(x * 4 + t * 1.7);
        out.push(scaleRgb(hsvToRgb(hue, 0.9, v), opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'twinkle_stars',
    name: 'Twinkle stars',
    fn: (t, n, opts) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const seed = hash(i * 9.1 + 2.3);
        const phase = (t * (0.25 + seed * 0.5) + seed * 10) % 1;
        const tw = Math.pow(Math.max(0, Math.sin(phase * Math.PI)), 6);
        const warm = hash(i * 4.7) > 0.7;
        const star = warm ? [255, 220, 150] : [220, 235, 255];
        const base = [0, 6, 24];
        const rgb = [
          base[0] + (star[0] - base[0]) * tw,
          base[1] + (star[1] - base[1]) * tw,
          base[2] + (star[2] - base[2]) * tw,
        ];
        out.push(scaleRgb(rgb, opts.brightness));
      }
      return out;
    },
  },
  {
    id: 'sunset',
    name: 'Sunset',
    fn: (t, n, opts) => {
      const out = [];
      const orange = [255, 120, 40];
      const pink = [255, 60, 140];
      const purple = [120, 40, 200];
      for (let i = 0; i < n; i++) {
        const u = ((i / n) + t * 0.05) % 1;
        let rgb;
        if (u < 0.5) rgb = mixRgb(orange, pink, u * 2);
        else rgb = mixRgb(pink, purple, (u - 0.5) * 2);
        const v = 0.7 + 0.3 * Math.sin(i * 0.3 + t * 0.8);
        out.push(scaleRgb(rgb.map((x) => x * v), opts.brightness));
      }
      return out;
    },
  },
];

class LednetwfAnimationCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._built = false;
    this._animIndex = 0;
    this._playing = false;
    this._timer = null;
    this._animTime = 0;
    this._lastTickTime = 0;
    this._frame = 0;
    this._fps = 10;
    this._brightness = 100;
    this._speed = 1;
    this._measuredFps = 0;
    this._lastFrameTime = 0;
    this._error = '';
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error('lednetwf-animation-card: "entity" is required');
    }
    this._config = config;
    this._fps = clamp(Number(config.fps ?? 10), 1, 30);
    this._brightness = clamp(Number(config.brightness ?? 100), 5, 100);
    this._speed = clamp(Number(config.speed ?? 1), 0.25, 3);
    if (this._built) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._built) this._update();
  }

  getCardSize() {
    return 4;
  }

  connectedCallback() {
    if (this._built) return;
    this._build();
    this._built = true;
    if (this._hass) this._update();
  }

  disconnectedCallback() {
    this._stop();
  }

  _build() {
    const root = this.shadowRoot;
    root.innerHTML = `
      <style>
        :host { display: block; }
        .card {
          background: var(--card-background-color, var(--ha-card-background, #fff));
          color: var(--primary-text-color, #000);
          border-radius: var(--ha-card-border-radius, 12px);
          box-shadow: var(--ha-card-box-shadow, 0 2px 4px rgba(0,0,0,0.2));
          padding: 16px;
          outline: none;
          font-family: var(--paper-font-body1_-_font-family, sans-serif);
        }
        .card:focus {
          box-shadow: 0 0 0 2px var(--primary-color, #03a9f4), var(--ha-card-box-shadow, 0 2px 4px rgba(0,0,0,0.2));
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          gap: 6px;
        }
        .name { font-size: 14px; font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .header-right { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
        .status { font-size: 13px; color: var(--secondary-text-color, #727272); white-space: nowrap; }
        .fps-rate {
          font-size: 13px;
          font-weight: 600;
          color: var(--secondary-text-color, #727272);
          width: 2em;
          text-align: right;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .switch {
          position: relative;
          display: inline-block;
          width: 40px;
          height: 22px;
          flex: 0 0 auto;
        }
        .switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }
        .switch .slider {
          position: absolute;
          cursor: pointer;
          top: 0; left: 0; right: 0; bottom: 0;
          background-color: var(--disabled-color, #b0b0b0);
          transition: .2s;
          border-radius: 22px;
        }
        .switch .slider:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 3px;
          bottom: 3px;
          background-color: #fff;
          transition: .2s;
          border-radius: 50%;
        }
        .switch input:checked + .slider {
          background-color: var(--primary-color, #03a9f4);
        }
        .switch input:checked + .slider:before {
          transform: translateX(18px);
        }
        .switch input:disabled + .slider {
          opacity: 0.4;
          cursor: default;
        }
        .anim-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .anim-info {
          flex: 1;
          text-align: center;
          min-width: 0;
        }
        .anim-name {
          font-size: 20px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .anim-index {
          font-size: 12px;
          color: var(--secondary-text-color, #727272);
          margin-top: 2px;
        }
        button {
          background: var(--secondary-background-color, #e0e0e0);
          color: var(--primary-text-color, #000);
          border: none;
          border-radius: 8px;
          padding: 10px 14px;
          font-size: 18px;
          line-height: 1;
          cursor: pointer;
          min-width: 44px;
        }
        button:hover:not(:disabled) { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
        button:disabled { opacity: 0.4; cursor: default; }
        .play-row {
          display: flex;
          justify-content: center;
          margin-top: 12px;
        }
        .play {
          font-size: 16px;
          padding: 10px 24px;
          min-width: 120px;
        }
        .play.playing { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
        .sliders {
          display: grid;
          gap: 8px;
          margin-top: 12px;
        }
        .slider-row {
          display: grid;
          grid-template-columns: 4.5em 1fr 2.5em;
          align-items: center;
          gap: 6px;
          font-size: 13px;
        }
        .slider-row label { color: var(--secondary-text-color, #727272); }
        .slider-row input[type=range] { width: 100%; min-width: 0; }
        .slider-row .val { text-align: right; font-weight: 600; white-space: nowrap; }
        .hint {
          margin-top: 10px;
          font-size: 11px;
          color: var(--secondary-text-color, #727272);
          text-align: center;
        }
        .error {
          margin-top: 8px;
          font-size: 12px;
          color: var(--error-color, #db4437);
          text-align: center;
        }
      </style>
      <div class="card" tabindex="0" role="group" aria-label="LEDnetWF animation selector">
        <div class="header">
          <span class="name"></span>
          <div class="header-right">
            <span class="status"></span>
            <span class="fps-rate" title="Measured frames per second"></span>
            <label class="switch" title="Power">
              <input class="power" type="checkbox" aria-label="Power">
              <span class="slider"></span>
            </label>
          </div>
        </div>
        <div class="anim-row">
          <button class="prev" aria-label="Previous animation">&#9664;</button>
          <div class="anim-info">
            <div class="anim-name"></div>
            <div class="anim-index"></div>
          </div>
          <button class="next" aria-label="Next animation">&#9654;</button>
        </div>
        <div class="play-row">
          <button class="play" aria-label="Play or pause">Play</button>
        </div>
        <div class="sliders">
          <div class="slider-row">
            <label>FPS</label>
            <input class="fps" type="range" min="1" max="30" step="1">
            <span class="val fps-val"></span>
          </div>
          <div class="slider-row">
            <label>Speed</label>
            <input class="speed" type="range" min="0.25" max="3" step="0.25">
            <span class="val speed-val"></span>
          </div>
          <div class="slider-row">
            <label>Brightness</label>
            <input class="brightness" type="range" min="5" max="100" step="5">
            <span class="val brightness-val"></span>
          </div>
        </div>
        <div class="hint">Focus card: &larr;/&rarr; animation, Space play/pause, &minus;/+ FPS, [/] brightness, PgUp/PgDn speed</div>
        <div class="error"></div>
      </div>
    `;

    this._card = root.querySelector('.card');
    this._name = root.querySelector('.name');
    this._status = root.querySelector('.status');
    this._fpsRate = root.querySelector('.fps-rate');
    this._animName = root.querySelector('.anim-name');
    this._animIndexEl = root.querySelector('.anim-index');
    this._prev = root.querySelector('.prev');
    this._next = root.querySelector('.next');
    this._play = root.querySelector('.play');
    this._powerToggle = root.querySelector('.power');
    this._fpsInput = root.querySelector('.fps');
    this._fpsVal = root.querySelector('.fps-val');
    this._speedInput = root.querySelector('.speed');
    this._speedVal = root.querySelector('.speed-val');
    this._brightnessInput = root.querySelector('.brightness');
    this._brightnessVal = root.querySelector('.brightness-val');
    this._errorEl = root.querySelector('.error');

    this._prev.addEventListener('click', () => this._changeAnimation(-1));
    this._next.addEventListener('click', () => this._changeAnimation(1));
    this._play.addEventListener('click', () => this._togglePlay());
    this._powerToggle.addEventListener('change', () => {
      const on = this._powerToggle.checked;
      if (!on) this._stop();
      this._hass.callService('light', on ? 'turn_on' : 'turn_off', {
        entity_id: this._config.entity,
      });
    });
    this._fpsInput.addEventListener('input', () => {
      this._fps = clamp(Number(this._fpsInput.value), 1, 30);
      this._update();
    });
    this._speedInput.addEventListener('input', () => {
      this._speed = clamp(Number(this._speedInput.value), 0.25, 3);
      this._update();
    });
    this._brightnessInput.addEventListener('input', () => {
      this._brightness = clamp(Number(this._brightnessInput.value), 5, 100);
      this._update();
    });

    this._card.addEventListener('keydown', (ev) => {
      switch (ev.key) {
        case 'ArrowLeft':
          ev.preventDefault();
          this._changeAnimation(-1);
          break;
        case 'ArrowRight':
          ev.preventDefault();
          this._changeAnimation(1);
          break;
        case ' ':
          ev.preventDefault();
          this._togglePlay();
          break;
        case '-':
        case '_':
          ev.preventDefault();
          this._fps = clamp(this._fps - 1, 1, 30);
          this._update();
          break;
        case '+':
        case '=':
          ev.preventDefault();
          this._fps = clamp(this._fps + 1, 1, 30);
          this._update();
          break;
        case '[':
          ev.preventDefault();
          this._brightness = clamp(this._brightness - 5, 5, 100);
          this._update();
          break;
        case ']':
          ev.preventDefault();
          this._brightness = clamp(this._brightness + 5, 5, 100);
          this._update();
          break;
        case 'PageUp':
          ev.preventDefault();
          this._speed = clamp(this._speed + 0.25, 0.25, 3);
          this._update();
          break;
        case 'PageDown':
          ev.preventDefault();
          this._speed = clamp(this._speed - 0.25, 0.25, 3);
          this._update();
          break;
        case 'Home':
          ev.preventDefault();
          this._animIndex = 0;
          this._update();
          break;
        case 'End':
          ev.preventDefault();
          this._animIndex = ANIMATIONS.length - 1;
          this._update();
          break;
      }
    });
  }

  _update() {
    if (!this._hass || !this._config) return;
    const state = this._hass.states[this._config.entity];
    const anim = ANIMATIONS[this._animIndex];
    this._name.textContent = state?.attributes?.friendly_name || this._config.entity;
    this._status.textContent = state
      ? (state.state === 'on' ? 'On' : state.state === 'off' ? 'Off' : state.state)
      : 'Unavailable';
    this._fpsRate.textContent = this._playing && this._measuredFps > 0
      ? `${Math.round(this._measuredFps)}`
      : '—';
    this._animName.textContent = anim.name;
    this._animIndexEl.textContent = `${this._animIndex + 1} / ${ANIMATIONS.length}`;
    this._play.textContent = this._playing ? 'Pause' : 'Play';
    this._play.classList.toggle('playing', this._playing);
    this._powerToggle.checked = state?.state === 'on';
    this._powerToggle.disabled = !state || state.state === 'unavailable';
    this._fpsInput.value = this._fps;
    this._fpsVal.textContent = `${this._fps}`;
    this._speedInput.value = this._speed;
    this._speedVal.textContent = `${this._speed.toFixed(2)}x`;
    this._brightnessInput.value = this._brightness;
    this._brightnessVal.textContent = `${this._brightness}%`;
    this._errorEl.textContent = this._error;
  }

  _changeAnimation(delta) {
    this._animIndex = (this._animIndex + delta + ANIMATIONS.length) % ANIMATIONS.length;
    this._update();
  }

  _togglePlay() {
    if (this._playing) {
      this._stop();
    } else {
      this._start();
    }
    this._update();
  }

  _start() {
    if (this._playing) return;
    this._playing = true;
    this._error = '';
    this._animTime = 0;
    this._lastTickTime = 0;
    this._frame = 0;
    this._lastFrameTime = 0;
    this._measuredFps = 0;
    this._tick();
  }

  _stop() {
    this._playing = false;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }

  _ledCount() {
    const state = this._hass?.states?.[this._config.entity];
    const n = Number(state?.attributes?.led_count);
    return Number.isFinite(n) && n > 0 ? n : 54;
  }

  async _tick() {
    if (!this._playing) return;
    const now = performance.now();
    const dt = this._lastTickTime ? (now - this._lastTickTime) / 1000 : 0;
    this._lastTickTime = now;
    this._animTime += Math.max(0, Math.min(dt, MAX_ANIM_STEP)) * this._speed;
    const t = this._animTime;
    const n = this._ledCount();
    const anim = ANIMATIONS[this._animIndex];
    const colors = anim.fn(t, n, { brightness: this._brightness });
    const pattern = colorsToPattern(colors);

    const t0 = performance.now();
    try {
      await this._hass.callWS({
        type: WS_UPDATE,
        entity_id: this._config.entity,
        pattern,
        replace: true,
        full: true,
        motion: { name: 'still' },
      });
      this._error = '';
    } catch (e) {
      this._error = e?.message || String(e);
      this._playing = false;
      this._update();
      return;
    }
    const elapsed = performance.now() - t0;
    if (this._lastFrameTime) {
      const dt = now - this._lastFrameTime;
      if (dt > 0) {
        const inst = 1000 / dt;
        this._measuredFps = this._measuredFps ? this._measuredFps * 0.8 + inst * 0.2 : inst;
      }
    }
    this._lastFrameTime = now;
    this._frame += 1;
    this._update();

    if (!this._playing) return;
    const interval = 1000 / this._fps;
    const delay = Math.max(MIN_FRAME_GAP_MS, interval - elapsed);
    this._timer = setTimeout(() => this._tick(), delay);
  }
}

customElements.define('lednetwf-animation-card', LednetwfAnimationCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'lednetwf-animation-card',
  name: 'LEDnetWF Animation Card',
  description: 'Custom animations streamed as 0x59 paint frames to LEDnetWF lights.',
});
