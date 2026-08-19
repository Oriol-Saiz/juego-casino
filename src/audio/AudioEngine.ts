import * as Tone from 'tone';

/**
 * ---------------------------------------------------------------------------
 *  MOTOR DE AUDIO
 * ---------------------------------------------------------------------------
 *  Todo el sonido del juego esta SINTETIZADO en codigo: no hay ni un fichero de
 *  audio en el proyecto. Cada efecto es un oscilador, un envolvente y un filtro,
 *  igual que en un sintetizador de verdad.
 *
 *  Dos reglas que impone el navegador y que hay que respetar:
 *   1. El audio no puede empezar sin que el usuario haya tocado la pantalla.
 *      Por eso existe `unlock()`, que se llama en el primer clic.
 *   2. Si se crean sintetizadores en cada disparo, la memoria se va al garete.
 *      Aqui se crean UNA vez y se reutilizan.
 * ---------------------------------------------------------------------------
 */

class AudioEngine {
  private ready = false;
  private unlocking = false;

  /** Bus maestro con compresor y un poco de reverb de sala. */
  private master?: Tone.Gain;
  private compressor?: Tone.Compressor;
  private reverb?: Tone.Reverb;

  private clickSynth?: Tone.MetalSynth;
  private coinSynth?: Tone.Synth;
  private tickSynth?: Tone.Synth;
  private reelSynth?: Tone.MembraneSynth;
  private noise?: Tone.NoiseSynth;
  private leadSynth?: Tone.PolySynth<Tone.Synth>;
  private bassSynth?: Tone.Synth;
  private sweepSynth?: Tone.Synth;

  /** Motor del cohete: un zumbido continuo cuyo tono sube con el multiplicador. */
  private engineSynth?: Tone.Synth;
  private engineFilter?: Tone.Filter;
  private engineOn = false;
  /** Ruido grave para explosiones. */
  private boomSynth?: Tone.MembraneSynth;
  private blastNoise?: Tone.NoiseSynth;

  private musicLoop?: Tone.Loop;
  private musicStep = 0;
  private musicOn = false;

  private sfxEnabled = true;
  private musicEnabled = true;

  /** Pulso de la musica, para que la marquesina parpadee a compas. */
  private beatListeners = new Set<(step: number) => void>();

  get isReady(): boolean {
    return this.ready;
  }

  /**
   * Arranca el contexto de audio. Hay que llamarlo desde un gesto del usuario
   * (un clic o un toque), porque los navegadores no dejan sonar nada antes.
   */
  async unlock(): Promise<void> {
    if (this.ready || this.unlocking) return;
    this.unlocking = true;
    try {
      await Tone.start();
      this.build();
      this.ready = true;
      if (this.musicEnabled) this.startMusic();
    } catch {
      // Sin audio el juego se juega igual: nunca debe bloquear nada.
    } finally {
      this.unlocking = false;
    }
  }

