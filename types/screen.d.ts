// The screen contract that router.js drives. Import it in JSDoc:
//   @typedef {import('../../types/screen').Screen} Screen
// It is a module export, not a global, so it does not merge with the DOM `Screen`.

export interface Screen {
  el: HTMLElement;
  /** Backdrop or ambience the router restores when this screen is shown again. */
  ambience?: unknown;
  /** Return true when the key was handled. */
  onKey?(action: string): boolean | undefined;
  onShow?(): void;
  onHide?(): void;
  destroy?(): void;
}
