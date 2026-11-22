// The screen contract that router.js drives. Import it in JSDoc, with a path
// relative to the file (from app/js/screens/ it is '../../../types/screen'):
//   @typedef {import('../../types/screen').Screen} Screen
// It is a module export, not a global, so it does not merge with the DOM `Screen`.

export interface Screen {
  el: HTMLElement;
  /** Label for the dev HUD. */
  name?: string;
  /** The router calls restore() before onShow(). */
  ambience?: { restore(): void };
  /** Return true when the key was handled. */
  onKey?(action: string): boolean | void;
  onShow?(): void;
  onHide?(): void;
  destroy?(): void;
}
