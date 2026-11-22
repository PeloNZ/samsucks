// Globals the app reads but does not import: the four build constants that
// scripts/build.sh sets with esbuild --define, and the Tizen runtime objects.

declare const __DEV__: boolean;
declare const __DEV_HOST__: string;
declare const __DEV_PLEX_URL__: string;
declare const __VERSION__: string;

// Samsung's webapis and Tizen's tizen are loaded by the TV runtime. Left as any:
// the app uses a small part of them and the real typings are not vendored.
declare const webapis: any;
declare const tizen: any;

interface Window {
  tizen?: any;
  // Dev builds only (app.js, dev/remote.js).
  __ss?: any;
  __bench?: (keys: string[], gapMs?: number) => Promise<unknown>;
  __css?: (text: string) => void;
}
