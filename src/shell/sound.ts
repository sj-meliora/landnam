// 바닷가 농장의 배경 소리: 파도, 바람, 모닥불. 녹음한 소리 없이 잡음을 걸러서 만든다.
// 지켜보는 재미를 위한 것이고, 사용자가 켰을 때에만 난다.

export interface Mix {
  /** 화면이 바다에 가까운 정도 (0~1). */
  readonly sea: number;
  /** 화면이 모닥불에 가까운 정도 (0~1). */
  readonly fire: number;
  /** 바람의 세기 (0~1). 겨울에 세다. */
  readonly wind: number;
}

export interface Ambience {
  /** 소리를 켜거나 끈다. 켜졌는지를 돌려준다. */
  toggle(): boolean;
  /** 화면이 비추는 곳에 맞춰 소리의 섞임을 바꾼다. */
  mix(mix: Mix): void;
  /** 앱이 화면에서 사라지면 멈추고, 돌아오면 잇는다. */
  pause(hidden: boolean): void;
}

interface Voices {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly sea: GainNode;
  readonly wind: GainNode;
  readonly fire: GainNode;
  readonly noise: AudioBuffer;
  crackle: number;
}

function makeNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** 잡음을 걸러서 한 갈래의 소리를 만든다. 느린 떨림(sway)이 크기를 천천히 오르내리게 한다. */
function layer(
  voices: Pick<Voices, 'context' | 'noise'>,
  out: AudioNode,
  type: BiquadFilterType,
  frequency: number,
  level: number,
  swayHz: number,
  swayDepth: number,
): void {
  const { context, noise } = voices;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.loopStart = Math.random() * 2;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = 0.7;
  const gain = context.createGain();
  gain.gain.value = level;
  const sway = context.createOscillator();
  sway.frequency.value = swayHz;
  const depth = context.createGain();
  depth.gain.value = level * swayDepth;
  sway.connect(depth).connect(gain.gain);
  source.connect(filter).connect(gain).connect(out);
  source.start(0, Math.random() * 3);
  sway.start();
}

function start(): Voices {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  const sea = context.createGain();
  const wind = context.createGain();
  const fire = context.createGain();
  for (const node of [sea, wind, fire]) {
    node.gain.value = 0;
    node.connect(master);
  }
  const voices: Voices = { context, master, sea, wind, fire, noise: makeNoise(context), crackle: 0 };
  // 파도: 낮게 밀려오는 소리와, 부서지는 물소리가 서로 다른 박자로 오르내린다.
  layer(voices, sea, 'lowpass', 420, 0.5, 0.11, 0.75);
  layer(voices, sea, 'bandpass', 1500, 0.12, 0.083, 0.9);
  // 바람
  layer(voices, wind, 'bandpass', 320, 0.22, 0.05, 0.8);
  layer(voices, wind, 'bandpass', 700, 0.06, 0.13, 0.9);
  // 모닥불이 타는 낮은 소리
  layer(voices, fire, 'lowpass', 160, 0.3, 0.7, 0.4);
  return voices;
}

/** 모닥불의 장작이 튀는 소리를 한 번 낸다. */
function crackle(voices: Voices): void {
  const { context, noise, fire } = voices;
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1200 + Math.random() * 2500;
  const gain = context.createGain();
  const now = context.currentTime;
  const length = 0.012 + Math.random() * 0.04;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.1 + Math.random() * 0.3, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.001, now + length);
  source.connect(filter).connect(gain).connect(fire);
  source.start(now, Math.random() * 3, length + 0.01);
}

export function createAmbience(): Ambience {
  let voices: Voices | null = null;
  let on = false;
  return {
    toggle() {
      on = !on;
      if (on && !voices) {
        voices = start();
        const made = voices;
        made.crackle = window.setInterval(() => {
          if (on && made.context.state === 'running' && Math.random() < 0.55) crackle(made);
        }, 130);
      }
      if (voices) {
        if (on) void voices.context.resume();
        voices.master.gain.setTargetAtTime(on ? 0.9 : 0, voices.context.currentTime, 0.4);
      }
      return on;
    },
    mix(mix) {
      if (!voices || !on) return;
      const now = voices.context.currentTime;
      voices.sea.gain.setTargetAtTime(0.12 + mix.sea * 0.88, now, 0.5);
      voices.fire.gain.setTargetAtTime(mix.fire, now, 0.3);
      voices.wind.gain.setTargetAtTime(0.25 + mix.wind * 0.75, now, 1.5);
    },
    pause(hidden) {
      if (!voices) return;
      if (hidden) void voices.context.suspend();
      else if (on) void voices.context.resume();
    },
  };
}
