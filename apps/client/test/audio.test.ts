import { describe, expect, it } from "vitest";
import { renderEffect, SOUND_NAMES } from "../src/audio/effects.ts";
import { play, setMusic, setMuted } from "../src/audio/index.ts";
import { compose, moods, type MusicMode, type Note } from "../src/audio/music.ts";
import { pitch, pluck } from "../src/audio/synth.ts";

const RATE = 44100;
const peak = (signal: Float32Array) => signal.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
const power = (signal: Float32Array, freq: number) => {
  let [re, im] = [0, 0];
  signal.forEach((v, i) => {
    re += v * Math.cos((2 * Math.PI * freq * i) / RATE);
    im += v * Math.sin((2 * Math.PI * freq * i) / RATE);
  });
  return Math.hypot(re, im);
};
/** Ngẫu nhiên lặp lại được. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("hiệu ứng", () => {
  it.each(SOUND_NAMES)("%s nghe được, không méo, tắt êm", (name) => {
    const signal = renderEffect(name, RATE);
    expect(signal.every(Number.isFinite)).toBe(true);
    expect(peak(signal)).toBeGreaterThan(0.1);
    expect(peak(signal)).toBeLessThanOrEqual(0.6);
    expect(signal.length / RATE).toBeLessThan(3.5);
    expect(peak(signal.slice(-40))).toBeLessThan(0.01);
  });

  it("dây đàn đúng cao độ", () => {
    for (const midi of [50, 62, 74, 86]) {
      const tone = pluck(RATE, pitch(midi), 1.2);
      const right = power(tone, pitch(midi));
      // Lệch một phần ba nửa cung là tai nghe ra chênh phô.
      expect(right).toBeGreaterThan(power(tone, pitch(midi - 0.33)) * 3);
      expect(right).toBeGreaterThan(power(tone, pitch(midi + 0.33)) * 3);
    }
  });
});

describe("nhạc nền", () => {
  const play60 = (mode: MusicMode, seed: number) => {
    const notes: Note[] = [];
    for (const bar of compose(mode, dice(seed))) {
      notes.push(...bar.notes);
      if (bar.end > 60) return notes;
    }
    return notes;
  };

  it.each(["map", "home", "battle"] as const)("%s đi đúng thang ngũ cung và không dày quá", (mode) => {
    const { root, scale } = moods[mode];
    for (const seed of [3, 99, 2024]) {
      const notes = play60(mode, seed);
      const melody = notes.filter((n) => n.voice === "zither" || n.voice === "monochord");
      expect(melody.length).toBeGreaterThan(40);
      for (const note of melody) {
        expect(scale).toContain((((note.midi - root) % 12) + 12) % 12);
        expect(note.midi).toBeGreaterThanOrEqual(36);
        expect(note.midi).toBeLessThanOrEqual(96);
      }
      for (const note of notes) {
        expect(note.at).toBeGreaterThanOrEqual(0);
        expect(notes.filter((n) => n.at >= note.at && n.at < note.at + 1).length).toBeLessThanOrEqual(24);
      }
    }
  });
});

it("chưa có thao tác nào của người chơi thì các lời gọi đều vô hại", () => {
  expect(() => {
    setMusic("map");
    play("tap");
    setMuted(true);
    setMuted(false);
    setMusic(null);
  }).not.toThrow();
});
