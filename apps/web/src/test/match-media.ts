import { vi } from "vitest";

type Listener = () => void;

/** Installs a controllable window.matchMedia; `fire(matches)` flips the answer and notifies listeners. */
export function stubMatchMedia(initial = false) {
  let matches = initial;
  const listeners = new Set<Listener>();
  const mql = {
    get matches() {
      return matches;
    },
    media: "",
    addEventListener: vi.fn((_: string, l: Listener) => listeners.add(l)),
    removeEventListener: vi.fn((_: string, l: Listener) => listeners.delete(l)),
  };
  vi.stubGlobal("matchMedia", vi.fn(() => mql));
  return {
    mql,
    listeners,
    fire(next: boolean) {
      matches = next;
      listeners.forEach((l) => l());
    },
  };
}
