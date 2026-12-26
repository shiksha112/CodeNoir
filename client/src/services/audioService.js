let ctx,
  master,
  rain,
  ticks = 0;
export const defaults = {
  mute: true,
  volume: 0.3,
  ui: true,
  effects: true,
  ambience: false,
};
let prefs = defaults;
function safe(fn) {
  try {
    fn();
  } catch {
    /* Audio is optional. */
  }
}
function noise(duration, volume, loop = false) {
  const rate = ctx.sampleRate,
    b = ctx.createBuffer(1, Math.floor(rate * duration), rate),
    samples = b.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] = (Math.random() * 2 - 1) * (loop ? 1 : 1 - i / samples.length);
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    g = ctx.createGain();
  filter.frequency.value = loop ? 1100 : 1700;
  src.buffer = b;
  src.loop = loop;
  g.gain.value = volume;
  src.connect(filter).connect(g).connect(master);
  let lfo;
  if (loop) {
    lfo = ctx.createOscillator();
    lfo.frequency.value = 0.16;
    const amp = ctx.createGain();
    amp.gain.value = 0.025;
    lfo.connect(amp).connect(g.gain);
    lfo.start();
  }
  src.start();
  return () => {
    src.stop();
    lfo?.stop();
  };
}
export function configure(sound) {
  prefs = { ...defaults, ...sound };
  safe(() => {
    if (!ctx) return;
    master.gain.value = prefs.mute ? 0 : prefs.volume;
    if (document.hidden || prefs.mute) {
      ctx.suspend()?.catch(() => {});
      return;
    }
    ctx.resume()?.catch(() => {});
    if (prefs.ambience && !rain) rain = noise(2, 0.09, true);
    if (!prefs.ambience && rain) {
      rain();
      rain = null;
    }
  });
}
export function gesture() {
  safe(() => {
    if (prefs.mute || !window.AudioContext) return;
    if (!ctx) {
      ctx = new window.AudioContext();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    configure(prefs);
  });
}
const notes = {
  click: [620],
  typeTick: [370],
  paper: [],
  pin: [850, 490],
  stamp: [81],
  success: [440, 660],
  error: [210, 130],
  unlock: [392, 494, 587],
  rankUp: [330, 440, 554, 660],
};
export function play(name) {
  safe(() => {
    if (
      !ctx ||
      document.hidden ||
      prefs.mute ||
      !prefs[["click", "typeTick"].includes(name) ? "ui" : "effects"]
    )
      return;
    if (name === "typeTick" && ++ticks % 3) return;
    if (name === "stamp" || name === "paper") noise(0.14, 0.22);
    notes[name]?.forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + 0.085 * i,
        len = name === "typeTick" || name === "click" ? 0.033 : 0.18;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(name === "typeTick" ? 0.035 : 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + len);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + len);
    });
  });
}
export function useSound() {
  return { play };
}
