// The features in this build, in nav order. A new feature adds one import and one line here.
import { moviesTv } from './movies-tv.js';
import { music } from './music.js';
import { createRegistry } from './registry.js';

export const registry = createRegistry([moviesTv, music]);
