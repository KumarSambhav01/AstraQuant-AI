/** A soft two-note sound (Web Audio, no file): "I heard my name". */
export function playChime(): void {
  if (typeof window === "undefined") return;

  const Context =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return;

  try {
    const context = new Context();
    const start = context.currentTime;

    [660, 880].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = start + index * 0.11;

      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.06, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.24);
    });

    window.setTimeout(() => void context.close().catch(() => undefined), 600);
  } catch {
    // No sound is fine: the panel still opens.
  }
}
