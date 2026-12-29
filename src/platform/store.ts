import { newProfile, PROFILE_VERSION, type Profile } from '../game/profile.ts';
import type { Saved } from '../game/run.ts';

const PROFILE = 'clatterdeep-profile';
const SETTINGS = 'clatterdeep-settings';
const CLIMB = 'clatterdeep-climb';

export type Action = 'left' | 'right' | 'use' | 'nudge' | 'nudgeLeft' | 'nudgeRight' | 'pause';

export interface Settings {
  effects: number;
  music: number;
  shaking: boolean;
  numbers: boolean;
  /** Softer light, for eyes that need it. */
  calm: boolean;
  /** Launches by itself after a moment. */
  launches: boolean;
  /** More room for error in every rhythm. */
  ease: boolean;
  /** Whether the scenery beside the table moves. Switched off by itself where it costs too much. */
  scenery: boolean;
  keys: Record<Action, string[]>;
}

export const DEFAULT_KEYS: Settings['keys'] = {
  left: ['KeyA', 'ArrowLeft', 'ShiftLeft'],
  right: ['KeyD', 'ArrowRight', 'ShiftRight'],
  use: ['Space', 'KeyS', 'ArrowDown'],
  nudge: ['KeyW', 'ArrowUp'],
  nudgeLeft: ['KeyQ'],
  nudgeRight: ['KeyE'],
  pause: ['Escape', 'KeyP'],
};

const newSettings = (): Settings => ({
  effects: 0.8,
  music: 0.55,
  shaking: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  numbers: true,
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  launches: false,
  ease: false,
  scenery: true,
  keys: structuredClone(DEFAULT_KEYS),
});

function read(key: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full or forbidden store must not stop the game.
  }
}

/** Older saves are filled up with whatever they did not know about. */
export function loadProfile(): Profile {
  const saved = read(PROFILE) as Partial<Profile> | null;
  const profile = { ...newProfile(), ...saved, version: PROFILE_VERSION };
  if (!Number.isFinite(profile.embers)) profile.embers = 0;
  if (!profile.heroes.includes(profile.hero)) profile.hero = 'warden';
  if (!Array.isArray(profile.secrets)) profile.secrets = [];
  return profile;
}
export const saveProfile = (profile: Profile): void => write(PROFILE, profile);

export function loadSettings(): Settings {
  const saved = read(SETTINGS) as Partial<Settings> | null;
  return { ...newSettings(), ...saved, keys: { ...structuredClone(DEFAULT_KEYS), ...saved?.keys } };
}
export const saveSettings = (settings: Settings): void => write(SETTINGS, settings);

/** A climb is written down at the start of every chamber, so that a closed window costs one chamber at most. */
export function loadClimb(): Saved | null {
  const saved = read(CLIMB) as unknown as Saved | null;
  return saved?.version === 1 && Array.isArray(saved.counts?.route) ? saved : null;
}
export const saveClimb = (climb: Saved): void => write(CLIMB, climb);
export function forgetClimb(): void {
  try {
    localStorage.removeItem(CLIMB);
  } catch {
    // Nothing was written then either.
  }
}
