import type { PlaceId } from '../game/tables/shape.ts';
import type { SoundName } from './foundry.ts';

/**
 * The tunes, written out by hand. A bar is a group between strokes, a word is one step:
 * a note, `-` to let it ring, `.` for silence. In the drums, x is a stroke and o a soft one.
 */
export interface Tune {
  /** Seconds to a step. */
  readonly step: number;
  readonly lead: { readonly voice: SoundName; readonly line: string };
  readonly second: { readonly voice: SoundName; readonly line: string };
  readonly bass: string;
  /** One bar each, repeated. */
  readonly drum: string;
  readonly tap: string;
  readonly shake: string;
  readonly metal: SoundName;
  readonly bell: string;
}

export const TUNES: Record<PlaceId, Tune> = {
  // Six steps to a bar, like water dripping in a round.
  moss: {
    step: 0.225,
    lead: {
      voice: 'lute',
      line: `A4 - D5 C5 - A4 | G4 - A4 F4 - D4 | E4 - F4 G4 - E4 | D4 - - . . . |
             A4 - D5 C5 - E5 | D5 - C5 A4 - G4 | F4 - G4 A4 G4 E4 | D4 - - . . . |
             F5 - E5 D5 - C5 | D5 - A4 A4 - - | G4 - A4 C5 - D5 | A4 - - - . . |
             F5 - E5 D5 - C5 | A4 - G4 F4 - E4 | D4 - F4 E4 - C4 | D4 - - . . .`,
    },
    second: {
      voice: 'flute',
      line: `. . . . . . | . . . . . . | . . . . . . | F4 - - A4 - - |
             . . . . . . | . . . . . . | . . . . . . | A4 - - F4 - - |
             A4 - - - - - | F4 - - - - - | E4 - - - - - | C5 - - A4 - - |
             A4 - - - - - | C5 - - - - - | A4 - - G4 - - | F4 - - - - -`,
    },
    bass: `D3 . A3 D4 . A3 | G2 . D3 G3 . D3 | C3 . G3 C4 . G3 | D3 . A3 D4 . . |
           D3 . A3 D4 . A3 | F2 . C3 F3 . C3 | G2 . D3 A2 . E3 | D3 . A3 D4 . . |
           F2 . C3 F3 . C3 | D3 . A3 D4 . A3 | C3 . G3 C4 . G3 | A2 . E3 A3 . E3 |
           F2 . C3 F3 . C3 | F2 . C3 A2 . E3 | G2 . D3 A2 . E3 | D3 . A3 D4 . .`,
    drum: 'x . . o . .',
    tap: '. . x . o x',
    shake: 'x o o x o o',
    metal: 'tap',
    bell: '. . . . . .',
  },
  // Eight steps, hammers on the second and the fourth.
  forge: {
    step: 0.185,
    lead: {
      voice: 'pluck',
      line: `E4 - E4 G4 F4 - E4 - | D4 - E4 - B3 - - - | E4 - E4 G4 A4 - G4 - | F4 - E4 - E4 - . . |
             B4 - B4 C5 B4 - A4 - | G4 - A4 - E4 - - - | F4 - G4 A4 G4 F4 D4 F4 | E4 - - - . . . . |
             E5 - D5 - B4 - C5 - | B4 - A4 - G4 - - - | A4 - G4 - F4 - G4 A4 | B4 - - - . . B3 C4 |
             E5 - D5 - B4 - C5 - | B4 - G4 - E4 - - - | F4 F4 G4 A4 G4 - F4 - | E4 - - - . . . .`,
    },
    second: {
      voice: 'flute',
      line: `. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . B4 - - - |
             . . . . . . . . | . . . . . . . . | . . . . . . . . | B4 - - - G4 - - - |
             G4 - - - - - - - | E4 - - - - - - - | F4 - - - - - - - | E4 - - - - - - - |
             G4 - - - - - - - | E4 - - - - - - - | D4 - - - - - - - | E4 - - - - - - -`,
    },
    bass: `E3 . E3 . E3 . D3 . | G2 . G2 . B2 . B2 . | E3 . E3 . A2 . A2 . | F2 . F2 . E3 . E3 . |
           E3 . E3 . E3 . D3 . | C3 . C3 . E3 . E3 . | F2 . F2 . G2 . G2 . | E3 . E3 . E3 . . . |
           C3 . C3 . C3 . C3 . | E3 . E3 . E3 . E3 . | F2 . F2 . F2 . F2 . | E3 . E3 . B2 . B2 . |
           C3 . C3 . C3 . C3 . | E3 . E3 . E3 . E3 . | F2 . F2 . G2 . G2 . | E3 . E3 . E3 . . .`,
    drum: 'x . . o x . o .',
    tap: '. . x . . . x o',
    shake: 'x o x o x o x o',
    metal: 'anvil',
    bell: '. . x . . . x .',
  },
  // Careful steps between the shelves, and a clock that has stopped caring.
  library: {
    step: 0.21,
    lead: {
      voice: 'pluck',
      line: `G4 - Bb4 D5 C5 - Bb4 A4 | Bb4 - G4 - D4 - - - | Eb4 - G4 Bb4 A4 - G4 F4 | D4 - F4 - A4 - - - |
             G4 - Bb4 D5 F5 - Eb5 D5 | C5 - A4 - F4 - - - | G4 A4 Bb4 C5 A4 - F#4 - | G4 - - - . . . . |
             D5 - - Eb5 D5 - C5 Bb4 | C5 - - D5 C5 - Bb4 A4 | Bb4 - - C5 Bb4 - A4 G4 | A4 - F#4 - D4 - - - |
             Eb5 - D5 - C5 - Bb4 - | D5 - C5 - Bb4 - A4 - | G4 - Bb4 - A4 - F#4 - | G4 - - - . . . .`,
    },
    second: {
      voice: 'flute',
      line: `. . . . . . . . | D4 - - - Bb4 - - - | . . . . . . . . | F4 - - - D4 - - - |
             . . . . . . . . | A4 - - - C5 - - - | D4 - - - D4 - - - | Bb4 - - - D5 - - - |
             G4 - - - - - - - | F4 - - - - - - - | Eb4 - - - - - - - | D4 - - - F#4 - - - |
             G4 - - - Eb4 - - - | F4 - - - D4 - - - | Eb4 - - - D4 - - - | D4 - - - - - - -`,
    },
    bass: `G2 . D3 . G3 . D3 . | G2 . D3 . G3 . . . | C3 . G3 . C4 . G3 . | D3 . A3 . D3 . . . |
           G2 . D3 . G3 . D3 . | F2 . C3 . F3 . C3 . | Eb3 . Bb3 . D3 . A3 . | G2 . D3 . G2 . . . |
           G2 . D3 . G3 . D3 . | F2 . C3 . F3 . C3 . | Eb3 . Bb3 . Eb3 . Bb3 . | D3 . A3 . D3 . A3 . |
           C3 . G3 . C4 . G3 . | Bb2 . F3 . Bb3 . F3 . | Eb3 . Bb3 . D3 . A3 . | G2 . D3 . G2 . . .`,
    drum: 'x . . . o . . .',
    tap: '. . x . . . x .',
    shake: 'x . o . x . o o',
    metal: 'tap',
    bell: 'x . x . x . x .',
  },
  // A waltz for one, danced as if there were two.
  garden: {
    step: 0.2,
    lead: {
      voice: 'glass',
      line: `C#5 - - E5 - C#5 | B4 - - A4 - - | F#4 - - A4 - B4 | C#5 - - - - - |
             C#5 - - E5 - F#5 | E5 - - C#5 - - | B4 - C#5 B4 - G#4 | A4 - - - . . |
             F#5 - - E5 - C#5 | D5 - - B4 - - | E5 - - D5 - B4 | C#5 - - A4 - - |
             F#4 - G#4 A4 - B4 | C#5 - E5 D5 - C#5 | B4 - A4 G#4 - E4 | A4 - - - . .`,
    },
    second: {
      voice: 'flute',
      line: `. . . . . . | . . . E4 - - | . . . . . . | A4 - - G#4 - - |
             . . . . . . | A4 - - - - - | G#4 - - E4 - - | E4 - - - - - |
             A4 - - - - - | F#4 - - - - - | G#4 - - - - - | E4 - - - - - |
             D4 - - - - - | E4 - - - - - | D4 - - E4 - - | C#4 - - - - -`,
    },
    bass: `A2 . E3 . E3 . | E2 . B2 . B2 . | D3 . A3 . A3 . | A2 . E3 . E3 . |
           A2 . E3 . E3 . | F#2 . C#3 . C#3 . | E2 . B2 . B2 . | A2 . E3 . . . |
           D3 . A3 . A3 . | B2 . F#3 . F#3 . | E3 . B3 . B3 . | A2 . E3 . E3 . |
           D3 . A3 . A3 . | A2 . E3 . E3 . | E2 . B2 . B2 . | A2 . E3 . . .`,
    drum: 'x . . . . .',
    tap: '. . x . x .',
    shake: 'x . o . o .',
    metal: 'glass',
    bell: '. . . . . .',
  },
  // Slow and high, with a bell far away.
  frost: {
    step: 0.265,
    lead: {
      voice: 'glass',
      line: `B4 - - F#5 - - E5 D5 | C#5 - D5 - B4 - - - | G4 - - D5 - - C#5 B4 | A4 - - - F#4 - - - |
             B4 - - F#5 - - G5 F#5 | E5 - D5 - C#5 - D5 - | B4 - - A4 - - F#4 A4 | B4 - - - . . . . |
             D5 - - A5 - - G5 F#5 | G5 - F#5 - D5 - - - | E5 - - B4 - - C#5 D5 | C#5 - - - A4 - - - |
             D5 - - A5 - - G5 F#5 | E5 - F#5 - D5 - B4 - | C#5 - - D5 - - C#5 A4 | B4 - - - . . . .`,
    },
    second: {
      voice: 'flute',
      line: `. . . . . . . . | . . . . F#4 - - - | . . . . . . . . | . . . . D4 - - - |
             . . . . . . . . | G4 - - - - - - - | F#4 - - - - - - - | D4 - - - F#4 - - - |
             F#4 - - - - - - - | G4 - - - - - - - | G4 - - - - - - - | E4 - - - - - - - |
             F#4 - - - - - - - | G4 - - - - - - - | E4 - - - - - - - | D4 - - - F#4 - - -`,
    },
    bass: `B2 . F#3 . B3 . F#3 . | F#2 . C#3 . F#3 . . . | G2 . D3 . G3 . D3 . | D3 . A3 . D3 . . . |
           B2 . F#3 . B3 . F#3 . | E3 . B3 . E3 . . . | F#2 . C#3 . F#3 . C#3 . | B2 . F#3 . B2 . . . |
           D3 . A3 . D4 . A3 . | G2 . D3 . G3 . . . | E3 . B3 . E3 . B3 . | A2 . E3 . A3 . . . |
           D3 . A3 . D4 . A3 . | G2 . D3 . G3 . . . | F#2 . C#3 . F#3 . . . | B2 . F#3 . B2 . . .`,
    drum: 'x . . . o . x .',
    tap: '. . . x . . x .',
    shake: 'x . o . x . o o',
    metal: 'glass',
    bell: '. . . . . . . .',
  },
};

const NAMES: Record<string, number> = { C: -9, 'C#': -8, D: -7, Eb: -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, Bb: 1, B: 2 };
/** Semitones from A4. */
const pitch = (word: string): number => {
  const name = word.slice(0, -1);
  const semitone = NAMES[name];
  if (semitone === undefined) throw new Error(`Not a note: ${word}`);
  return semitone + (Number(word.slice(-1)) - 4) * 12;
};

export interface Note {
  readonly at: number;
  readonly pitch: number;
  /** In steps. */
  readonly length: number;
}

/** Reads a written line into notes with their lengths. */
export function read(line: string): { notes: Note[]; steps: number } {
  const steps = line.split(/[\s|]+/).filter(Boolean);
  const notes: Note[] = [];
  steps.forEach((word, at) => {
    if (word === '-' || word === '.') return;
    let length = 1;
    while (steps[at + length] === '-') length++;
    notes.push({ at, pitch: pitch(word), length });
  });
  return { notes, steps: steps.length };
}
