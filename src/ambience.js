// Sonido opcional de selva nocturna, sintetizado con Web Audio (sin archivos): rumor de fondo,
// grillos en tres puntos del espacio y ranas a lo lejos. Apagado por defecto; solo suena tras un clic.
let ctx = null;
let master = null;
let timers = [];

function brownNoise() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return buffer;
}

function bed() {
  const source = ctx.createBufferSource();
  source.buffer = brownNoise();
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 600;
  const gain = ctx.createGain();
  gain.gain.value = 0.35;
  source.connect(filter).connect(gain).connect(master);
  source.start();
}

const later = (fn, ms) => timers.push(setTimeout(fn, ms));

// Grillo: ráfagas de 3–6 pulsos cortos, cada uno con su paneo y tono.
function cricket(pan, freq) {
  const loop = () => {
    const t = ctx.currentTime + 0.05;
    const pulses = 3 + Math.floor(Math.random() * 4);
    const osc = ctx.createOscillator();
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    osc.connect(gain).connect(panner).connect(master);
    for (let i = 0; i < pulses; i++) {
      const s = t + i * 0.045;
      gain.gain.setValueAtTime(0, s);
      gain.gain.linearRampToValueAtTime(0.045, s + 0.008);
      gain.gain.linearRampToValueAtTime(0, s + 0.03);
    }
    osc.start(t);
    osc.stop(t + pulses * 0.045 + 0.05);
    later(loop, 350 + Math.random() * 900);
  };
  loop();
}

// Rana: 2–4 croares graves que caen de tono, cada pocos segundos.
function frog(pan) {
  const loop = () => {
    const t = ctx.currentTime + 0.05;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(master);
    const calls = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < calls; i++) {
      const s = t + i * 0.22;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, s);
      osc.frequency.exponentialRampToValueAtTime(260, s + 0.12);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 700;
      filter.Q.value = 4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, s);
      gain.gain.linearRampToValueAtTime(0.12, s + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.15);
      osc.connect(filter).connect(gain).connect(panner);
      osc.start(s);
      osc.stop(s + 0.17);
    }
    later(loop, 3500 + Math.random() * 6000);
  };
  later(loop, 1500 + Math.random() * 3000);
}

export function initAmbience(button) {
  if (!button || !window.AudioContext) {
    if (button) button.hidden = true;
    return;
  }
  let on = false;
  const play = () => {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      bed();
    }
    ctx.resume();
    if (!timers.length) {
      cricket(-0.6, 4600);
      cricket(0.5, 5200);
      cricket(0.1, 3900);
      frog(-0.3);
      frog(0.7);
    }
    master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.6);
  };
  const pause = () => {
    if (!ctx) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    timers.forEach(clearTimeout);
    timers = [];
    setTimeout(() => { if (!on || document.hidden) ctx.suspend(); }, 1200);
  };
  button.addEventListener('click', () => {
    on = !on;
    button.setAttribute('aria-pressed', String(on));
    if (on) play(); else pause();
  });
  // No suena con la pestaña oculta.
  document.addEventListener('visibilitychange', () => {
    if (!on) return;
    if (document.hidden) pause(); else play();
  });
}
