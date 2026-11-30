export function h(tag, className, parent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (parent) parent.appendChild(el);
  return el;
}

// Skip DOM writes when nothing changed; text and style writes are what
// invalidate paint on recycled nodes.
export function setText(el, value) {
  value = value == null ? '' : String(value);
  if (el._text !== value) {
    el._text = value;
    el.textContent = value;
  }
}

export function setHtml(el, html) {
  if (el._h !== html) {
    el._h = html;
    el.innerHTML = html;
  }
}

export function setAttr(el, name, value) {
  const key = '_a_' + name;
  if (el[key] !== value) {
    el[key] = value;
    el.setAttribute(name, value);
  }
}

export function setStyle(el, prop, value) {
  const key = '_s_' + prop;
  if (el[key] !== value) {
    el[key] = value;
    el.style[prop] = value;
  }
}

export function setTransform(el, value) {
  if (el._tf !== value) {
    el._tf = value;
    el.style.transform = value;
  }
}

export function show(el, visible) {
  const v = visible ? '' : 'none';
  if (el._disp !== v) {
    el._disp = v;
    el.style.display = v;
  }
}

export function toggleClass(el, name, on) {
  if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on);
}

/** Puts `el` in `parent` when `on`, or takes it out when not; a call that changes nothing touches nothing. */
export function place(parent, el, on) {
  if (on && el.parentNode !== parent) parent.appendChild(el);
  if (!on && el.parentNode === parent) parent.removeChild(el);
}
