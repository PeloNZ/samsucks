// A small fake DOM for screen tests: elements with classes, children, text and style, and a counter of created nodes.
// Not a test file: screen tests import it before they import a screen.
export class FakeEl {
  constructor(tag) {
    this.tag = tag;
    this.className = '';
    this.children = [];
    this.textContent = '';
    this.style = {};
    this.attrs = {};
    const classes = () => new Set(this.className.split(' ').filter(Boolean));
    this.classList = {
      add: c => {
        this.className = [...classes().add(c)].join(' ');
      },
      remove: c => {
        const s = classes();
        s.delete(c);
        this.className = [...s].join(' ');
      },
      toggle: (c, on) => ((on === undefined ? !classes().has(c) : on) ? this.classList.add(c) : this.classList.remove(c)),
      contains: c => classes().has(c),
    };
  }
  set innerHTML(html) {
    this._html = html;
    this.children = [];
  }
  get innerHTML() {
    return this._html || '';
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  removeAttribute(k) {
    delete this.attrs[k];
  }
  addEventListener(type, fn) {
    this.listeners = this.listeners || {};
    this.listeners[type] = fn;
  }
  focus() {}
  blur() {}
  appendChild(c) {
    this.children.push(c);
    c.parentNode = this;
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter(x => x !== c);
    c.parentNode = null;
    return c;
  }
  insertBefore(c) {
    return this.appendChild(c);
  }
  getContext(kind) {
    if (kind !== '2d') return null;
    return { createImageData: () => ({ data: { set() {} } }), putImageData() {} };
  }
  all(cls, found = []) {
    if (this.classList.contains(cls)) found.push(this);
    for (const c of this.children) c.all(cls, found);
    return found;
  }
  find(cls) {
    return this.all(cls)[0] || null;
  }
}

/** Installs fake `document`, `Image` and `localStorage` globals. `created()` counts elements made since install. */
export function installFakeDom() {
  let created = 0;
  globalThis.document = {
    createElement: tag => {
      created++;
      return new FakeEl(tag);
    },
    createElementNS: (ns, tag) => {
      created++;
      return new FakeEl(tag);
    },
    body: new FakeEl('body'),
    documentElement: new FakeEl('html'),
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
  };
  // Covers never finish loading: the tests look at text and classes, not pictures.
  globalThis.Image = class {
    decode() {
      return new Promise(() => {});
    }
  };
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
  return { created: () => created };
}
