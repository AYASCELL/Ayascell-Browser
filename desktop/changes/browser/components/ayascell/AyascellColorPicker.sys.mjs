/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const HTML_NS = "http://www.w3.org/1999/xhtml";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeHex(raw, fallback = "#FF6B1A") {
  let s = String(raw || "").trim();
  if (!s.startsWith("#")) {
    s = "#" + s;
  }
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : fallback;
}

function hexToHsv(hex) {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) {
      h = ((g - b) / d) % 6;
    } else if (max === g) {
      h = (b - r) / d + 2;
    } else {
      h = (r - g) / d + 4;
    }
    h *= 60;
    if (h < 0) {
      h += 360;
    }
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToHex(h, s, v) {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) {
    [r, g, b] = [c, x, 0];
  } else if (hh < 120) {
    [r, g, b] = [x, c, 0];
  } else if (hh < 180) {
    [r, g, b] = [0, c, x];
  } else if (hh < 240) {
    [r, g, b] = [0, x, c];
  } else if (hh < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }
  const toByte = n =>
    Math.round(clamp((n + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

/**
 * 100% original inline HSV/HEX color picker (replaces Win32 <input type="color">).
 */
export function createColorPicker(
  doc,
  { value = "#FF6B1A", onInput = () => {}, hexLabel = "HEX" } = {}
) {
  const el = (tag, cls = "", attrs = {}) => {
    const node = doc.createElementNS(HTML_NS, tag);
    if (cls) {
      node.className = cls;
    }
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  };

  let state = hexToHsv(value);

  const root = el("div", "ay-cp");
  const svBox = el("div", "ay-cp-sv");
  const svThumb = el("span", "ay-cp-thumb");
  svBox.append(svThumb);

  const hueBar = el("div", "ay-cp-hue");
  const hueThumb = el("span", "ay-cp-hue-thumb");
  hueBar.append(hueThumb);

  const foot = el("div", "ay-cp-foot");
  const preview = el("span", "ay-cp-preview");
  const label = el("span", "ay-cp-label");
  label.textContent = hexLabel;
  const hexInput = el("input", "ay-cp-hex", {
    type: "text",
    maxlength: "7",
    spellcheck: "false",
    "aria-label": hexLabel,
  });
  foot.append(preview, label, hexInput);
  root.append(svBox, hueBar, foot);

  function syncUI(emitHex = null) {
    const hex = emitHex || hsvToHex(state.h, state.s, state.v);
    svBox.style.backgroundColor = `hsl(${Math.round(state.h)} 100% 50%)`;
    svThumb.style.left = `${(state.s * 100).toFixed(2)}%`;
    svThumb.style.top = `${((1 - state.v) * 100).toFixed(2)}%`;
    svThumb.style.backgroundColor = hex;
    hueThumb.style.left = `${((state.h / 360) * 100).toFixed(2)}%`;
    hueThumb.style.backgroundColor = `hsl(${Math.round(state.h)} 100% 50%)`;
    preview.style.backgroundColor = hex;
    if (doc.activeElement !== hexInput) {
      hexInput.value = hex;
    }
  }

  function updateFromSV(ev) {
    const rect = svBox.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    state.s = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
    state.v = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1);
    const hex = hsvToHex(state.h, state.s, state.v);
    syncUI(hex);
    onInput(hex);
  }

  function updateFromHue(ev) {
    const rect = hueBar.getBoundingClientRect();
    if (!rect.width) {
      return;
    }
    state.h = clamp((ev.clientX - rect.left) / rect.width, 0, 1) * 359.9;
    const hex = hsvToHex(state.h, state.s, state.v);
    syncUI(hex);
    onInput(hex);
  }

  function bindDrag(target, updater) {
    target.addEventListener("pointerdown", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        target.setPointerCapture(ev.pointerId);
      } catch {}
      updater(ev);
      const onMove = moveEv => {
        moveEv.preventDefault();
        updater(moveEv);
      };
      const onUp = () => {
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerup", onUp);
        target.removeEventListener("pointercancel", onUp);
      };
      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerup", onUp);
      target.addEventListener("pointercancel", onUp);
    });
  }

  bindDrag(svBox, updateFromSV);
  bindDrag(hueBar, updateFromHue);

  hexInput.addEventListener("input", () => {
    const raw = hexInput.value.trim();
    const normalized = raw.startsWith("#") ? raw : "#" + raw;
    if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      const upper = normalized.toUpperCase();
      state = hexToHsv(upper);
      syncUI(upper);
      onInput(upper);
    }
  });
  hexInput.addEventListener("blur", () => {
    hexInput.value = hsvToHex(state.h, state.s, state.v);
  });

  syncUI(normalizeHex(value));

  return {
    el: root,
    setValue(hex) {
      const clean = normalizeHex(hex);
      state = hexToHsv(clean);
      syncUI(clean);
    },
  };
}