  private build(): void {
    this.master = new Tone.Gain(0.85).toDestination();
    this.compressor = new Tone.Compressor({ threshold: -18, ratio: 3.5 }).connect(this.master);
    this.reverb = new Tone.Reverb({ decay: 1.7, wet: 0.16 }).connect(this.compressor);

    // Palanca y botones: golpe metalico corto.
    this.clickSynth = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.07, release: 0.02 },
      harmonicity: 4.1,
      modulationIndex: 18,
      resonance: 3800,
      octaves: 1.2,
      volume: -26,
    }).connect(this.compressor);

    // Monedas: campanilla brillante.
    this.coinSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.14, sustain: 0, release: 0.08 },
      volume: -16,
    }).connect(this.reverb);

    // Tick del contador de creditos: click seco y agudo.
    this.tickSynth = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
      volume: -30,
    }).connect(this.compressor);

    // Parada de rodillo: golpe con cuerpo, como un tope mecanico.
    this.reelSynth = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 3,
      envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.05 },
      volume: -14,
    }).connect(this.compressor);

    // Ruido: el zumbido de los rodillos girando y los golpes de aire.
    this.noise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.004, decay: 0.09, sustain: 0 },
      volume: -34,
    }).connect(this.compressor);

    // Fanfarrias y musica.
    this.leadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 24 },
      envelope: { attack: 0.01, decay: 0.22, sustain: 0.18, release: 0.5 },
      volume: -20,
    }).connect(this.reverb);

    this.bassSynth = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.005, decay: 0.24, sustain: 0.05, release: 0.2 },
      volume: -22,
    }).connect(this.compressor);

    // Motor del cohete: diente de sierra sucio pasado por un filtro que se
    // abre segun sube el multiplicador. Suena a turbina, no a pitido.
    this.engineFilter = new Tone.Filter({ frequency: 400, type: 'lowpass', Q: 6 }).connect(
      this.compressor,
    );
    this.engineSynth = new Tone.Synth({
      oscillator: { type: 'fatsawtooth', count: 3, spread: 40 },
      envelope: { attack: 0.25, decay: 0.1, sustain: 1, release: 0.35 },
      volume: -30,
    }).connect(this.engineFilter);

    // Explosiones: un golpe grave con cuerpo y una nube de ruido encima.
    this.boomSynth = new Tone.MembraneSynth({
      pitchDecay: 0.12,
      octaves: 6,
      envelope: { attack: 0.001, decay: 0.55, sustain: 0, release: 0.2 },
      volume: -8,
    }).connect(this.compressor);

    this.blastNoise = new Tone.NoiseSynth({
      noise: { type: 'brown' },
      envelope: { attack: 0.002, decay: 0.5, sustain: 0 },
      volume: -18,
    }).connect(this.reverb);

    // Barrido ascendente para la anticipacion.
    this.sweepSynth = new Tone.Synth({
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.02, decay: 0.3, sustain: 0.7, release: 0.3 },
      volume: -26,
    }).connect(this.reverb);
  }

  setSfxEnabled(on: boolean): void {
    this.sfxEnabled = on;
  }

  setMusicEnabled(on: boolean): void {
    this.musicEnabled = on;
    if (!this.ready) return;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  onBeat(listener: (step: number) => void): () => void {
    this.beatListeners.add(listener);
    return () => this.beatListeners.delete(listener);
  }

  private get canPlay(): boolean {
    return this.ready && this.sfxEnabled;
  }

  /** Envuelve cada disparo: si el audio falla, el juego no se entera. */
  private safe(fn: () => void): void {
    if (!this.canPlay) return;
    try {
      fn();
    } catch {
      // Un fallo de audio (demasiadas voces, contexto suspendido) se ignora.
    }
  }

  // --- Efectos -------------------------------------------------------------

  lever(): void {
    this.safe(() => {
      this.clickSynth?.triggerAttackRelease('C3', 0.05);
      this.noise?.triggerAttackRelease(0.12);
    });
  }

  button(): void {
    this.safe(() => this.clickSynth?.triggerAttackRelease('G3', 0.02));
  }

  /** Zumbido continuo mientras giran los rodillos. */
  spinLoop(active: boolean): void {
    if (!this.ready) return;
    this.safe(() => {
      if (active) {
        this.sweepSynth?.triggerAttack('A2');
        this.sweepSynth?.frequency.rampTo('D3', 0.4);
      } else {
        this.sweepSynth?.triggerRelease();
      }
    });
  }

  /** Cada rodillo al parar suena un poco mas agudo que el anterior. */
  reelStop(index: number): void {
    this.safe(() => {
      const notes = ['C2', 'D2', 'E2', 'G2', 'A2'];
      this.reelSynth?.triggerAttackRelease(notes[index] ?? 'C2', 0.1);
      this.noise?.triggerAttackRelease(0.05);
    });
  }

  /** Tension de la anticipacion: barrido que sube. */
  anticipation(): void {
    this.safe(() => {
      const now = Tone.now();
      this.sweepSynth?.triggerAttack('C3', now);
      this.sweepSynth?.frequency.rampTo('C5', 1.1, now);
      this.sweepSynth?.triggerRelease(now + 1.15);
    });
  }

  coin(pitchStep = 0): void {
    this.safe(() => {
      const scale = ['C6', 'E6', 'G6', 'B6', 'D7'];
      this.coinSynth?.triggerAttackRelease(scale[pitchStep % scale.length]!, 0.07);
    });
  }

  /** Tick del contador: el tono sube con el progreso, y eso acelera la sensacion. */
  tick(progress: number): void {
    this.safe(() => {
      const semitone = Math.floor(progress * 14);
      this.tickSynth?.triggerAttackRelease(
        Tone.Frequency('C6').transpose(semitone).toFrequency(),
        0.02,
      );
    });
  }

  /** Una linea ganadora que se dibuja. */
  lineWin(index: number): void {
    this.safe(() => {
      const scale = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
      this.leadSynth?.triggerAttackRelease(scale[index % scale.length]!, 0.16);
    });
  }

  /** Fanfarria escalada segun lo gordo que sea el premio. */
  fanfare(tier: 'nice' | 'big' | 'mega' | 'epic'): void {
    this.safe(() => {
      const now = Tone.now();
      const chords: Record<string, string[][]> = {
        nice: [['C5', 'E5', 'G5']],
        big: [
          ['C5', 'E5', 'G5'],
          ['D5', 'F5', 'A5'],
          ['E5', 'G5', 'C6'],
        ],
        mega: [
          ['C5', 'E5', 'G5'],
          ['F5', 'A5', 'C6'],
          ['G5', 'B5', 'D6'],
          ['C6', 'E6', 'G6'],
        ],
        epic: [
          ['C5', 'E5', 'G5'],
          ['F5', 'A5', 'C6'],
          ['G5', 'B5', 'D6'],
          ['A5', 'C6', 'E6'],
          ['C6', 'E6', 'G6'],
          ['G5', 'C6', 'E6', 'G6'],
        ],
      };
      const seq = chords[tier]!;
      const step = tier === 'epic' ? 0.24 : 0.2;
      seq.forEach((chord, i) => {
        this.leadSynth?.triggerAttackRelease(chord, step * 1.6, now + i * step);
        this.bassSynth?.triggerAttackRelease(
          Tone.Frequency(chord[0]!).transpose(-24).toFrequency(),
          step,
          now + i * step,
        );
      });
    });
  }

  /** Momento en que se activan las tiradas gratis. */
  scatterHit(count: number): void {
    this.safe(() => {
      const now = Tone.now();
      for (let i = 0; i < count; i++) {
        this.coinSynth?.triggerAttackRelease(
          Tone.Frequency('E5').transpose(i * 4).toFrequency(),
          0.12,
          now + i * 0.13,
        );
      }
    });
  }

  /** Un wild que se expande por todo el rodillo. */
  wildExpand(): void {
    this.safe(() => {
      const now = Tone.now();
      this.sweepSynth?.triggerAttack('E3', now);
      this.sweepSynth?.frequency.rampTo('E5', 0.35, now);
      this.sweepSynth?.triggerRelease(now + 0.4);
      this.leadSynth?.triggerAttackRelease(['E5', 'B5'], 0.3, now);
    });
  }

  /** Sonido de "no ha habido premio": muy suave, sin castigar al jugador. */
  noWin(): void {
    this.safe(() => this.clickSynth?.triggerAttackRelease('E2', 0.02));
  }

  levelUp(): void {
    this.safe(() => {
      const now = Tone.now();
      ['C5', 'E5', 'G5', 'C6'].forEach((note, i) => {
        this.leadSynth?.triggerAttackRelease(note, 0.2, now + i * 0.09);
      });
    });
  }

  trophy(): void {
    this.safe(() => {
      const now = Tone.now();
      this.leadSynth?.triggerAttackRelease(['G5', 'B5', 'D6'], 0.4, now);
      this.coinSynth?.triggerAttackRelease('D7', 0.1, now + 0.12);
    });
  }

  chestOpen(match: boolean): void {
    this.safe(() => {
      this.reelSynth?.triggerAttackRelease('G1', 0.14);
      if (match) this.coin(2);
    });
  }

  cardDeal(): void {
    this.safe(() => {
      this.noise?.triggerAttackRelease(0.04);
    });
  }

  rouletteBall(speed: number): void {
    this.safe(() => {
      this.tickSynth?.triggerAttackRelease(
        Tone.Frequency('A5').transpose(Math.floor(speed * 5)).toFrequency(),
        0.015,
      );
    });
  }

  // --- Modos nuevos ---------------------------------------------------------

  /**
   * Arranca el motor del cohete. Se llama UNA vez al empezar la ronda y luego
   * se va modulando con `rocketThrust`: encender y apagar un oscilador cada
   * fotograma seria un desastre de rendimiento y de clicks.
   */
  rocketStart(): void {
    this.safe(() => {
      if (this.engineOn) return;
      this.engineOn = true;
      this.engineSynth?.triggerAttack('C2');
      this.engineFilter?.frequency.cancelScheduledValues(Tone.now());
      this.engineFilter?.frequency.rampTo(400, 0.1);
    });
  }

  /**
   * Modula el motor segun lo alto que vaya el cohete. `heat` va de 0 a 1: el
   * filtro se abre, el tono sube y el conjunto se vuelve mas agresivo. Es lo
   * que hace que a x10 te tiemble el pulso sin que nadie te lo diga.
   */
  rocketThrust(heat: number): void {
    if (!this.engineOn) return;
    this.safe(() => {
      const clamped = Math.min(1, Math.max(0, heat));
      this.engineFilter?.frequency.rampTo(400 + clamped * 3_600, 0.12);
      this.engineSynth?.frequency.rampTo(
        Tone.Frequency('C2').transpose(clamped * 24).toFrequency(),
        0.12,
      );
    });
  }

  rocketStop(): void {
    if (!this.engineOn) return;
    this.engineOn = false;
    this.safe(() => this.engineSynth?.triggerRelease());
  }

  /** Explosion: el corte seco que hace que sueltes el raton la proxima vez. */
  explosion(): void {
    this.rocketStop();
    this.safe(() => {
      const now = Tone.now();
      this.boomSynth?.triggerAttackRelease('C1', 0.6, now);
      this.blastNoise?.triggerAttackRelease(0.5, now + 0.01);
      this.sweepSynth?.triggerAttack('C4', now);
      this.sweepSynth?.frequency.rampTo('C1', 0.45, now);
      this.sweepSynth?.triggerRelease(now + 0.5);
    });
  }

  /**
   * Gema destapada. El tono sube MEDIO TONO por cada gema seguida: la escala
   * ascendente es de las cosas mas satisfactorias que existen, y es gratis.
   */
  gemPop(step: number): void {
    this.safe(() => {
      const now = Tone.now();
      const note = Tone.Frequency('C5').transpose(Math.min(24, step)).toFrequency();
      this.coinSynth?.triggerAttackRelease(note, 0.09, now);
      this.leadSynth?.triggerAttackRelease(
        Tone.Frequency(note).transpose(12).toFrequency(),
        0.12,
        now + 0.02,
        0.25,
      );
    });
  }

  /** Escalon de combo: un acorde corto que sube con el nivel. */
  comboUp(level: number): void {
    this.safe(() => {
      const roots = ['C4', 'E4', 'G4', 'B4', 'D5', 'F5'];
      const root = roots[Math.min(level, roots.length - 1)]!;
      this.leadSynth?.triggerAttackRelease(
        [root, Tone.Frequency(root).transpose(7).toString()],
        0.18,
        Tone.now(),
        0.5,
      );
    });
  }

  /** Cuenta atras: seco arriba, y cada vez mas agudo cuando queda poco. */
  clockTick(urgent: boolean): void {
    this.safe(() => {
      this.tickSynth?.triggerAttackRelease(urgent ? 'E6' : 'A5', 0.02);
    });
  }

  /** Dado rodando: unos cuantos golpecitos desordenados. */
  diceRoll(): void {
    this.safe(() => {
      const now = Tone.now();
      for (let i = 0; i < 6; i++) {
        this.reelSynth?.triggerAttackRelease('G2', 0.03, now + i * 0.055 + Math.random() * 0.02);
      }
    });
  }

  /** Paso de ficha en el tablero. */
  boardStep(index: number): void {
    this.safe(() => {
      const scale = ['C5', 'D5', 'E5', 'G5', 'A5'];
      this.coinSynth?.triggerAttackRelease(scale[index % scale.length]!, 0.06);
    });
  }

  /** La boveda abriendose: acorde largo y grave que se abre hacia arriba. */
  vaultOpen(): void {
    this.safe(() => {
      const now = Tone.now();
      this.boomSynth?.triggerAttackRelease('C2', 0.4, now);
      this.leadSynth?.triggerAttackRelease(['C3', 'G3', 'C4', 'E4'], 1.4, now + 0.1, 0.6);
      this.leadSynth?.triggerAttackRelease(['E4', 'G4', 'C5'], 1.2, now + 0.5, 0.5);
    });
  }

  /** Punto de duelo: agudo si lo ganas tu, grave y sordo si lo gana el rival. */
  duelPoint(won: boolean): void {
    this.safe(() => {
      const now = Tone.now();
      if (won) {
        this.leadSynth?.triggerAttackRelease(['E5', 'B5'], 0.2, now, 0.6);
      } else {
        this.bassSynth?.triggerAttackRelease('F2', 0.3, now);
      }
    });
  }

  // --- Musica de fondo ------------------------------------------------------

  /**
   * Un bajo de 8 pasos con acordes sueltos: suficiente para dar ambiente de sala
   * sin cansar. La marquesina parpadea con este mismo pulso.
   */
  private startMusic(): void {
    if (!this.ready || this.musicOn) return;
    this.musicOn = true;
    Tone.getTransport().bpm.value = 104;

    const bassLine = ['C2', 'C2', 'G1', 'C2', 'A1', 'A1', 'F1', 'G1'];
    const pads: (string[] | null)[] = [
      ['C4', 'E4', 'G4'],
      null,
      null,
      ['A3', 'C4', 'E4'],
      null,
      ['F3', 'A3', 'C4'],
      null,
      ['G3', 'B3', 'D4'],
    ];

    this.musicLoop = new Tone.Loop((time) => {
      const step = this.musicStep % 8;
      this.musicStep++;
      if (!this.musicEnabled) return;

      try {
        this.bassSynth?.triggerAttackRelease(bassLine[step]!, 0.16, time);
        const pad = pads[step];
        if (pad) this.leadSynth?.triggerAttackRelease(pad, 0.5, time, 0.35);
      } catch {
        // ignorar
      }

      // Aviso del pulso, fuera del hilo de audio.
      const listeners = [...this.beatListeners];
      Tone.getDraw().schedule(() => {
        for (const l of listeners) l(step);
      }, time);
    }, '8n');

    this.musicLoop.start(0);
    Tone.getTransport().start();
  }

  private stopMusic(): void {
    this.musicOn = false;
    this.musicLoop?.stop();
    this.musicLoop?.dispose();
    this.musicLoop = undefined;
    Tone.getTransport().stop();
  }

  /** Baja el volumen general durante las celebraciones para que respire. */
  duckMusic(amount = 0.35, seconds = 2): void {
    if (!this.ready || !this.master) return;
    this.safe(() => {
      const now = Tone.now();
      this.master!.gain.cancelScheduledValues(now);
      this.master!.gain.rampTo(amount, 0.15, now);
      this.master!.gain.rampTo(0.85, 0.6, now + seconds);
    });
  }
}

/** Instancia unica para todo el juego. */
export const audio = new AudioEngine();
