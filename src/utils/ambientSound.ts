class AmbientMuseumAudio {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private playing = false;

  toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  start() {
    if (this.playing) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.gain = this.ctx.createGain();
    this.gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.gain.gain.exponentialRampToValueAtTime(0.045, this.ctx.currentTime + 2.4);
    this.gain.connect(this.ctx.destination);

    // Warm Dmaj9 ambient museum pad (D3, A3, F#4, E4)
    const freqs = [146.83, 220.0, 369.99, 329.63];
    this.oscillators = freqs.map((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 640;

      const subGain = this.ctx!.createGain();
      subGain.gain.value = 0.22 / (idx + 1);

      osc.connect(filter);
      filter.connect(subGain);
      subGain.connect(this.gain!);
      osc.start();
      return osc;
    });

    this.playing = true;
  }

  stop() {
    if (!this.playing) return;
    try {
      this.oscillators.forEach((osc) => osc.stop());
      this.ctx?.close();
    } catch {
      // Ignore audio cleanup errors
    }
    this.oscillators = [];
    this.ctx = null;
    this.gain = null;
    this.playing = false;
  }
}

export const museumAudio = new AmbientMuseumAudio();
