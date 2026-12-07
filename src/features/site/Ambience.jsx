import { useEffect, useRef, useState } from 'react';

export function useAmbience(quiet) {
  const sound = useRef(null);
  const [playing, setPlaying] = useState(false);
  useEffect(
    () => () => {
      sound.current?.context.close();
    },
    [],
  );
  useEffect(() => {
    const audio = sound.current;
    if (audio) audio.filter.frequency.setTargetAtTime(quiet ? 310 : 1000, audio.context.currentTime, 0.25);
  }, [quiet]);

  async function toggle() {
    try {
      if (!sound.current) {
        const context = new AudioContext();
        const volume = context.createGain();
        volume.gain.value = 0;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1000;
        filter.connect(volume).connect(context.destination);
        [110, 164.81, 220, 277.18].forEach((frequency, index) => {
          const wave = context.createOscillator();
          const level = context.createGain();
          wave.frequency.value = frequency;
          wave.type = index === 1 ? 'triangle' : 'sine';
          level.gain.value = 0.24 / (index + 1);
          wave.connect(level).connect(filter);
          wave.start();
        });
        sound.current = { context, filter, volume };
      }
      const { context, volume } = sound.current;
      await context.resume();
      volume.gain.setTargetAtTime(playing ? 0 : 0.24, context.currentTime, 0.25);
      setPlaying(!playing);
    } catch {
      setPlaying(false);
    }
  }
  return { playing, toggle };
}
