/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

(() => {
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PREF_COLLAPSED = "ayascell.sidebar.collapsed";
  const PREF_SIDEBAR_WIDTH = "ayascell.sidebar.width";
  const DEFAULT_SIDEBAR_W = 232;
  const MIN_SIDEBAR_W = 180;
  const MAX_SIDEBAR_W = 420;
  const PREF_VERTICAL = "sidebar.verticalTabs";
  const PREF_DOCKED = "ayascell.quickapp.docked";
  const PREF_LOCALE = "ayascell.ui.locale";
  const PREF_PRIVACY_VER = "ayascell.privacy.initVersion";
  const PREF_NT_BG = "ayascell.newtab.bg";
  const PREF_NT_BG_IMAGE = "ayascell.newtab.bg.image";
  const TAB_WS_STORE_KEY = "ayascell-ws-id";
  const MOBILE_UA =
    "Mozilla/5.0 (Android 14; Mobile; rv:153.0) Gecko/153.0 Firefox/153.0";
  const ZOOM_STEPS = [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5];

  const ICON_PATHS = {
    sidebar: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "11", rx: "2" },
      { tag: "path", d: "M6 2.5v11" },
    ],
    plus: [{ tag: "path", d: "M8 3.2v9.6M3.2 8h9.6" }],
    eye: [
      { tag: "path", d: "M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4z" },
      { tag: "circle", cx: "8", cy: "8", r: "1.8" },
    ],
    archive: [
      { tag: "rect", x: "2", y: "3", width: "12", height: "2.8", rx: "0.8" },
      { tag: "path", d: "M3 5.8v6.2a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V5.8M6.2 8.8h3.6" },
    ],
    back: [{ tag: "path", d: "M10.5 3.2L5.5 8l5 4.8" }],
    forward: [{ tag: "path", d: "M5.5 3.2l5 4.8-5 4.8" }],
    reload: [
      { tag: "path", d: "M13 8a5 5 0 1 1-1.5-3.6L13 5.8" },
      { tag: "path", d: "M13 2.8v3h-3" },
    ],
    zoomOut: [{ tag: "path", d: "M3.5 8h9" }],
    zoomIn: [{ tag: "path", d: "M8 3.5v9M3.5 8h9" }],
    mobile: [
      { tag: "rect", x: "4.5", y: "1.8", width: "7", height: "12.4", rx: "1.4" },
      { tag: "path", d: "M7.2 11.8h1.6" },
    ],
    dock: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "11", rx: "1.5" },
      { tag: "path", d: "M6.5 2.5v11" },
    ],
    float: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "11", rx: "1.5" },
      { tag: "rect", x: "4", y: "4.5", width: "5.2", height: "7", rx: "1" },
    ],
    openTab: [
      { tag: "path", d: "M7 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9" },
      { tag: "path", d: "M9.5 2.5h4v4M13.5 2.5L7.5 8.5" },
    ],
    close: [{ tag: "path", d: "M4 4l8 8M12 4l-8 8" }],
    chevronLeft: [{ tag: "path", d: "M10 3.5L5.5 8 10 12.5" }],
    chevronRight: [{ tag: "path", d: "M6 3.5L10.5 8 6 12.5" }],
    chevronDown: [{ tag: "path", d: "M3.5 6L8 10.5 12.5 6" }],
    tabs: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "11", rx: "1.5" },
      { tag: "path", d: "M5.8 2.5v11M2 6h3.8M2 9.5h3.8" },
    ],
    edit: [
      { tag: "path", d: "M11.2 2.8l2 2-7.8 7.8-2.6.6.6-2.6z" },
    ],
    dots: [
      { tag: "circle", cx: "8", cy: "3.5", r: "1.1", fill: "currentColor", stroke: "none" },
      { tag: "circle", cx: "8", cy: "8", r: "1.1", fill: "currentColor", stroke: "none" },
      { tag: "circle", cx: "8", cy: "12.5", r: "1.1", fill: "currentColor", stroke: "none" },
    ],
    moon: [
      { tag: "path", d: "M12.8 9.9A5.4 5.4 0 0 1 6.1 3.2a5.5 5.5 0 1 0 6.7 6.7z" },
    ],
    sun: [
      { tag: "circle", cx: "8", cy: "8", r: "3" },
      { tag: "path", d: "M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1" },
    ],
    monitor: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "8.2", rx: "1.4" },
      { tag: "path", d: "M5.5 13.5h5M8 10.7v2.8" },
    ],
    settings: [
      { tag: "circle", cx: "8", cy: "8", r: "2.4" },
      { tag: "path", d: "M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" },
    ],
    search: [
      { tag: "circle", cx: "7.2", cy: "7.2", r: "4.4" },
      { tag: "path", d: "M10.5 10.5l3 3" },
    ],
    sparkle: [
      { tag: "path", d: "M8 2.2l1.3 3.7 3.7 1.3-3.7 1.3L8 12.2l-1.3-3.7L3 7.2l3.7-1.3z" },
    ],
    shield: [
      { tag: "path", d: "M8 2.2l5 2v3.6c0 3-2.1 5.3-5 6.1-2.9-0.8-5-3.1-5-6.1V4.2z" },
      { tag: "path", d: "M5.9 8.1l1.5 1.5 2.9-3" },
    ],
    layout: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "11", rx: "1.6" },
      { tag: "path", d: "M2 6h12M6 6v7.5" },
    ],
    palette: [
      { tag: "path", d: "M8 2.2a5.8 5.8 0 1 0 0 11.6h0.8a1.5 1.5 0 0 0 0-3H8.3a1.1 1.1 0 0 1 0-2.2h3.1a2.4 2.4 0 0 0 2.4-2.4A4.2 4.2 0 0 0 8 2.2z" },
      { tag: "circle", cx: "5.2", cy: "7.2", r: "0.8", fill: "currentColor", stroke: "none" },
      { tag: "circle", cx: "7.8", cy: "5.2", r: "0.8", fill: "currentColor", stroke: "none" },
      { tag: "circle", cx: "10.6", cy: "5.6", r: "0.8", fill: "currentColor", stroke: "none" },
    ],
    trash: [
      { tag: "path", d: "M2.8 4.4h10.4M6 4.4V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.4" },
      { tag: "path", d: "M4.2 4.4l0.6 8.2a1 1 0 0 0 1 0.9h4.4a1 1 0 0 0 1-0.9l0.6-8.2" },
    ],
    check: [{ tag: "path", d: "M3 8.4l3.3 3.2L13 4.8" }],
    arrowLeft: [{ tag: "path", d: "M12.5 8h-9M7.2 4.2L3.4 8l3.8 3.8" }],
    arrowRight: [{ tag: "path", d: "M3.5 8h9M8.8 4.2L12.6 8l-3.8 3.8" }],
    restore: [
      { tag: "path", d: "M3 8a5 5 0 1 0 1.6-3.7L3 5.8" },
      { tag: "path", d: "M3 2.8v3h3" },
    ],
    pin: [
      { tag: "path", d: "M6 2.6h4l-0.6 4 2.4 2.2v1.2H4.2V8.8l2.4-2.2z" },
      { tag: "path", d: "M8 10v4" },
    ],
    eyeOff: [
      { tag: "path", d: "M1.8 8s2.4-4 6.2-4c1.3 0 2.5 0.4 3.4 1M14.2 8s-2.4 4-6.2 4c-1.3 0-2.5-0.4-3.4-1" },
      { tag: "path", d: "M2.6 2.6l10.8 10.8" },
    ],
    folder: [
      { tag: "path", d: "M2.2 4.4a1.2 1.2 0 0 1 1.2-1.2h3l1.4 1.6h4.8a1.2 1.2 0 0 1 1.2 1.2v5.8a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z" },
    ],
    folderPlus: [
      { tag: "path", d: "M2.2 4.4a1.2 1.2 0 0 1 1.2-1.2h3l1.4 1.6h4.8a1.2 1.2 0 0 1 1.2 1.2v5.8a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z" },
      { tag: "path", d: "M8 7v4M6 9h4" },
    ],
    splitGrid: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "11", rx: "1.8" },
      { tag: "path", d: "M8 2.5v11" },
    ],
    detachPane: [
      { tag: "rect", x: "2", y: "3", width: "5.5", height: "10", rx: "1.2" },
      { tag: "path", d: "M10 8h4M12.2 5.8L14.4 8l-2.2 2.2" },
    ],
  };

  const TAB_GROUP_COLORS = [
    { id: "blue", hex: "#3B82F6" },
    { id: "purple", hex: "#A855F7" },
    { id: "cyan", hex: "#06B6D4" },
    { id: "orange", hex: "#FF6B1A" },
    { id: "yellow", hex: "#F59E0B" },
    { id: "pink", hex: "#EC4899" },
    { id: "green", hex: "#10B981" },
    { id: "red", hex: "#EF4444" },
    { id: "gray", hex: "#64748B" },
  ];
  const TG_HEX_BY_ID = new Map(TAB_GROUP_COLORS.map(c => [c.id, c.hex]));

  // 100% original geometric SVG preset icons for Workspaces and Profiles.
  const PRESET_ICONS = [
    {
      id: "globe",
      tr: "Genel",
      en: "General",
      featured: true,
      paths: [
        { tag: "circle", cx: "8", cy: "8", r: "5.8" },
        { tag: "ellipse", cx: "8", cy: "8", rx: "2.6", ry: "5.8" },
        { tag: "path", d: "M2.4 8h11.2" },
      ],
    },
    {
      id: "home",
      tr: "Ev",
      en: "Home",
      featured: true,
      paths: [
        { tag: "path", d: "M2.5 7.2L8 2.6l5.5 4.6" },
        { tag: "path", d: "M4 6.5v6.4a0.8 0.8 0 0 0 0.8 0.8h6.4a0.8 0.8 0 0 0 0.8-0.8V6.5" },
        { tag: "path", d: "M6.5 13.7V9.8h3v3.9" },
      ],
    },
    {
      id: "briefcase",
      tr: "İş",
      en: "Work",
      featured: true,
      paths: [
        { tag: "rect", x: "2.2", y: "5.2", width: "11.6", height: "8", rx: "1.5" },
        { tag: "path", d: "M5.8 5.2V3.8a1 1 0 0 1 1-1h2.4a1 1 0 0 1 1 1v1.4M2.2 8.8h11.6" },
      ],
    },
    {
      id: "graduation",
      tr: "Okul",
      en: "School",
      featured: true,
      paths: [
        { tag: "path", d: "M1.8 6.5L8 3.2l6.2 3.3L8 9.8z" },
        { tag: "path", d: "M4.4 8v3.3c0 1 1.6 1.9 3.6 1.9s3.6-0.9 3.6-1.9V8" },
        { tag: "path", d: "M14.2 6.5v4.2" },
      ],
    },
    {
      id: "code",
      tr: "Kod",
      en: "Code",
      featured: true,
      paths: [
        { tag: "path", d: "M5.5 5L2.4 8l3.1 3" },
        { tag: "path", d: "M10.5 5l3.1 3-3.1 3" },
        { tag: "path", d: "M9.1 3.4L6.9 12.6" },
      ],
    },
    {
      id: "book",
      tr: "Kitap",
      en: "Study",
      featured: true,
      paths: [
        { tag: "path", d: "M2.4 3.4h4.2a1.4 1.4 0 0 1 1.4 1.4v8.4a1.2 1.2 0 0 0-1.2-1.2H2.4z" },
        { tag: "path", d: "M13.6 3.4H9.4A1.4 1.4 0 0 0 8 4.8v8.4A1.2 1.2 0 0 1 9.2 12h4.4z" },
      ],
    },
    {
      id: "gamepad",
      tr: "Oyun",
      en: "Gaming",
      featured: true,
      paths: [
        { tag: "rect", x: "1.8", y: "4.6", width: "12.4", height: "7.2", rx: "3" },
        { tag: "path", d: "M5.2 6.8v2.8M3.8 8.2h2.8" },
        { tag: "circle", cx: "10.6", cy: "7.4", r: "0.7", fill: "currentColor", stroke: "none" },
        { tag: "circle", cx: "12.1", cy: "8.9", r: "0.7", fill: "currentColor", stroke: "none" },
      ],
    },
    {
      id: "music",
      tr: "Müzik",
      en: "Music",
      featured: true,
      paths: [
        { tag: "path", d: "M6.2 11.6V4.2l7-1.5v7.4" },
        { tag: "circle", cx: "4.5", cy: "11.6", r: "1.7" },
        { tag: "circle", cx: "11.5", cy: "10.1", r: "1.7" },
      ],
    },
    {
      id: "cart",
      tr: "Alışveriş",
      en: "Shop",
      featured: false,
      paths: [
        { tag: "path", d: "M2 3h2l1.4 6.8h6.8L13.6 5H4.8" },
        { tag: "circle", cx: "6.2", cy: "12.6", r: "1.1" },
        { tag: "circle", cx: "11.4", cy: "12.6", r: "1.1" },
      ],
    },
    {
      id: "wallet",
      tr: "Finans",
      en: "Finance",
      featured: false,
      paths: [
        { tag: "rect", x: "2", y: "3.8", width: "12", height: "9", rx: "1.6" },
        { tag: "path", d: "M10.2 8.3h3.8M2 6.2h12" },
        { tag: "circle", cx: "11.4", cy: "8.3", r: "0.6", fill: "currentColor", stroke: "none" },
      ],
    },
    {
      id: "flask",
      tr: "Bilim",
      en: "Lab",
      featured: false,
      paths: [
        { tag: "path", d: "M6 2.6h4M6.8 2.6v4L3.2 12a1.2 1.2 0 0 0 1 1.8h7.6a1.2 1.2 0 0 0 1-1.8L9.2 6.6v-4" },
        { tag: "path", d: "M4.8 10h6.4" },
      ],
    },
    {
      id: "camera",
      tr: "Medya",
      en: "Media",
      featured: false,
      paths: [
        { tag: "path", d: "M2.2 5.4a1.2 1.2 0 0 1 1.2-1.2h1.8l1-1.5h3.6l1 1.5h1.8a1.2 1.2 0 0 1 1.2 1.2v6.4a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z" },
        { tag: "circle", cx: "8", cy: "8.5", r: "2.3" },
      ],
    },
    {
      id: "rocket",
      tr: "Proje",
      en: "Project",
      featured: false,
      paths: [
        { tag: "path", d: "M8.8 2.4c2.4 0.2 4.6 2.4 4.8 4.8-1 2.4-3 4.4-5.4 5.4L5.4 9.8C6.4 7.4 8.4 5.4 8.8 2.4z" },
        { tag: "path", d: "M5.4 9.8L3 10.6l2.4 2.4 0.8-2.4" },
        { tag: "circle", cx: "10.2", cy: "5.8", r: "0.8" },
      ],
    },
    {
      id: "shield",
      tr: "Gizlilik",
      en: "Privacy",
      featured: false,
      paths: [
        { tag: "path", d: "M8 2.2l5 2v3.6c0 3-2.1 5.3-5 6.1-2.9-0.8-5-3.1-5-6.1V4.2z" },
        { tag: "path", d: "M5.9 8.1l1.5 1.5 2.9-3" },
      ],
    },
    {
      id: "star",
      tr: "Favori",
      en: "Star",
      featured: false,
      paths: [
        { tag: "path", d: "M8 2.4l1.7 3.5 3.9 0.5-2.8 2.7 0.7 3.9L8 11.1 4.5 13l0.7-3.9-2.8-2.7 3.9-0.5z" },
      ],
    },
    {
      id: "heart",
      tr: "Kişisel",
      en: "Personal",
      featured: false,
      paths: [
        { tag: "path", d: "M8 13.1S2.6 9.8 2.6 5.9A2.9 2.9 0 0 1 8 4.5a2.9 2.9 0 0 1 5.4 1.4C13.4 9.8 8 13.1 8 13.1z" },
      ],
    },
    {
      id: "palette",
      tr: "Tasarım",
      en: "Design",
      featured: false,
      paths: [
        { tag: "path", d: "M8 2.2a5.8 5.8 0 1 0 0 11.6h0.8a1.5 1.5 0 0 0 0-3H8.3a1.1 1.1 0 0 1 0-2.2h3.1a2.4 2.4 0 0 0 2.4-2.4A4.2 4.2 0 0 0 8 2.2z" },
        { tag: "circle", cx: "5.2", cy: "7.2", r: "0.7", fill: "currentColor", stroke: "none" },
        { tag: "circle", cx: "7.8", cy: "5.2", r: "0.7", fill: "currentColor", stroke: "none" },
        { tag: "circle", cx: "10.6", cy: "5.6", r: "0.7", fill: "currentColor", stroke: "none" },
      ],
    },
    {
      id: "chat",
      tr: "Sohbet",
      en: "Chat",
      featured: false,
      paths: [
        { tag: "path", d: "M2.6 4.4a1.4 1.4 0 0 1 1.4-1.4h8a1.4 1.4 0 0 1 1.4 1.4v5.8a1.4 1.4 0 0 1-1.4 1.4H6.8L3.4 13.8v-2.2H4a1.4 1.4 0 0 1-1.4-1.4z" },
      ],
    },
    {
      id: "calendar",
      tr: "Takvim",
      en: "Schedule",
      featured: false,
      paths: [
        { tag: "rect", x: "2.4", y: "3.4", width: "11.2", height: "10.2", rx: "1.4" },
        { tag: "path", d: "M5.2 2.2v2.4M10.8 2.2v2.4M2.4 6.6h11.2" },
      ],
    },
    {
      id: "wrench",
      tr: "Araçlar",
      en: "Tools",
      featured: false,
      paths: [
        { tag: "path", d: "M10.4 2.8a3.2 3.2 0 0 0-3.2 4.3L2.8 11.5a1.2 1.2 0 0 0 1.7 1.7l4.4-4.4a3.2 3.2 0 0 0 4.3-3.2L11.1 7.6 8.4 4.9z" },
      ],
    },
    {
      id: "cloud",
      tr: "Bulut",
      en: "Cloud",
      featured: false,
      paths: [
        { tag: "path", d: "M4.5 12h7.3a2.4 2.4 0 0 0 0.3-4.8A3.6 3.6 0 0 0 5.3 6.1a2.9 2.9 0 0 0-0.8 5.9z" },
      ],
    },
    {
      id: "compass",
      tr: "Keşfet",
      en: "Explore",
      featured: false,
      paths: [
        { tag: "circle", cx: "8", cy: "8", r: "5.8" },
        { tag: "path", d: "M10.6 5.4L9 9l-3.6 1.6L7 7z" },
      ],
    },
    {
      id: "bolt",
      tr: "Hızlı",
      en: "Quick",
      featured: false,
      paths: [
        { tag: "path", d: "M9.2 2.2L4 8.8h3.7l-0.9 5 5.2-6.6H8.3z" },
      ],
    },
    {
      id: "folder",
      tr: "Dosya",
      en: "Files",
      featured: false,
      paths: [
        { tag: "path", d: "M2.2 4.4a1.2 1.2 0 0 1 1.2-1.2h3l1.4 1.6h4.8a1.2 1.2 0 0 1 1.2 1.2v5.8a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z" },
      ],
    },
  ];
  const PRESET_BY_ID = new Map(PRESET_ICONS.map(item => [item.id, item]));

  function h(tag, attrs = {}, text = "") {
    const el = document.createElementNS(HTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) {
        el.setAttribute(k, String(v));
      }
    }
    if (text) {
      el.textContent = text;
    }
    return el;
  }

  function svgIconFromPaths(paths, extraClass = "ay-svg") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("class", extraClass);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    for (const spec of paths || []) {
      const node = document.createElementNS(SVG_NS, spec.tag);
      for (const [k, v] of Object.entries(spec)) {
        if (k !== "tag") {
          node.setAttribute(k, String(v));
        }
      }
      svg.append(node);
    }
    return svg;
  }

  function svgIcon(name) {
    return svgIconFromPaths(ICON_PATHS[name] || [], "ay-svg");
  }

  function renderBadgeContent(el, iconValue, fallbackChar = "W") {
    if (!el) {
      return;
    }
    const raw = String(iconValue || "").trim();
    if (raw.startsWith("svg:")) {
      const preset = PRESET_BY_ID.get(raw.slice(4));
      if (preset) {
        el.replaceChildren(svgIconFromPaths(preset.paths, "ay-svg ay-badge-svg"));
        return;
      }
    }
    el.textContent = (raw || String(fallbackChar || "W")).slice(0, 2);
  }

  function setButtonIcon(el, iconName, tooltip = "") {
    if (!el) {
      return;
    }
    el.replaceChildren(svgIcon(iconName));
    if (tooltip) {
      el.setAttribute("title", tooltip);
      el.setAttribute("aria-label", tooltip);
    }
  }

  function buildAppIconNode(app) {
    const wrap = h("div", { class: "ay-app-icon-wrap" });
    const fallback = h(
      "span",
      { class: "ay-app-fallback" },
      (app.icon || app.name?.charAt(0) || "A").slice(0, 2)
    );
    fallback.style.setProperty("--ay-badge-color", app.color || "#6366F1");

    if (app.favicon) {
      const img = h("img", {
        class: "ay-app-favicon",
        src: app.favicon,
        alt: "",
        decoding: "async",
      });
      fallback.hidden = true;
      const showFallback = () => {
        img.remove();
        fallback.hidden = false;
      };
      img.addEventListener("error", showFallback, { once: true });
      img.addEventListener(
        "load",
        () => {
          if (img.naturalWidth === 0) {
            showFallback();
          }
        },
        { once: true }
      );
      wrap.append(img, fallback);
    } else {
      wrap.append(fallback);
    }
    return wrap;
  }

  const AyascellWindow = {
    _initted: false,
    _showHiddenApps: false,
    _showArchivedWorkspaces: false,
    _showArchivedProfiles: false,
    _activeAppId: null,
    _appBrowsers: new Map(),
    _currentProfile: null,
    _profiles: [],
    _activeWorkspaceId: null,
    _lastActiveTabByWs: new Map(),
    _colorPickerOpen: false,
    _cpCtrl: null,
    _cpSwatchEls: [],
    _cpDot: null,
    _cpFollowCheck: null,
    _cpModeBtns: [],

    get activeContainerId() {
      const ws = this._workspacesMod?.getById(this._activeWorkspaceId);
      return ws?.userContextId || 0;
    },

    get hasTabsInOtherWorkspaces() {
      if (!window.gBrowser?.tabs) {
        return false;
      }
      for (const tab of gBrowser.tabs) {
        if (tab.closing) {
          continue;
        }
        if (this._getTabWorkspaceId(tab) !== this._activeWorkspaceId) {
          return true;
        }
      }
      return false;
    },

    init() {
      if (this._initted) {
        return;
      }
      this.sidebar = document.getElementById("ayascell-sidebar");
      this.sidebarResizer = document.getElementById("ayascell-sidebar-resizer");
      this.tabCtxMenu = document.getElementById("ayascell-tab-ctx-menu");
      if (!this.sidebar) {
        return;
      }
      this._initted = true;

      this._i18n = ChromeUtils.importESModule(
        "resource:///modules/ayascell/AyascellI18n.sys.mjs"
      ).AyascellI18n;
      const themeMod = ChromeUtils.importESModule(
        "resource:///modules/ayascell/AyascellTheme.sys.mjs"
      );
      this._themeMod = themeMod.AyascellTheme;
      this._accentPresets = themeMod.ACCENT_PRESETS;
      this._createColorPicker = ChromeUtils.importESModule(
        "resource:///modules/ayascell/AyascellColorPicker.sys.mjs"
      ).createColorPicker;
      const profMod = ChromeUtils.importESModule(
        "resource:///modules/ayascell/AyascellProfiles.sys.mjs"
      );
      this._profilesMod = profMod.AyascellProfiles;
      this._profileColors = profMod.PROFILE_COLORS;
      this._quickAppsMod = ChromeUtils.importESModule(
        "resource:///modules/ayascell/AyascellQuickApps.sys.mjs"
      ).AyascellQuickApps;
      const wsModule = ChromeUtils.importESModule(
        "resource:///modules/ayascell/AyascellWorkspaces.sys.mjs"
      );
      this._workspacesMod = wsModule.AyascellWorkspaces;
      this._wsColors = wsModule.WORKSPACE_COLORS;

      this.browserBox = document.getElementById("browser");
      this.sidebarToggleBtn = document.getElementById("ayascell-sidebar-toggle");
      this.activeWsPill = document.getElementById("ayascell-active-ws-pill");
      this.quickAppsTitle = document.getElementById("ayascell-quickapps-title");
      this.workspacesTitle = document.getElementById("ayascell-workspaces-title");
      this.quickAppsList = document.getElementById("ayascell-quickapps-list");
      this.workspacesRail = document.getElementById("ayascell-workspaces-rail");
      this.wsActiveBar = document.getElementById("ayascell-ws-active-bar");
      this.workspacesTabs = document.getElementById("ayascell-workspaces-tabs");
      this.workspacesArchived = document.getElementById("ayascell-workspaces-archived");
      this.panel = document.getElementById("ayascell-quickapp-panel");
      this.splitter = document.getElementById("ayascell-quickapp-splitter");
      this.resizeHandle = document.getElementById("ayascell-quickapp-resize-handle");
      this.panelStack = document.getElementById("ayascell-quickapp-stack");
      this.panelBadge = document.getElementById("ayascell-quickapp-badge");
      this.panelTitle = document.getElementById("ayascell-quickapp-title");
      this.colorsBtn = document.getElementById("ayascell-colors-btn");
      this.colorsPopover = document.getElementById("ayascell-colors-popover");
      this.profileBtn = document.getElementById("ayascell-profile-indicator");
      this.profilePopover = document.getElementById("ayascell-profile-popover");

      // Dynamically inject Snap Split View button & popover (0 upstream patches)
      if (!document.getElementById("ayascell-splitview-btn") && this.colorsBtn) {
        const svBtn = h("button", {
          id: "ayascell-splitview-btn",
          class: "ay-navbar-btn ay-splitview-btn",
          type: "button",
        });
        svBtn.append(
          (() => {
            const svg = document.createElementNS(SVG_NS, "svg");
            svg.setAttribute("viewBox", "0 0 16 16");
            svg.setAttribute("width", "16");
            svg.setAttribute("height", "16");
            svg.setAttribute("fill", "none");
            svg.setAttribute("stroke", "currentColor");
            svg.setAttribute("stroke-width", "1.4");
            const r1 = document.createElementNS(SVG_NS, "rect");
            r1.setAttribute("x", "1.75"); r1.setAttribute("y", "2.25");
            r1.setAttribute("width", "5.5"); r1.setAttribute("height", "11.5");
            r1.setAttribute("rx", "1.3");
            const r2 = document.createElementNS(SVG_NS, "rect");
            r2.setAttribute("x", "8.75"); r2.setAttribute("y", "2.25");
            r2.setAttribute("width", "5.5"); r2.setAttribute("height", "5");
            r2.setAttribute("rx", "1.3");
            const r3 = document.createElementNS(SVG_NS, "rect");
            r3.setAttribute("x", "8.75"); r3.setAttribute("y", "8.75");
            r3.setAttribute("width", "5.5"); r3.setAttribute("height", "5");
            r3.setAttribute("rx", "1.3");
            svg.append(r1, r2, r3);
            return svg;
          })()
        );
        this.colorsBtn.before(svBtn);
        this.splitViewBtn = svBtn;
      } else {
        this.splitViewBtn = document.getElementById("ayascell-splitview-btn");
      }
      if (!document.getElementById("ayascell-splitview-popover") && this.colorsPopover) {
        const svPop = h("div", {
          id: "ayascell-splitview-popover",
          class: "ay-popover ay-splitview-popover",
          hidden: "hidden",
        });
        this.colorsPopover.before(svPop);
        this.splitViewPopover = svPop;
      } else {
        this.splitViewPopover = document.getElementById("ayascell-splitview-popover");
      }
      this.tabsLayoutBtn = document.getElementById("ayascell-tabs-layout-btn");
      this.collapseBtn = document.getElementById("ayascell-sidebar-collapse-btn");
      this.hiddenAppsBtn = document.getElementById("ayascell-quickapps-hidden-btn");
      this.addAppBtn = document.getElementById("ayascell-quickapps-add-btn");
      this.archivedWsBtn = document.getElementById("ayascell-workspaces-archived-btn");
      this.addWsBtn = document.getElementById("ayascell-workspaces-add-btn");
      this.backBtn = document.getElementById("ayascell-quickapp-back");
      this.forwardBtn = document.getElementById("ayascell-quickapp-forward");
      this.reloadBtn = document.getElementById("ayascell-quickapp-reload");
      this.zoomOutBtn = document.getElementById("ayascell-quickapp-zoom-out");
      this.zoomInBtn = document.getElementById("ayascell-quickapp-zoom-in");
      this.zoomLabel = document.getElementById("ayascell-quickapp-zoom-label");
      this.mobileUaBtn = document.getElementById("ayascell-quickapp-mobile-ua");
      this.dockBtn = document.getElementById("ayascell-quickapp-dock");
      this.openTabBtn = document.getElementById("ayascell-quickapp-open-tab");
      this.sleepAppBtn = document.getElementById("ayascell-quickapp-sleep");
      this.closeBtn = document.getElementById("ayascell-quickapp-close");
      this._appLastActiveAt = new Map();
      this.modal = document.getElementById("ayascell-modal");
      this.modalContent = document.getElementById("ayascell-modal-content");

      this._activeWorkspaceId = this._workspacesMod.getActiveId();
      try {
        this._workspacesMod.pruneOrphanDefaultContainers?.();
      } catch {}

      this._initPrivacyDefaults();
      this._bindEvents();
      this._initWorkspaceMenus();
      this._initTheme();
      this._applyStaticIconsAndText();
      this._syncCollapsedState();
      this._syncTabsLayoutState();
      this._syncPanelMode();
      this.renderQuickApps();
      this._initTabsAndWorkspaces();
      try {
        const { AyascellSplitView } = ChromeUtils.importESModule(
          "resource:///modules/ayascell/AyascellSplitView.sys.mjs"
        );
        this._splitView = AyascellSplitView.attach(window, this);
      } catch (ex) {
        console.error("AYASCELL: Failed to init SplitView:", ex);
      }
      try {
        const { AyascellMemorySaver } = ChromeUtils.importESModule(
          "resource:///modules/ayascell/AyascellMemorySaver.sys.mjs"
        );
        this._memorySaver = AyascellMemorySaver.attach(window, this);
      } catch (ex) {
        console.error("AYASCELL: Failed to init MemorySaver:", ex);
      }
      try {
        const { AyascellTabDrag } = ChromeUtils.importESModule(
          "resource:///modules/ayascell/AyascellTabDrag.sys.mjs"
        );
        this._tabDrag = AyascellTabDrag.attach(window, this);
      } catch (ex) {
        console.error("AYASCELL: Failed to init TabDrag:", ex);
      }
      try {
        const { AyascellAppImageUpdate } = ChromeUtils.importESModule(
          "resource:///modules/ayascell/AyascellAppImageUpdate.sys.mjs"
        );
        if (AyascellAppImageUpdate.isAppImage()) {
          AyascellAppImageUpdate.init();
          this._appImageUpdateMod = AyascellAppImageUpdate;
          this._appImageUpdateListener = snapshot =>
            this._onAppImageUpdateState(snapshot);
          AyascellAppImageUpdate.addListener(this._appImageUpdateListener);
          this._onAppImageUpdateState(AyascellAppImageUpdate.getState());
        }
      } catch (ex) {
        console.error("AYASCELL: Failed to init AppImage update UI:", ex);
      }
      this.loadProfiles().catch(ex =>
        console.error("AYASCELL: Failed to load profiles:", ex)
      );
    },

    t(key, vars = null) {
      return this._i18n.t(key, vars);
    },

    _onAppImageUpdateState(state) {
      let snapshot =
        state || this._appImageUpdateMod?.getState?.() || {};
      this._appImageNotifyQueue = (
        this._appImageNotifyQueue || Promise.resolve()
      )
        .then(() => this._applyAppImageUpdateNotification(snapshot))
        .catch(ex =>
          console.error("AYASCELL: AppImage update notification failed:", ex)
        );
    },

    _appImageErrorText(state) {
      const keys = {
        network: "appImageUpdateErrNetwork",
        download: "appImageUpdateErrDownload",
        verify: "appImageUpdateErrVerify",
        write: "appImageUpdateErrWrite",
      };
      return this.t(keys[state.errorCode] || "appImageUpdateErrGeneric");
    },

    _appImageNotificationText(state) {
      switch (state.status) {
        case "available":
          return this.t("appImageUpdateNotifyAvailable", {
            version: state.latestVersion || "",
          });
        case "downloading": {
          const total = Number(state.total) || 0;
          const percent = total
            ? Math.min(
                100,
                Math.round(((Number(state.progress) || 0) * 100) / total)
              )
            : 0;
          return this.t("appImageUpdateDownloading", { percent });
        }
        case "ready":
          return this.t("appImageUpdateReady", {
            version: state.latestVersion || state.currentVersion || "",
          });
        case "error":
          return this._appImageErrorText(state);
        default:
          return "";
      }
    },

    _appImageNotificationButtons(mode, state) {
      const mod = this._appImageUpdateMod;
      const settingsBtn = {
        label: this.t("appImageUpdateOpenSettingsBtn"),
        callback: () => {
          try {
            window.openPreferences("paneAbout");
          } catch (ex) {
            console.error("AYASCELL: Could not open update settings:", ex);
          }
          return true;
        },
      };
      if (mode === "available") {
        return [
          {
            label: this.t("appImageUpdateDownloadBtn"),
            primary: true,
            callback: () => {
              mod?.downloadAndInstall();
              return true;
            },
          },
          settingsBtn,
        ];
      }
      if (mode === "ready") {
        return [
          {
            label: this.t("appImageUpdateRestartBtn"),
            primary: true,
            callback: () => {
              mod?.restartAndApply();
              return true;
            },
          },
          settingsBtn,
        ];
      }
      if (mode === "error") {
        const buttons = [];
        if (state.assetURL) {
          buttons.push({
            label: this.t("appImageUpdateRetryBtn"),
            primary: true,
            callback: () => {
              mod?.downloadAndInstall();
              return true;
            },
          });
        }
        buttons.push(settingsBtn);
        return buttons;
      }
      return [];
    },

    async _applyAppImageUpdateNotification(state) {
      const box = window.gNotificationBox;
      if (!box) {
        return;
      }
      const status = state.status || "idle";
      let mode = "";
      if (
        status === "available" ||
        status === "downloading" ||
        status === "ready"
      ) {
        mode = status;
        this._appImageHadUpdateNotice = true;
      } else if (status === "error" && this._appImageHadUpdateNotice) {
        mode = "error";
      }
      const existing = box.getNotificationWithValue(
        "ayascell-appimage-update"
      );
      if (!mode) {
        if (status === "idle" || status === "up-to-date") {
          this._appImageHadUpdateNotice = false;
          this._appImageNotifyDismissed = "";
        }
        if (existing) {
          existing.close();
        }
        this._appImageNotifyMode = "";
        return;
      }
      if (this._appImageNotifyDismissed === mode) {
        return;
      }
      const label = this._appImageNotificationText(state);
      if (this._appImageNotifyMode === mode && existing) {
        existing.label = label;
        existing.setAttribute("data-ay-mode", mode);
        return;
      }
      if (existing) {
        existing.close();
      }
      this._appImageNotifyMode = mode;
      try {
        const notification = await box.appendNotification(
          "ayascell-appimage-update",
          {
            priority: box.PRIORITY_INFO_MEDIUM,
            label,
            eventCallback: reason => {
              if (reason === "dismissed") {
                this._appImageNotifyDismissed = mode;
                if (this._appImageNotifyMode === mode) {
                  this._appImageNotifyMode = "";
                }
              }
            },
          },
          this._appImageNotificationButtons(mode, state)
        );
        notification?.setAttribute("data-ay-mode", mode);
      } catch (ex) {
        console.warn("AYASCELL: AppImage update notification failed:", ex);
      }
    },

    _initPrivacyDefaults() {
      try {
        const ver = Services.prefs.getIntPref(PREF_PRIVACY_VER, 0);
        if (ver < 1) {
          Services.prefs.setStringPref("browser.contentblocking.category", "strict");
          Services.prefs.setBoolPref(
            "privacy.trackingprotection.allow_list.baseline.enabled",
            true
          );
          Services.prefs.setBoolPref(
            "privacy.trackingprotection.allow_list.convenience.enabled",
            true
          );
        }
        if (ver < 2) {
          Services.prefs.setBoolPref("browser.tabs.closeWindowWithLastTab", false);
          Services.prefs.setIntPref("browser.startup.page", 3);
          Services.prefs.setIntPref(PREF_PRIVACY_VER, 2);
        }
      } catch (ex) {
        console.warn("AYASCELL: Failed to apply privacy defaults:", ex);
      }
    },

    getThemeMode() {
      return this._themeMod.getMode();
    },

    _isPrivateWindow() {
      try {
        return Boolean(window.PrivateBrowsingUtils?.isWindowPrivate(window));
      } catch {
        return false;
      }
    },

    async _applyPrivateWindowIcon() {
      if (!this._isPrivateWindow()) {
        return;
      }
      if (Services.appinfo.OS !== "WINNT") {
        document.documentElement.setAttribute("icon", "about-logo-private");
        return;
      }
      document.documentElement.setAttribute("icon", "pbmode");
      const applyOnce = async () => {
        try {
          try {
            const winTaskbar = Cc["@mozilla.org/windows-taskbar;1"].getService(
              Ci.nsIWinTaskbar
            );
            winTaskbar.setGroupIdForWindow(window, "AYASCELL.Browser.Private");
          } catch {}
          const resp = await fetch("chrome://branding/content/about-logo-private.png");
          if (!resp.ok) {
            return;
          }
          const buf = await resp.arrayBuffer();
          const imgTools = Cc["@mozilla.org/image/tools;1"].getService(Ci.imgITools);
          const imgContainer = imgTools.decodeImageFromArrayBuffer(buf, "image/png");
          const winUI = Cc["@mozilla.org/windows-ui-utils;1"].getService(
            Ci.nsIWindowsUIUtils
          );
          winUI.setWindowIcon(window, imgContainer, imgContainer);
        } catch (ex) {
          console.warn("AYASCELL: Failed to set Private Browsing window icon:", ex);
        }
      };
      await applyOnce();
      window.setTimeout(() => applyOnce(), 350);
    },

    _applyWindowTheme() {
      if (this._isPrivateWindow()) {
        this._themeMod?.applyToDocument(document, "#7C3AED");
        return;
      }
      const ws = this._workspacesMod?.getById(this._activeWorkspaceId);
      this._themeMod?.applyToDocument(document, ws?.accentColor || null);
    },

    _initTheme() {
      this._applyWindowTheme();
      this._themeMod.syncContentColorScheme();
      this._themeMod.syncBuiltinTheme();
      this._applyPrivateWindowIcon();
    },

    setThemeMode(mode) {
      this._themeMod.setMode(mode);
      this._applyWindowTheme();
      if (this.colorsPopover && !this.colorsPopover.hidden) {
        this.renderColorsPopover();
      }
    },

    _initTabsAndWorkspaces() {
      const bindTabs = () => {
        if (!window.gBrowser?.tabContainer) {
          return;
        }
        const list = this._workspacesMod.list();
        for (const tab of gBrowser.tabs) {
          const wsId = this._getTabWorkspaceId(tab, list);
          const ws = list.find(item => item.id === wsId) || list[0];
          this._tagTab(tab, ws);
        }
        this._applyWorkspaceTabVisibility();
        this.renderWorkspaces();

        const scheduleRender = () => {
          this._syncActiveWsPill();
          this.renderWorkspaces();
        };

        gBrowser.tabContainer.addEventListener("TabOpen", ev => {
          const tab = ev.target;
          const wsId = this._getTabWorkspaceId(tab);
          const ws = this._workspacesMod.getById(wsId) || this._workspacesMod.getById(this._activeWorkspaceId);
          if (ws) {
            this._tagTab(tab, ws);
          }
          scheduleRender();
        });

        gBrowser.tabContainer.addEventListener("TabSelect", ev => {
          const tab = ev.target;
          const wsId = this._getTabWorkspaceId(tab);
          this._lastActiveTabByWs.set(wsId, tab);
          this._memorySaver?.onTabSelected(tab, ev.detail?.previousTab || null);
          scheduleRender();
        });

        gBrowser.tabContainer.addEventListener("TabClose", ev => {
          const tab = ev.target;
          this._memorySaver?.cancelHomeSleep(tab);
          for (const [id, last] of this._lastActiveTabByWs.entries()) {
            if (last === tab) {
              this._lastActiveTabByWs.delete(id);
            }
          }
          window.setTimeout(scheduleRender, 0);
        });

        gBrowser.tabContainer.addEventListener("TabAttrModified", ev => {
          const changed = ev.detail?.changed || [];
          if (changed.includes("label") || changed.includes("image")) {
            scheduleRender();
          }
        });

        gBrowser.addEventListener("TabMultiSelect", () => {
          this._syncTabMultiSelectUI();
        });

        window.addEventListener("SSTabRestored", ev => {
          const tab = ev.target;
          const wsId = this._getTabWorkspaceId(tab);
          const ws = this._workspacesMod.getById(wsId) || this._workspacesMod.getById(this._activeWorkspaceId);
          if (ws) {
            this._tagTab(tab, ws);
          }
          if (tab.selected || tab.splitview) {
            this._memorySaver?.wakeHomeTab(tab);
          } else {
            try {
              if (
                window.SessionStore?.getCustomTabValue(
                  tab,
                  "ayascell-home-hibernated"
                ) === "1"
              ) {
                tab.setAttribute("ay-home-hibernated", "true");
                tab.label = this.t("newTabInWs");
                gBrowser.setIcon(tab, "chrome://branding/content/icon32.png");
              }
            } catch {}
          }
          this._applyWorkspaceTabVisibility();
          scheduleRender();
        });

        for (const evName of [
          "TabGroupCreate",
          "TabGroupUpdate",
          "TabGroupCollapse",
          "TabGroupExpand",
          "TabGrouped",
          "TabUngrouped",
          "TabGroupRemoved",
          "SplitViewCreated",
          "SplitViewRemoved",
          "SplitViewTabChange",
          "TabSplitViewActivate",
          "TabSplitViewDeactivate",
          "TabBrowserDiscarded",
        ]) {
          window.addEventListener(evName, () => window.setTimeout(scheduleRender, 0));
        }
      };

      if (window.gBrowser?.tabContainer) {
        bindTabs();
      } else {
        window.addEventListener("load", bindTabs, { once: true });
      }
    },

    _getTabWorkspaceId(tab, cachedList = null) {
      let attr = tab.getAttribute("data-ayascell-ws");
      const list = cachedList || this._workspacesMod.list();
      if (attr && list.some(ws => ws.id === attr)) {
        return attr;
      }
      try {
        let saved = window.SessionStore?.getTabValue(tab, TAB_WS_STORE_KEY);
        if (saved && list.some(ws => ws.id === saved)) {
          return saved;
        }
      } catch {}
      let ucid = parseInt(tab.getAttribute("usercontextid") || "0", 10);
      if (ucid > 0) {
        let match = list.find(ws => ws.userContextId === ucid);
        if (match) {
          return match.id;
        }
      }
      return this._activeWorkspaceId || list[0]?.id || "default";
    },

    _tagTab(tab, ws) {
      if (!tab || !ws) {
        return;
      }
      tab.setAttribute("data-ayascell-ws", ws.id);
      tab.setAttribute("data-ayascell-ws-name", ws.name);
      tab.style.setProperty("--ay-tab-ws-color", ws.accentColor);
      const labelBox = tab.querySelector(".tab-label-container");
      if (labelBox) {
        labelBox.removeAttribute("data-ayascell-ws-icon");
        labelBox.setAttribute("data-ayascell-ws-name", ws.name);
      }
      const iconStack = tab.querySelector(".tab-icon-stack");
      if (iconStack) {
        let badge = iconStack.querySelector(".ay-tab-ws-hover-badge");
        if (!badge) {
          badge = h("span", { class: "ay-tab-ws-hover-badge" });
          iconStack.append(badge);
        }
        badge.style.setProperty("--ay-tab-ws-color", ws.accentColor);
        badge.setAttribute(
          "title",
          `${this.t("wsTooltipPrefix")}: ${ws.name}`
        );
        renderBadgeContent(
          badge,
          ws.icon,
          ws.name.charAt(0).toUpperCase() || "W"
        );
      }
      try {
        window.SessionStore?.setTabValue(tab, TAB_WS_STORE_KEY, ws.id);
      } catch {}
    },

    _tabsForWorkspace(wsId) {
      if (!window.gBrowser?.tabs) {
        return [];
      }
      return [...gBrowser.tabs].filter(
        tab => !tab.closing && this._getTabWorkspaceId(tab) === wsId
      );
    },

    _applyWorkspaceTabVisibility() {
      if (!window.gBrowser?.tabs) {
        return;
      }
      for (const tab of gBrowser.tabs) {
        if (tab.closing) {
          continue;
        }
        const inActive = this._getTabWorkspaceId(tab) === this._activeWorkspaceId;
        if (inActive) {
          gBrowser.showTab(tab);
        } else if (!tab.selected && !tab.pinned) {
          gBrowser.hideTab(tab, "ayascell-workspace");
        }
      }
    },

    switchWorkspace(wsId, { targetTab = null } = {}) {
      const ws = this._workspacesMod.getById(wsId);
      if (!ws) {
        return;
      }
      if (wsId === this._activeWorkspaceId && !targetTab) {
        return;
      }

      if (!this.panel.hidden) {
        this.closeQuickAppPanel();
      }

      const prevWsId = this._activeWorkspaceId;
      this._activeWorkspaceId = ws.id;
      this._workspacesMod.setActiveId(ws.id);

      const wsTabs = this._tabsForWorkspace(ws.id);
      for (const tab of wsTabs) {
        gBrowser.showTab(tab);
      }

      let nextTab = targetTab;
      if (!nextTab || nextTab.closing) {
        const last = this._lastActiveTabByWs.get(ws.id);
        nextTab =
          last && !last.closing && this._getTabWorkspaceId(last) === ws.id
            ? last
            : wsTabs[0] || null;
      }

      if (!nextTab) {
        nextTab = gBrowser.addTrustedTab("about:newtab", {
          userContextId: ws.userContextId || 0,
        });
        this._tagTab(nextTab, ws);
      }

      gBrowser.selectedTab = nextTab;
      this._lastActiveTabByWs.set(ws.id, nextTab);

      // Keep every other workspace's tabs alive in background without closing sessions.
      for (const tab of gBrowser.tabs) {
        if (tab.closing || tab === nextTab) {
          continue;
        }
        if (this._getTabWorkspaceId(tab) !== ws.id && !tab.pinned) {
          gBrowser.hideTab(tab, "ayascell-workspace");
        }
      }

      this._syncActiveWsPill();
      this._applyWindowTheme();
      this._memorySaver?.onWorkspaceSwitched(prevWsId);
      this.renderWorkspaces();
      try {
        Services.obs.notifyObservers(null, this._themeMod.TOPIC, ws.id);
      } catch {}
    },

    _wsDotImage(hex) {
      const safe = /^#[0-9a-fA-F]{6}$/.test(String(hex || "")) ? hex : "#FF6B1A";
      return `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4.5" fill="${safe}"/></svg>`
      )}`;
    },

    _populateNewTabWsPopup(popup) {
      popup.replaceChildren();
      const activeList = this._workspacesMod
        .list()
        .filter(w => !w.archived);
      for (const ws of activeList) {
        const mi = document.createXULElement("menuitem");
        mi.setAttribute("class", "menuitem-iconic");
        mi.setAttribute("label", ws.name);
        mi.setAttribute("data-usercontextid", String(ws.userContextId || 0));
        mi.setAttribute("image", this._wsDotImage(ws.accentColor));
        mi.addEventListener("command", ev => {
          ev.stopPropagation();
          this.switchWorkspace(ws.id);
          const created = gBrowser.addTrustedTab("about:newtab", {
            userContextId: ws.userContextId || 0,
          });
          this._tagTab(created, ws);
          gBrowser.selectedTab = created;
        });
        popup.appendChild(mi);
      }
    },

    _filterContainerPopup(popup) {
      const activeList = this._workspacesMod
        .list()
        .filter(w => !w.archived);
      const wsByUcid = new Map();
      for (const ws of activeList) {
        wsByUcid.set(ws.userContextId || 0, ws);
      }
      const items = [...popup.children];
      for (const node of items) {
        if (node.tagName === "menuseparator") {
          node.remove();
          continue;
        }
        const l10n = node.getAttribute?.("data-l10n-id") || "";
        const cmd = node.getAttribute?.("command") || "";
        if (
          l10n === "user-context-manage-containers" ||
          cmd === "Browser:OpenAboutContainers"
        ) {
          node.remove();
          continue;
        }
        const rawUcid = node.getAttribute?.("data-usercontextid");
        if (rawUcid === null || rawUcid === "") {
          node.remove();
          continue;
        }
        const ucid = parseInt(rawUcid, 10);
        const ws = wsByUcid.get(ucid);
        if (!ws) {
          node.remove();
          continue;
        }
        node.removeAttribute("data-l10n-id");
        node.setAttribute("label", ws.name);
        node.setAttribute("class", "menuitem-iconic");
        node.setAttribute("image", this._wsDotImage(ws.accentColor));
      }
    },

    _initWorkspaceMenus() {
      document.addEventListener("popupshowing", ev => {
        const popup = ev.target;
        if (!popup || popup.tagName !== "menupopup") {
          return;
        }
        const id = popup.id || "";
        if (
          id === "new-tab-button-popup" ||
          popup.classList?.contains("new-tab-popup")
        ) {
          this._populateNewTabWsPopup(popup);
          return;
        }
        if (
          id === "context-openlinkinusercontext-popup" ||
          id === "context_reopenInContainerPopupMenu"
        ) {
          this._filterContainerPopup(popup);
          return;
        }
        if (id === "contentAreaContextMenu" || id === "tabContextMenu") {
          const isEn = this._i18n.getLocale() === "en";
          const linkMenu = document.getElementById(
            "context-openlinkinusercontext-menu"
          );
          if (linkMenu && !linkMenu.hidden) {
            linkMenu.removeAttribute("data-l10n-id");
            linkMenu.setAttribute(
              "label",
              isEn ? "Open Link in Workspace" : "Bağlantıyı Çalışma Alanında Aç"
            );
          }
          const tabMenu = document.getElementById("context_reopenInContainer");
          if (tabMenu && !tabMenu.hidden) {
            tabMenu.removeAttribute("data-l10n-id");
            tabMenu.setAttribute(
              "label",
              isEn ? "Reopen in Workspace" : "Çalışma Alanında Yeniden Aç"
            );
          }
        }
      });
    },

    _syncActiveWsPill() {
      const ws = this._workspacesMod.getById(this._activeWorkspaceId);
      if (!this.activeWsPill || !ws) {
        return;
      }
      const iconEl = h("span", { class: "ay-pill-icon" });
      if (String(ws.icon || "").startsWith("svg:")) {
        renderBadgeContent(iconEl, ws.icon, ws.name.charAt(0).toUpperCase());
      } else {
        iconEl.classList.add("ay-profile-dot");
      }
      const name = h("span", { class: "ay-profile-name" }, ws.name);
      this.activeWsPill.replaceChildren(iconEl, name);
      this.activeWsPill.style.setProperty("--ay-ws-color", ws.accentColor);
      this.activeWsPill.setAttribute(
        "title",
        this.t("activeWsPillTip", { name: ws.name })
      );
    },

    _applyStaticIconsAndText() {
      this.quickAppsTitle?.setAttribute("value", this.t("quickApps"));
      this.workspacesTitle?.setAttribute("value", this.t("workspaces"));
      setButtonIcon(this.sidebarToggleBtn, "sidebar", this.t("toggleSidebarTip"));
      setButtonIcon(this.colorsBtn, "palette", this.t("colorsBtnTip"));
      setButtonIcon(this.hiddenAppsBtn, "eye", this.t("showHiddenAppsTip"));
      setButtonIcon(this.addAppBtn, "plus", this.t("addQuickAppTip"));
      setButtonIcon(this.archivedWsBtn, "archive", this.t("showArchivedWsTip"));
      setButtonIcon(this.addWsBtn, "plus", this.t("newWsTip"));
      setButtonIcon(this.backBtn, "back", this.t("backTip"));
      setButtonIcon(this.forwardBtn, "forward", this.t("forwardTip"));
      setButtonIcon(this.reloadBtn, "reload", this.t("reloadTip"));
      setButtonIcon(this.zoomOutBtn, "zoomOut", this.t("zoomOutTip"));
      setButtonIcon(this.zoomInBtn, "zoomIn", this.t("zoomInTip"));
      setButtonIcon(this.openTabBtn, "openTab", this.t("openTabTip"));
      setButtonIcon(this.sleepAppBtn, "moon", this.t("quickAppSleepTip"));
      setButtonIcon(this.closeBtn, "close", this.t("closePanelTip"));
      this._syncCollapsedState();
      this._syncTabsLayoutState();
      this._syncPanelMode();
      this._syncActiveAppControls();
      this._applyWindowTheme();
      this._syncActiveWsPill();
      this._syncProfilePill();
      this.sidebarResizer?.setAttribute("title", this.t("sidebarResizeTip"));
    },

    _bindEvents() {
      const toggleCollapse = () => {
        let cur = Services.prefs.getBoolPref(PREF_COLLAPSED, false);
        Services.prefs.setBoolPref(PREF_COLLAPSED, !cur);
        this._syncCollapsedState();
      };

      this.sidebarToggleBtn?.addEventListener("click", ev => {
        ev.stopPropagation();
        toggleCollapse();
      });
      this.collapseBtn?.addEventListener("click", toggleCollapse);

      // Resizable left sidebar (180px–420px, persisted; double-click resets to 232px)
      this.sidebarResizer?.addEventListener("dblclick", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        Services.prefs.setIntPref(PREF_SIDEBAR_WIDTH, DEFAULT_SIDEBAR_W);
        this._syncCollapsedState();
      });
      this.sidebarResizer?.addEventListener("pointerdown", ev => {
        if (ev.button !== 0 || Services.prefs.getBoolPref(PREF_COLLAPSED, false)) {
          return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        const startX = ev.clientX;
        const startW = this.sidebar.getBoundingClientRect().width || this._getSidebarWidth();
        const pointerId = ev.pointerId;
        this.sidebarResizer.setPointerCapture(pointerId);
        document.documentElement.setAttribute("data-ay-sidebar-resizing", "true");
        let lastW = Math.round(startW);
        const onMove = moveEv => {
          const w = Math.round(
            Math.max(MIN_SIDEBAR_W, Math.min(MAX_SIDEBAR_W, startW + (moveEv.clientX - startX)))
          );
          lastW = w;
          document.documentElement.style.setProperty("--ay-sidebar-w", `${w}px`);
          this.browserBox?.style.setProperty("--ay-sidebar-w", `${w}px`);
        };
        const onUp = () => {
          this.sidebarResizer.removeEventListener("pointermove", onMove);
          this.sidebarResizer.removeEventListener("pointerup", onUp);
          this.sidebarResizer.removeEventListener("pointercancel", onUp);
          try {
            this.sidebarResizer.releasePointerCapture(pointerId);
          } catch {}
          document.documentElement.removeAttribute("data-ay-sidebar-resizing");
          Services.prefs.setIntPref(PREF_SIDEBAR_WIDTH, lastW);
        };
        this.sidebarResizer.addEventListener("pointermove", onMove);
        this.sidebarResizer.addEventListener("pointerup", onUp);
        this.sidebarResizer.addEventListener("pointercancel", onUp);
      });

      this.workspacesTabs?.addEventListener("scroll", () => this.closeTabCtxMenu());
      this.workspacesTabs?.addEventListener("dblclick", ev => {
        if (
          ev.button !== 0 ||
          ev.target.closest(
            ".ay-ws-tab-item, .ay-tg-card, .ay-sv-sidebar-card, button"
          )
        ) {
          return;
        }
        ev.preventDefault();
        this._openNewTabInActiveWs();
      });
      this.workspacesTabs?.addEventListener("auxclick", ev => {
        if (
          ev.button !== 1 ||
          ev.target.closest(
            ".ay-ws-tab-item, .ay-tg-card, .ay-sv-sidebar-card, button"
          )
        ) {
          return;
        }
        ev.preventDefault();
        this._openNewTabInActiveWs();
      });

      this.activeWsPill?.addEventListener("click", ev => {
        ev.stopPropagation();
        if (Services.prefs.getBoolPref(PREF_COLLAPSED, false)) {
          Services.prefs.setBoolPref(PREF_COLLAPSED, false);
          this._syncCollapsedState();
        }
        const ws = this._workspacesMod.getById(this._activeWorkspaceId);
        if (ws) {
          this.openWorkspaceModal(ws);
        }
      });

      this.addAppBtn?.addEventListener("click", () => this.openQuickAppModal(null));
      this.hiddenAppsBtn?.addEventListener("click", () => {
        this._showHiddenApps = !this._showHiddenApps;
        this.hiddenAppsBtn.setAttribute("data-on", String(this._showHiddenApps));
        this.renderQuickApps();
      });

      this.addWsBtn?.addEventListener("click", () => this.openWorkspaceModal(null));
      this.archivedWsBtn?.addEventListener("click", () => {
        this._showArchivedWorkspaces = !this._showArchivedWorkspaces;
        this.archivedWsBtn.setAttribute("data-on", String(this._showArchivedWorkspaces));
        this.renderWorkspaces();
      });

      // Single-click Snap Split View Popover (prevent dblclick titlebar restore)
      this.splitViewBtn?.addEventListener("dblclick", ev => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      this.splitViewBtn?.addEventListener("click", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        this._splitView?.togglePopover();
      });

      // Single-click Colors & Theme Popover (prevent dblclick titlebar restore)
      this.colorsBtn?.addEventListener("dblclick", ev => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      this.colorsBtn?.addEventListener("click", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggleColorsPopover();
      });

      // Single-click Chrome-style Profile Popover (prevent dblclick titlebar restore)
      this.profileBtn?.addEventListener("dblclick", ev => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      this.profileBtn?.addEventListener("click", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggleProfilePopover();
      });

      this.tabsLayoutBtn?.addEventListener("click", () => {
        if (window.SidebarController?.toggleVerticalTabs) {
          window.SidebarController.toggleVerticalTabs();
        } else {
          let cur = Services.prefs.getBoolPref(PREF_VERTICAL, false);
          Services.prefs.setBoolPref(PREF_VERTICAL, !cur);
        }
        this._syncTabsLayoutState();
      });

      this.backBtn?.addEventListener("click", () => {
        let b = this._appBrowsers.get(this._activeAppKey());
        if (b?.canGoBack) {
          b.goBack();
        }
      });
      this.forwardBtn?.addEventListener("click", () => {
        let b = this._appBrowsers.get(this._activeAppKey());
        if (b?.canGoForward) {
          b.goForward();
        }
      });
      this.reloadBtn?.addEventListener("click", () => {
        this._appBrowsers.get(this._activeAppKey())?.reload();
      });

      const setZoom = nextZoom => {
        let app = this._getActiveApp();
        if (!app) {
          return;
        }
        let clamped =
          Math.round(Math.max(0.5, Math.min(1.5, nextZoom)) * 100) / 100;
        this._quickAppsMod.update(app.id, { zoom: clamped });
        let b = this._appBrowsers.get(this._activeAppKey());
        if (b) {
          b.fullZoom = clamped;
        }
        this._syncActiveAppControls();
      };
      const stepZoom = dir => {
        let app = this._getActiveApp();
        if (!app) {
          return;
        }
        let cur = app.zoom ?? 1.0;
        if (dir > 0) {
          let next = ZOOM_STEPS.find(s => s > cur + 0.001);
          setZoom(next ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]);
        } else {
          let prev = [...ZOOM_STEPS].reverse().find(s => s < cur - 0.001);
          setZoom(prev ?? ZOOM_STEPS[0]);
        }
      };
      this.zoomOutBtn?.addEventListener("click", () => stepZoom(-1));
      this.zoomInBtn?.addEventListener("click", () => stepZoom(1));
      this.zoomLabel?.addEventListener("click", () => setZoom(1.0));

      this.mobileUaBtn?.addEventListener("click", () => {
        let app = this._getActiveApp();
        if (!app) {
          return;
        }
        let nextMobile = !app.mobileUA;
        this._quickAppsMod.update(app.id, { mobileUA: nextMobile });
        let b = this._appBrowsers.get(this._activeAppKey());
        if (b) {
          this._applyMobileUA(b, nextMobile);
          b.reload();
        }
        this._syncActiveAppControls();
      });

      this.dockBtn?.addEventListener("click", () => {
        let docked = Services.prefs.getBoolPref(PREF_DOCKED, false);
        Services.prefs.setBoolPref(PREF_DOCKED, !docked);
        this._syncPanelMode();
      });

      this.openTabBtn?.addEventListener("click", () => {
        let app = this._getActiveApp();
        if (app) {
          const ws = this._workspacesMod.getById(this._activeWorkspaceId);
          const tab = gBrowser.addTrustedTab(app.url, {
            userContextId: ws?.userContextId || 0,
          });
          if (ws) {
            this._tagTab(tab, ws);
          }
          gBrowser.selectedTab = tab;
          this.closeQuickAppPanel();
        }
      });
      this.sleepAppBtn?.addEventListener("click", () => {
        const key = this._activeAppKey();
        if (key) {
          this.unloadQuickApp(key);
        }
        this.closeQuickAppPanel();
      });
      this.closeBtn?.addEventListener("click", () => this.closeQuickAppPanel());

      this.resizeHandle?.addEventListener("pointerdown", ev => {
        ev.preventDefault();
        const startX = ev.clientX;
        const startW = this.panel.getBoundingClientRect().width || 460;
        this.resizeHandle.setPointerCapture(ev.pointerId);
        const onMove = moveEv => {
          const w = Math.round(
            Math.max(320, Math.min(860, startW + (moveEv.clientX - startX)))
          );
          this.panel.style.width = `${w}px`;
          this.panel.setAttribute("width", String(w));
        };
        const onUp = () => {
          this.resizeHandle.removeEventListener("pointermove", onMove);
          this.resizeHandle.removeEventListener("pointerup", onUp);
          this.resizeHandle.removeEventListener("pointercancel", onUp);
        };
        this.resizeHandle.addEventListener("pointermove", onMove);
        this.resizeHandle.addEventListener("pointerup", onUp);
        this.resizeHandle.addEventListener("pointercancel", onUp);
      });

      document.getElementById("tabbrowser-tabbox")?.addEventListener("mousedown", () => {
        this.closeTabCtxMenu();
        if (this.splitViewPopover && !this.splitViewPopover.hidden) {
          this._splitView?.closePopover();
        }
        if (this.colorsPopover && !this.colorsPopover.hidden) {
          this.closeColorsPopover();
        }
        if (!this.profilePopover.hidden) {
          this.closeProfilePopover();
        }
        if (!this.panel.hidden && !Services.prefs.getBoolPref(PREF_DOCKED, false)) {
          this.closeQuickAppPanel();
        }
      });

      document.addEventListener("mousedown", ev => {
        if (
          this.tabCtxMenu &&
          !this.tabCtxMenu.hidden &&
          !this.tabCtxMenu.contains(ev.target)
        ) {
          this.closeTabCtxMenu();
        }
        if (
          this.splitViewPopover &&
          !this.splitViewPopover.hidden &&
          !this.splitViewPopover.contains(ev.target) &&
          !this.splitViewBtn?.contains(ev.target)
        ) {
          this._splitView?.closePopover();
        }
        if (
          this.colorsPopover &&
          !this.colorsPopover.hidden &&
          !this.colorsPopover.contains(ev.target) &&
          !this.colorsBtn?.contains(ev.target)
        ) {
          this.closeColorsPopover();
        }
        if (
          !this.profilePopover.hidden &&
          !this.profilePopover.contains(ev.target) &&
          !this.profileBtn.contains(ev.target)
        ) {
          this.closeProfilePopover();
        }
      });

      window.addEventListener("keydown", ev => {
        if (ev.key === "Escape") {
          if (!this.modal.open) {
            if (this.tabCtxMenu && !this.tabCtxMenu.hidden) {
              this.closeTabCtxMenu();
              return;
            }
            if (this.splitViewPopover && !this.splitViewPopover.hidden) {
              this._splitView?.closePopover();
              return;
            }
            if (this.colorsPopover && !this.colorsPopover.hidden) {
              this.closeColorsPopover();
              return;
            }
            if (!this.profilePopover.hidden) {
              this.closeProfilePopover();
              return;
            }
            if (!this.panel.hidden && !Services.prefs.getBoolPref(PREF_DOCKED, false)) {
              this.closeQuickAppPanel();
              return;
            }
          }
        }
        if (
          ev.altKey &&
          !ev.shiftKey &&
          !ev.ctrlKey &&
          !ev.metaKey &&
          ev.key === ","
        ) {
          ev.preventDefault();
          this.openSettingsModal("appearance");
          return;
        }
        if (
          ev.altKey &&
          ev.shiftKey &&
          !ev.ctrlKey &&
          !ev.metaKey &&
          ev.code === "KeyA"
        ) {
          ev.preventDefault();
          toggleCollapse();
        }
      });

      const themeObs = {
        observe: () => {
          this._applyWindowTheme();
          if (this.colorsPopover && !this.colorsPopover.hidden) {
            this._syncColorsPopover();
          }
          if (!this.profilePopover.hidden) {
            this.renderProfilePopover();
          }
        },
      };
      Services.obs.addObserver(themeObs, this._themeMod.TOPIC);

      const prefObs = {
        observe: (_subject, _topic, data) => {
          if (data === PREF_COLLAPSED || data === PREF_SIDEBAR_WIDTH) {
            this._syncCollapsedState();
          } else if (data === PREF_VERTICAL) {
            this._syncTabsLayoutState();
          } else if (data === PREF_DOCKED) {
            this._syncPanelMode();
          } else if (data === PREF_LOCALE) {
            this._applyStaticIconsAndText();
            this.renderQuickApps();
            this.renderWorkspaces();
            if (this.colorsPopover && !this.colorsPopover.hidden) {
              this.renderColorsPopover();
            }
            if (!this.profilePopover.hidden) {
              this.renderProfilePopover();
            }
          } else if (data === "extensions.activeThemeID") {
            this._themeMod.syncBuiltinTheme();
          }
        },
      };
      Services.prefs.addObserver(PREF_COLLAPSED, prefObs);
      Services.prefs.addObserver(PREF_SIDEBAR_WIDTH, prefObs);
      Services.prefs.addObserver(PREF_VERTICAL, prefObs);
      Services.prefs.addObserver(PREF_DOCKED, prefObs);
      Services.prefs.addObserver(PREF_LOCALE, prefObs);
      Services.prefs.addObserver("extensions.activeThemeID", prefObs);

      window.addEventListener("focus", () => {
        this.loadProfiles().catch(() => {});
      });

      window.addEventListener("unload", () => {
        this._tabDrag?.destroy();
        this._memorySaver?.destroy();
        this._splitView?.destroy();
        if (this._appImageUpdateMod && this._appImageUpdateListener) {
          this._appImageUpdateMod.removeListener(this._appImageUpdateListener);
        }
        this._appImageUpdateListener = null;
        this._appImageUpdateMod = null;
        Services.obs.removeObserver(themeObs, this._themeMod.TOPIC);
        Services.prefs.removeObserver(PREF_COLLAPSED, prefObs);
        Services.prefs.removeObserver(PREF_SIDEBAR_WIDTH, prefObs);
        Services.prefs.removeObserver(PREF_VERTICAL, prefObs);
        Services.prefs.removeObserver(PREF_DOCKED, prefObs);
        Services.prefs.removeObserver(PREF_LOCALE, prefObs);
        Services.prefs.removeObserver("extensions.activeThemeID", prefObs);
      });
    },

    _activeAppKey() {
      return this._activeAppId ? `${this._activeWorkspaceId}:${this._activeAppId}` : "";
    },

    _getActiveApp() {
      if (!this._activeAppId) {
        return null;
      }
      return this._quickAppsMod.list().find(a => a.id === this._activeAppId) || null;
    },

    _applyMobileUA(browser, enabled) {
      try {
        if (browser.browsingContext) {
          browser.browsingContext.customUserAgent = enabled ? MOBILE_UA : "";
        }
      } catch (ex) {
        console.warn("AYASCELL: customUserAgent unavailable:", ex);
      }
    },

    _syncActiveAppControls() {
      let app = this._getActiveApp();
      let zoom = app?.zoom ?? 1.0;
      if (this.zoomLabel) {
        this.zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
        this.zoomLabel.setAttribute("title", this.t("zoomResetTip"));
        this.zoomLabel.setAttribute("aria-label", this.t("zoomResetTip"));
        this.zoomLabel.setAttribute(
          "data-default",
          String(Math.abs(zoom - 1.0) < 0.001)
        );
      }
      let isMobile = Boolean(app?.mobileUA);
      setButtonIcon(
        this.mobileUaBtn,
        "mobile",
        isMobile ? this.t("mobileUaOnTip") : this.t("mobileUaOffTip")
      );
      this.mobileUaBtn?.setAttribute("data-on", String(isMobile));
    },

    _syncPanelMode() {
      let docked = Services.prefs.getBoolPref(PREF_DOCKED, false);
      this.panel?.setAttribute("data-mode", docked ? "docked" : "floating");
      setButtonIcon(
        this.dockBtn,
        docked ? "float" : "dock",
        docked ? this.t("floatTip") : this.t("dockTip")
      );
      this.dockBtn?.setAttribute("data-on", String(docked));
      if (this.splitter) {
        this.splitter.hidden = this.panel.hidden || !docked;
      }
      const w = parseInt(this.panel?.getAttribute("width") || "460", 10);
      if (Number.isFinite(w) && w >= 320 && w <= 860) {
        this.panel.style.width = `${w}px`;
      }
    },

    _getSidebarWidth() {
      const raw = Services.prefs.getIntPref(PREF_SIDEBAR_WIDTH, DEFAULT_SIDEBAR_W);
      if (!Number.isFinite(raw)) {
        return DEFAULT_SIDEBAR_W;
      }
      return Math.max(MIN_SIDEBAR_W, Math.min(MAX_SIDEBAR_W, raw));
    },

    _syncCollapsedState() {
      let collapsed = Services.prefs.getBoolPref(PREF_COLLAPSED, false);
      if (collapsed) {
        this.sidebar.setAttribute("collapsed-rail", "true");
        document.documentElement.style.setProperty("--ay-sidebar-w", "52px");
        this.browserBox?.style.setProperty("--ay-sidebar-w", "52px");
        this.sidebarToggleBtn?.setAttribute("data-active", "false");
        setButtonIcon(this.collapseBtn, "chevronRight", this.t("expandSidebarTip"));
      } else {
        const w = `${this._getSidebarWidth()}px`;
        this.sidebar.removeAttribute("collapsed-rail");
        document.documentElement.style.setProperty("--ay-sidebar-w", w);
        this.browserBox?.style.setProperty("--ay-sidebar-w", w);
        this.sidebarToggleBtn?.setAttribute("data-active", "true");
        setButtonIcon(this.collapseBtn, "chevronLeft", this.t("collapseSidebarTip"));
      }
    },

    closeTabCtxMenu() {
      if (this.tabCtxMenu) {
        this.tabCtxMenu.hidden = true;
        this.tabCtxMenu.replaceChildren();
      }
    },

    openTabCtxMenu(ev, tab) {
      if (!this.tabCtxMenu || !tab) {
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      this.closeColorsPopover();
      this.closeProfilePopover();
      this._splitView?.closePopover();

      const menu = this.tabCtxMenu;
      menu.replaceChildren();
      const addItem = (iconName, label, onClick, { danger = false } = {}) => {
        const btn = h("button", {
          class: danger ? "ay-ctx-item ay-ctx-danger" : "ay-ctx-item",
          type: "button",
        });
        btn.append(svgIcon(iconName), h("span", { class: "ay-ctx-label" }, label));
        btn.addEventListener("click", clickEv => {
          clickEv.stopPropagation();
          this.closeTabCtxMenu();
          onClick();
        });
        menu.append(btn);
      };
      const addSep = () => menu.append(h("div", { class: "ay-ctx-sep" }));

      const sv = tab.splitview || null;
      const activeWsId = this._activeWorkspaceId;
      const activeSv =
        gBrowser.activeSplitView &&
        gBrowser.activeSplitView.tabs[0] &&
        this._getTabWorkspaceId(gBrowser.activeSplitView.tabs[0]) === activeWsId
          ? gBrowser.activeSplitView
          : null;

      if (sv) {
        if (sv.tabs.length < 5) {
          addItem("plus", this.t("splitViewNewTabInSplit"), () =>
            this._splitView?.addPane(null, sv)
          );
        }
        addItem("splitGrid", this.t("splitViewOpenLayoutMenu"), () => {
          gBrowser.selectedTab = tab;
          this._splitView?.openPopover();
        });
        addItem("arrowLeft", this.t("splitViewReverse"), () =>
          sv.reverseTabs("ay_sidebar")
        );
        if (sv.tabs.length >= 3) {
          addItem("detachPane", this.t("splitViewRemoveThisPane"), () =>
            this._splitView?.removePane(tab)
          );
        }
        addItem(
          "close",
          this.t("splitViewUnsplitAll"),
          () => {
            sv.unsplitTabs("ay_sidebar");
            if (sv.isConnected) {
              sv.remove();
            }
            this._splitView?._clearSplitViewUI();
            this.renderWorkspaces();
          },
          { danger: true }
        );
        addSep();
      } else {
        if (activeSv && activeSv.tabs.length < 5 && !tab.pinned) {
          addItem("splitGrid", this.t("splitViewAddToActive"), () =>
            this._splitView?.addPane(tab, activeSv)
          );
        } else if (!tab.pinned) {
          addItem("splitGrid", this.t("splitViewOpenHere"), () => {
            gBrowser.selectedTab = tab;
            this._splitView?.applySnapLayout("cols-2");
          });
        }
      }

      addItem("folderPlus", this.t("splitViewAddGroupCtx"), () =>
        this.openTabGroupModal(tab.group || null, tab)
      );
      if (
        !tab.selected &&
        !tab.splitview &&
        tab.linkedBrowser?.isRemoteBrowser &&
        !tab.hasAttribute("pending")
      ) {
        addItem("moon", this.t("sleepTabCtx"), () =>
          this._memorySaver?.sleepTab(tab, { force: true })
        );
      }
      addSep();
      addItem(
        "trash",
        this.t("closeTabTip"),
        () => {
          if (this._splitView?.closePane) {
            this._splitView.closePane(tab);
          } else {
            gBrowser.removeTab(tab);
          }
        },
        { danger: true }
      );

      menu.hidden = false;
      menu.style.left = "0px";
      menu.style.top = "0px";
      const mw = menu.offsetWidth || 228;
      const mh = menu.offsetHeight || 180;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const x = Math.max(8, Math.min(vw - mw - 8, ev.clientX));
      const y = Math.max(8, Math.min(vh - mh - 8, ev.clientY));
      menu.style.left = `${Math.round(x)}px`;
      menu.style.top = `${Math.round(y)}px`;
    },

    _syncTabsLayoutState() {
      let isVertical = Services.prefs.getBoolPref(PREF_VERTICAL, false);
      document.documentElement.toggleAttribute("ayascell-vertical-tabs", isVertical);
      if (this.tabsLayoutBtn) {
        const label = h(
          "span",
          {},
          isVertical ? this.t("horizontalTabs") : this.t("verticalTabs")
        );
        this.tabsLayoutBtn.replaceChildren(svgIcon("tabs"), label);
        this.tabsLayoutBtn.setAttribute("data-on", String(isVertical));
        this.tabsLayoutBtn.setAttribute("title", label.textContent);
      }
    },

    /* ---------- Quick Colors & Theme Popover ---------- */
    toggleColorsPopover() {
      if (!this.colorsPopover) {
        return;
      }
      if (!this.colorsPopover.hidden) {
        this.closeColorsPopover();
        return;
      }
      this.closeTabCtxMenu();
      this._splitView?.closePopover();
      if (!this.profilePopover.hidden) {
        this.closeProfilePopover();
      }
      this.renderColorsPopover();
      this.colorsPopover.hidden = false;
      this.colorsBtn?.setAttribute("data-open", "true");
    },

    closeColorsPopover() {
      if (!this.colorsPopover) {
        return;
      }
      this.colorsPopover.hidden = true;
      this.colorsBtn?.setAttribute("data-open", "false");
    },

    _syncColorsPopover() {
      const curMode = this.getThemeMode();
      for (const { el, mode } of this._cpModeBtns) {
        el.setAttribute("data-active", String(curMode === mode));
      }
      const curAccent = this._themeMod.getGlobalAccent();
      const followWs = this._themeMod.getFollowWorkspace();
      for (const { el, hex } of this._cpSwatchEls) {
        el.setAttribute(
          "data-selected",
          String(!followWs && curAccent === hex.toUpperCase())
        );
      }
      if (this._cpDot) {
        this._cpDot.style.backgroundColor = curAccent;
      }
      if (this._cpFollowCheck) {
        this._cpFollowCheck.checked = followWs;
      }
      if (
        this._cpCtrl &&
        !document.activeElement?.classList?.contains("ay-cp-hex")
      ) {
        this._cpCtrl.setValue(curAccent);
      }
    },

    renderColorsPopover() {
      if (!this.colorsPopover) {
        return;
      }
      this.colorsPopover.replaceChildren();
      const loc = this._i18n.getLocale();
      this.colorsPopover.append(
        h("div", { class: "ay-pop-header" }, this.t("colorsTitle"))
      );

      const curMode = this.getThemeMode();
      const modeSeg = h("div", { class: "ay-pop-theme-seg" });
      this._cpModeBtns = [];
      for (const [mode, iconName, labelKey] of [
        ["system", "monitor", "themeSystem"],
        ["light", "sun", "themeLight"],
        ["dark", "moon", "themeDark"],
      ]) {
        const btn = h("button", {
          class: "ay-pop-theme-btn",
          type: "button",
          "data-active": String(curMode === mode),
        });
        btn.append(svgIcon(iconName), h("span", {}, this.t(labelKey)));
        btn.addEventListener("click", () => this.setThemeMode(mode));
        this._cpModeBtns.push({ el: btn, mode });
        modeSeg.append(btn);
      }
      this.colorsPopover.append(modeSeg);

      const curAccent = this._themeMod.getGlobalAccent();
      const followWs = this._themeMod.getFollowWorkspace();
      const swatchGrid = h("div", { class: "ay-swatch-grid" });
      this._cpSwatchEls = [];
      for (const preset of this._accentPresets) {
        const sw = h("button", {
          class: "ay-swatch-circle",
          type: "button",
          title: loc === "en" ? preset.en : preset.tr,
          "aria-label": loc === "en" ? preset.en : preset.tr,
          "data-selected": String(
            !followWs && curAccent === preset.hex.toUpperCase()
          ),
        });
        sw.style.backgroundColor = preset.hex;
        sw.addEventListener("click", () => {
          if (this._themeMod.getFollowWorkspace()) {
            this._themeMod.setFollowWorkspace(false);
          }
          this._themeMod.setGlobalAccent(preset.hex);
        });
        this._cpSwatchEls.push({ el: sw, hex: preset.hex });
        swatchGrid.append(sw);
      }
      this.colorsPopover.append(swatchGrid);

      const customBtn = h("button", {
        class: "ay-pop-custom-btn",
        type: "button",
        title: this.t("customColorToggle"),
      });
      this._cpDot = h("span", { class: "ay-pop-color-dot" });
      this._cpDot.style.backgroundColor = curAccent;
      const customChev = svgIcon(
        this._colorPickerOpen ? "chevronDown" : "chevronRight"
      );
      customBtn.append(
        this._cpDot,
        h("span", { class: "ay-pop-custom-label" }, this.t("customColorLabel")),
        customChev
      );

      const cpWrap = h("div", { class: "ay-pop-cp-wrap" });
      cpWrap.hidden = !this._colorPickerOpen;
      this._cpCtrl = this._createColorPicker(document, {
        value: curAccent,
        hexLabel: this.t("hexLabel"),
        onInput: hex => {
          if (this._themeMod.getFollowWorkspace()) {
            this._themeMod.setFollowWorkspace(false);
          }
          this._themeMod.setGlobalAccent(hex);
        },
      });
      cpWrap.append(this._cpCtrl.el);

      customBtn.addEventListener("click", () => {
        this._colorPickerOpen = !this._colorPickerOpen;
        cpWrap.hidden = !this._colorPickerOpen;
        customChev.replaceWith(
          svgIcon(this._colorPickerOpen ? "chevronDown" : "chevronRight")
        );
        this.renderColorsPopover();
      });
      this.colorsPopover.append(customBtn, cpWrap);

      const switchRow = h("label", { class: "ay-pop-switch-row" });
      switchRow.append(h("span", {}, this.t("followWsColorLabel")));
      const switchInput = h("input", { type: "checkbox" });
      switchInput.checked = followWs;
      switchInput.addEventListener("change", () => {
        this._themeMod.setFollowWorkspace(switchInput.checked);
      });
      this._cpFollowCheck = switchInput;
      switchRow.append(switchInput);
      this.colorsPopover.append(switchRow);

      const footer = h("div", { class: "ay-pop-footer" });
      const allBtn = h("button", { class: "ay-pop-action", type: "button" });
      allBtn.append(
        svgIcon("settings"),
        h("span", {}, this.t("openAppearanceSettingsBtn"))
      );
      allBtn.addEventListener("click", () => {
        this.closeColorsPopover();
        this.openSettingsModal("appearance");
      });
      footer.append(allBtn);
      this.colorsPopover.append(footer);
    },

    /* ---------- Tier 1: Chrome-Style Profiles ---------- */
    async loadProfiles() {
      this._profiles = await this._profilesMod.load();
      this._currentProfile =
        this._profiles.find(p => this._profilesMod.isCurrent(p)) ||
        this._profiles[0] ||
        null;
      this._syncProfilePill();
      if (!this.profilePopover.hidden) {
        this.renderProfilePopover();
      }
    },

    _syncProfilePill() {
      if (!this.profileBtn || !this._currentProfile) {
        return;
      }
      const iconEl = h("span", { class: "ay-pill-icon" });
      if (String(this._currentProfile.icon || "").startsWith("svg:")) {
        renderBadgeContent(
          iconEl,
          this._currentProfile.icon,
          this._currentProfile.name.charAt(0).toUpperCase()
        );
      } else {
        iconEl.classList.add("ay-profile-dot");
      }
      const label = h("span", { class: "ay-profile-name" }, this._currentProfile.name);
      this.profileBtn.replaceChildren(iconEl, label);
      this.profileBtn.setAttribute(
        "title",
        this.t("profileBtnTip", { name: this._currentProfile.name })
      );
      this.profileBtn.style.setProperty(
        "--ay-ws-color",
        this._currentProfile.accentColor
      );
    },

    async toggleProfilePopover() {
      if (!this.profilePopover.hidden) {
        this.closeProfilePopover();
        return;
      }
      this.closeTabCtxMenu();
      this.closeColorsPopover();
      this._splitView?.closePopover();
      await this.loadProfiles();
      this.renderProfilePopover();
      this.profilePopover.hidden = false;
      this.profileBtn?.setAttribute("data-open", "true");
    },

    closeProfilePopover() {
      this.profilePopover.hidden = true;
      this.profileBtn?.setAttribute("data-open", "false");
    },

    renderProfilePopover() {
      this.profilePopover.replaceChildren();
      this.profilePopover.append(
        h("div", { class: "ay-pop-header" }, this.t("profilesHeader"))
      );

      if (this._currentProfile) {
        const card = h("div", { class: "ay-pop-active" });
        const badge = h("span", { class: "ay-badge" });
        renderBadgeContent(
          badge,
          this._currentProfile.icon,
          this._currentProfile.name.charAt(0).toUpperCase()
        );
        badge.style.setProperty("--ay-badge-color", this._currentProfile.accentColor);
        const info = h("div", { class: "ay-pop-active-info" });
        info.append(
          h("span", { class: "ay-pop-active-name" }, this._currentProfile.name),
          h("span", { class: "ay-pop-active-sub" }, this.t("activeProfileLabel"))
        );
        const editBtn = h("button", {
          class: "ay-icon-btn",
          type: "button",
          title: this.t("editProfileBtn"),
        });
        editBtn.append(svgIcon("edit"));
        editBtn.addEventListener("click", () => {
          this.closeProfilePopover();
          this.openProfileModal(this._currentProfile);
        });
        card.append(badge, info, editBtn);
        this.profilePopover.append(card);
      }

      const others = this._profiles.filter(
        p =>
          !this._profilesMod.isCurrent(p) &&
          (this._showArchivedProfiles || !p.archived)
      );
      this.profilePopover.append(
        h("div", { class: "ay-pop-header" }, this.t("otherProfilesLabel"))
      );
      const list = h("div", { class: "ay-pop-list" });
      if (others.length === 0) {
        list.append(h("div", { class: "ay-pop-empty" }, this.t("noOtherProfiles")));
      } else {
        for (const p of others) {
          const row = h("div", {
            class: "ay-row",
            role: "button",
            tabindex: "0",
            "data-dimmed": String(p.archived),
          });
          const badge = h("span", { class: "ay-badge" });
          renderBadgeContent(badge, p.icon, p.name.charAt(0).toUpperCase());
          badge.style.setProperty("--ay-badge-color", p.accentColor);
          const editBtn = h("button", {
            class: "ay-row-edit",
            type: "button",
            title: this.t("editProfileBtn"),
          });
          editBtn.append(svgIcon("dots"));
          editBtn.addEventListener("click", ev => {
            ev.stopPropagation();
            this.closeProfilePopover();
            this.openProfileModal(p);
          });
          row.append(badge, h("span", { class: "ay-row-label" }, p.name), editBtn);
          row.addEventListener("click", () => {
            this.closeProfilePopover();
            this._profilesMod.launch(p);
          });
          list.append(row);
        }
      }
      this.profilePopover.append(list);

      const footer = h("div", { class: "ay-pop-footer" });
      const settingsBtn = h("button", {
        class: "ay-pop-action",
        type: "button",
      });
      settingsBtn.append(svgIcon("settings"), h("span", {}, this.t("settingsBtn")));
      settingsBtn.addEventListener("click", () => {
        this.closeProfilePopover();
        this.openSettingsModal("appearance");
      });
      footer.append(settingsBtn);

      const addBtn = h("button", {
        class: "ay-pop-action ay-pop-action-primary",
        type: "button",
      });
      addBtn.append(svgIcon("plus"), h("span", {}, this.t("newProfileBtn")));
      addBtn.addEventListener("click", () => {
        this.closeProfilePopover();
        this.openProfileModal(null);
      });
      footer.append(addBtn);

      const hasArchived = this._profiles.some(
        p => !this._profilesMod.isCurrent(p) && p.archived
      );
      if (hasArchived || this._showArchivedProfiles) {
        const archBtn = h("button", { class: "ay-pop-action", type: "button" });
        archBtn.append(
          svgIcon("archive"),
          h(
            "span",
            {},
            this._showArchivedProfiles
              ? this.t("hideArchivedProfilesBtn")
              : this.t("showArchivedProfilesBtn")
          )
        );
        archBtn.addEventListener("click", () => {
          this._showArchivedProfiles = !this._showArchivedProfiles;
          this.renderProfilePopover();
        });
        footer.append(archBtn);
      }

      this.profilePopover.append(footer);
    },

    /* ---------- Quick Apps (Per-Workspace Isolated Container) ---------- */
    renderQuickApps() {
      this.quickAppsList.replaceChildren();
      const apps = this._quickAppsMod.list();
      const visible = this._showHiddenApps ? apps : apps.filter(a => !a.hidden);

      for (const app of visible) {
        const tile = h("div", {
          class: "ay-app-tile",
          role: "listitem",
          tabindex: "0",
          title: `${app.name}\n${app.url}`,
          "data-active": String(app.id === this._activeAppId),
          "data-dimmed": String(app.hidden),
        });

        const editBtn = h("button", {
          class: "ay-tile-edit-btn",
          type: "button",
          title: this.t("editQuickAppTip"),
          "aria-label": this.t("editQuickAppTip"),
        });
        editBtn.append(svgIcon("dots"));
        editBtn.addEventListener("click", ev => {
          ev.stopPropagation();
          this.openQuickAppModal(app);
        });

        tile.append(buildAppIconNode(app), editBtn);

        const open = () => this.openQuickApp(app);
        tile.addEventListener("click", open);
        tile.addEventListener("keydown", ev => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            open();
          }
        });
        this.quickAppsList.append(tile);
      }
    },

    openQuickApp(app) {
      if (this._activeAppId === app.id && !this.panel.hidden) {
        this.closeQuickAppPanel();
        return;
      }

      this._activeAppId = app.id;
      const key = this._activeAppKey();
      const iconWrap = buildAppIconNode(app);
      this.panelBadge.replaceChildren(...iconWrap.childNodes);
      this.panelTitle.textContent = app.name;

      const now = Date.now();
      for (const [k, br] of this._appBrowsers.entries()) {
        if (k !== key) {
          if (!br.hidden) {
            this._appLastActiveAt.set(k, now);
          }
          br.hidden = true;
          try {
            br.docShellIsActive = false;
            br.preserveLayers?.(false);
          } catch {}
        }
      }

      let browser = this._appBrowsers.get(key);
      if (!browser) {
        const ws = this._workspacesMod.getById(this._activeWorkspaceId);
        browser = document.createXULElement("browser");
        browser.setAttribute("type", "content");
        browser.setAttribute("remote", "true");
        browser.setAttribute("disableglobalhistory", "true");
        browser.setAttribute("maychangeremoteness", "true");
        browser.setAttribute("usercontextid", String(ws?.userContextId || 0));
        browser.setAttribute("autocompletepopup", "PopupAutoComplete");
        browser.setAttribute("tooltip", "aHTMLTooltip");
        browser.setAttribute("flex", "1");
        this.panelStack.append(browser);
        this._appBrowsers.set(key, browser);

        const desiredZoom = app.zoom ?? 1.0;
        const applyZoom = () => {
          try {
            browser.fullZoom =
              this._quickAppsMod.list().find(a => a.id === app.id)?.zoom ??
              desiredZoom;
          } catch {}
        };
        browser.addEventListener("DOMTitleChanged", applyZoom);
        browser.addEventListener("load", applyZoom, true);

        if (app.mobileUA) {
          this._applyMobileUA(browser, true);
        }
        browser.fixupAndLoadURIString(app.url, {
          triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal(
            {}
          ),
        });
        applyZoom();
        window.setTimeout(applyZoom, 1200);
      } else {
        browser.hidden = false;
        try {
          browser.fullZoom = app.zoom ?? 1.0;
        } catch {}
      }
      try {
        browser.docShellIsActive = true;
      } catch {}
      this._appLastActiveAt.set(key, now);

      this.panel.hidden = false;
      this._syncPanelMode();
      this._syncActiveAppControls();
      this.renderQuickApps();
    },

    unloadQuickApp(key) {
      const br = this._appBrowsers.get(key);
      if (br) {
        try {
          br.remove();
        } catch {}
        this._appBrowsers.delete(key);
      }
      this._appLastActiveAt.delete(key);
    },

    unloadIdleQuickApps(maxIdleMs, isProtectedFn) {
      const now = Date.now();
      for (const [k, br] of [...this._appBrowsers.entries()]) {
        if (!br.hidden && !this.panel.hidden) {
          continue;
        }
        const last = this._appLastActiveAt.get(k) || 0;
        if (now - last < maxIdleMs) {
          continue;
        }
        if (typeof isProtectedFn === "function" && isProtectedFn(br)) {
          continue;
        }
        this.unloadQuickApp(k);
      }
    },

    closeQuickAppPanel() {
      const now = Date.now();
      for (const [k, br] of this._appBrowsers.entries()) {
        if (!br.hidden) {
          this._appLastActiveAt.set(k, now);
        }
        try {
          br.docShellIsActive = false;
          br.preserveLayers?.(false);
        } catch {}
      }
      this._activeAppId = null;
      this.panel.hidden = true;
      if (this.splitter) {
        this.splitter.hidden = true;
      }
      this.renderQuickApps();
    },

    _openNewTabInActiveWs({ background = false } = {}) {
      const activeWs = this._workspacesMod.getById(this._activeWorkspaceId);
      const created = gBrowser.addTrustedTab("about:newtab", {
        userContextId: activeWs?.userContextId || 0,
        ...(background ? { inBackground: true } : {}),
      });
      if (activeWs) {
        this._tagTab(created, activeWs);
      }
      if (!background) {
        gBrowser.selectedTab = created;
      }
      return created;
    },

    _syncTabMultiSelectUI() {
      if (!this.workspacesTabs) {
        return;
      }
      for (const row of this.workspacesTabs.querySelectorAll(".ay-ws-tab-item")) {
        const tab = row._ayTab;
        const multi = Boolean(tab?.multiselected);
        if (multi) {
          row.setAttribute("data-multiselected", "true");
        } else {
          row.removeAttribute("data-multiselected");
        }
      }
    },

    /* ---------- Tier 2: Workspace Icon Rail + Active Workspace Tabs ---------- */
    renderWorkspaces() {
      const all = this._workspacesMod.list();
      if (!all.some(ws => ws.id === this._activeWorkspaceId)) {
        this._activeWorkspaceId = this._workspacesMod.getActiveId();
      }
      this._syncActiveWsPill();

      const activeWs =
        all.find(ws => ws.id === this._activeWorkspaceId) || all[0] || null;
      const nonArchived = all.filter(ws => !ws.archived || ws.id === activeWs?.id);
      const archived = all.filter(ws => ws.archived && ws.id !== activeWs?.id);

      if (this.workspacesRail) {
        this.workspacesRail.replaceChildren();
        for (const ws of nonArchived) {
          const isCurrent = ws.id === activeWs?.id;
          const wsCount = this._tabsForWorkspace(ws.id).length;
          const pillTitle = wsCount > 0 ? `${ws.name} (${wsCount})` : ws.name;
          const btn = h("button", {
            class: "ay-ws-pill-btn",
            type: "button",
            role: "tab",
            "aria-selected": String(isCurrent),
            "aria-label": pillTitle,
            title: pillTitle,
            "data-active": String(isCurrent),
          });
          btn.style.setProperty("--ay-ws-color", ws.accentColor);
          renderBadgeContent(btn, ws.icon, ws.name.charAt(0).toUpperCase());
          btn.addEventListener("click", () => this.switchWorkspace(ws.id));
          btn.addEventListener("contextmenu", ev => {
            ev.preventDefault();
            this.openWorkspaceModal(ws);
          });
          this.workspacesRail.append(btn);
        }
        const addBtn = h("button", {
          class: "ay-ws-pill-btn ay-ws-pill-add",
          type: "button",
          title: this.t("newWsTip"),
          "aria-label": this.t("newWsTip"),
        });
        addBtn.append(svgIcon("plus"));
        addBtn.addEventListener("click", () => this.openWorkspaceModal(null));
        this.workspacesRail.append(addBtn);
      }

      if (this.wsActiveBar && activeWs) {
        const tabs = this._tabsForWorkspace(activeWs.id);
        const newGroupBtn = h("button", {
          class: "ay-icon-btn",
          type: "button",
          title: this.t("newTabGroupTip"),
          "aria-label": this.t("newTabGroupTip"),
        });
        newGroupBtn.append(svgIcon("folderPlus"));
        newGroupBtn.addEventListener("click", () => this.openTabGroupModal(null));

        const newTabBtn = h("button", {
          class: "ay-icon-btn",
          type: "button",
          title: this.t("newTabInWs"),
          "aria-label": this.t("newTabInWs"),
        });
        newTabBtn.append(svgIcon("plus"));
        newTabBtn.addEventListener("click", () => this._openNewTabInActiveWs());
        newTabBtn.addEventListener("auxclick", ev => {
          if (ev.button === 1) {
            ev.preventDefault();
            this._openNewTabInActiveWs({ background: true });
          }
        });
        const manageBtn = h("button", {
          class: "ay-icon-btn",
          type: "button",
          title: this.t("manageActiveWsTip"),
          "aria-label": this.t("manageActiveWsTip"),
        });
        manageBtn.append(svgIcon("dots"));
        manageBtn.addEventListener("click", () =>
          this.openWorkspaceModal(activeWs)
        );
        this.wsActiveBar.replaceChildren(
          h("span", { class: "ay-ws-active-name" }, activeWs.name),
          h("span", { class: "ay-ws-count" }, String(tabs.length)),
          newGroupBtn,
          newTabBtn,
          manageBtn
        );
      }

      if (this.workspacesTabs && activeWs) {
        this.workspacesTabs.replaceChildren();
        const tabs = this._tabsForWorkspace(activeWs.id);
        const buildTabRow = (tab, accentHex, opts = {}) => {
          const isHomeHibernated = tab.hasAttribute("ay-home-hibernated");
          const isSleeping = Boolean(
            isHomeHibernated ||
              tab.hasAttribute("pending") ||
              (tab.linkedBrowser && !tab.linkedBrowser.isConnected)
          );
          const displayLabel =
            isHomeHibernated && (!tab.label || tab.label === "about:blank")
              ? this.t("newTabInWs")
              : tab.label || this.t("newTabInWs");
          const item = h("div", {
            class: "ay-ws-tab-item",
            role: "listitem",
            draggable: "true",
            "data-selected": String(tab.selected),
            "data-multiselected": String(Boolean(tab.multiselected)),
            "data-sleeping": String(isSleeping),
            title: isSleeping
              ? `${displayLabel} — ${this.t("tabSleepingTip")}`
              : displayLabel,
          });
          item._ayTab = tab;
          item.style.setProperty("--ay-ws-color", accentHex);

          if (opts.splitIndex) {
            item.append(
              h("span", { class: "ay-sv-pane-num" }, String(opts.splitIndex))
            );
          }

          const rawIconUrl = tab.image || "";
          const uriSpec = tab.linkedBrowser?.currentURI?.spec || "";
          const isPbIcon =
            rawIconUrl === "chrome://browser/skin/privatebrowsing/favicon.svg";
          const isAyascellInternal =
            isHomeHibernated ||
            uriSpec === "about:newtab" ||
            uriSpec === "about:home" ||
            uriSpec.startsWith("chrome://ayascell/content/newtab/") ||
            uriSpec.startsWith("chrome://ayascell/content/welcome/");
          let iconUrl = "";
          if (isPbIcon) {
            iconUrl = "chrome://branding/content/about-logo-private.png";
          } else if (rawIconUrl.startsWith("chrome://branding/")) {
            iconUrl = rawIconUrl;
          } else if (isAyascellInternal) {
            iconUrl = "chrome://branding/content/icon32.png";
          } else if (rawIconUrl && !rawIconUrl.startsWith("chrome://")) {
            iconUrl = rawIconUrl;
          }

          if (iconUrl) {
            const img = h("img", {
              class: "ay-ws-tab-icon",
              src: iconUrl,
              alt: "",
            });
            const dot = h("span", { class: "ay-ws-tab-dot" });
            dot.hidden = true;
            img.addEventListener(
              "error",
              () => {
                img.remove();
                dot.hidden = false;
              },
              { once: true }
            );
            item.append(img, dot);
          } else {
            item.append(h("span", { class: "ay-ws-tab-dot" }));
          }
          item.append(
            h(
              "span",
              { class: "ay-ws-tab-title" },
              displayLabel
            )
          );
          if (opts.splitView) {
            const detachBtn = h("button", {
              class: "ay-ws-tab-detach",
              type: "button",
              title: this.t("splitViewRemoveThisPane"),
              "aria-label": this.t("splitViewRemoveThisPane"),
            });
            detachBtn.append(svgIcon("detachPane"));
            detachBtn.addEventListener("click", ev => {
              ev.stopPropagation();
              this._splitView?.removePane(tab);
            });
            item.append(detachBtn);
          }
          const closeBtn = h("button", {
            class: "ay-ws-tab-close",
            type: "button",
            title: this.t("closeTabTip"),
          });
          closeBtn.append(svgIcon("close"));
          const closeRowTab = () => {
            if (tab.multiselected) {
              gBrowser.removeMultiSelectedTabs();
            } else if (this._splitView?.closePane) {
              this._splitView.closePane(tab);
            } else {
              gBrowser.removeTab(tab);
            }
          };
          closeBtn.addEventListener("click", ev => {
            ev.stopPropagation();
            closeRowTab();
          });
          item.append(closeBtn);
          item.addEventListener("mousedown", ev => {
            if (ev.button === 1) {
              ev.preventDefault();
            }
          });
          item.addEventListener("click", ev => {
            if (ev.button !== 0) {
              return;
            }
            const accel = ev.getModifierState("Accel");
            if (ev.shiftKey) {
              ev.preventDefault();
              const last = gBrowser.lastMultiSelectedTab;
              if (!accel) {
                gBrowser.selectedTab = last;
                gBrowser.clearMultiSelectedTabs();
              }
              gBrowser.addRangeToMultiSelectedTabs(last, tab);
              this._syncTabMultiSelectUI();
              return;
            }
            if (accel) {
              ev.preventDefault();
              if (tab.multiselected) {
                gBrowser.removeFromMultiSelectedTabs(tab);
              } else if (tab !== gBrowser.selectedTab) {
                gBrowser.addToMultiSelectedTabs(tab);
                gBrowser.lastMultiSelectedTab = tab;
              }
              this._syncTabMultiSelectUI();
              return;
            }
            if (
              ev.altKey &&
              Services.prefs.getBoolPref("browser.tabs.splitView.enabled", false)
            ) {
              ev.preventDefault();
              if (
                !tab.selected &&
                !gBrowser.selectedTab.hidden &&
                !tab.splitview &&
                !gBrowser.selectedTab.splitview &&
                !tab.pinned &&
                !gBrowser.selectedTab.pinned
              ) {
                gBrowser.addTabSplitView([gBrowser.selectedTab, tab], {
                  insertBefore: gBrowser.selectedTab,
                  trigger: "alt_click",
                });
              }
              return;
            }
            if (gBrowser.multiSelectedTabsCount > 0) {
              gBrowser.clearMultiSelectedTabs();
            }
            gBrowser.selectedTab = tab;
            this._lastActiveTabByWs.set(activeWs.id, tab);
            this._syncTabMultiSelectUI();
          });
          item.addEventListener("auxclick", ev => {
            if (ev.button !== 1) {
              return;
            }
            ev.preventDefault();
            ev.stopPropagation();
            closeRowTab();
          });
          item.addEventListener("dblclick", ev => {
            if (
              ev.button !== 0 ||
              ev.target.closest("button") ||
              !Services.prefs.getBoolPref("browser.tabs.closeTabByDblclick", false)
            ) {
              return;
            }
            ev.preventDefault();
            closeRowTab();
          });
          item.addEventListener("contextmenu", ev => {
            this.openTabCtxMenu(ev, tab);
          });
          return item;
        };

        const renderTabSequence = (container, seqTabs, accentHex) => {
          const seqSet = new Set(seqTabs);
          const seenSplits = new Set();
          for (const tab of seqTabs) {
            const sv = tab.splitview;
            if (sv && sv.tabs.length >= 2) {
              if (seenSplits.has(sv)) {
                continue;
              }
              seenSplits.add(sv);
              const svTabs = sv.tabs.filter(t => seqSet.has(t));
              const isSvActive = svTabs.some(t => t.selected);
              const card = h("div", {
                class: "ay-sv-sidebar-card",
                "data-active": String(isSvActive),
              });
              card._aySplitView = sv;
              const header = h("div", {
                class: "ay-sv-sb-header",
                draggable: "true",
              });
              header._aySplitView = sv;
              header.append(
                svgIcon("splitGrid"),
                h(
                  "span",
                  { class: "ay-sv-sb-label" },
                  this.t("splitViewBadgeLabel")
                ),
                h("span", { class: "ay-sv-sb-count" }, String(sv.tabs.length))
              );
              const actions = h("span", { class: "ay-sv-sb-actions" });
              if (sv.tabs.length < 5) {
                const addPaneBtn = h("button", {
                  class: "ay-tg-act-btn",
                  type: "button",
                  title: this.t("splitViewNewTabInSplit"),
                  "aria-label": this.t("splitViewNewTabInSplit"),
                });
                addPaneBtn.append(svgIcon("plus"));
                addPaneBtn.addEventListener("click", ev => {
                  ev.stopPropagation();
                  this._splitView?.addPane(null, sv);
                });
                actions.append(addPaneBtn);
              }
              const moreBtn = h("button", {
                class: "ay-tg-act-btn",
                type: "button",
                title: this.t("splitViewOpenLayoutMenu"),
                "aria-label": this.t("splitViewOpenLayoutMenu"),
              });
              moreBtn.append(svgIcon("dots"));
              moreBtn.addEventListener("click", ev => {
                ev.stopPropagation();
                if (svTabs[0]) {
                  gBrowser.selectedTab = svTabs[0];
                }
                this._splitView?.openPopover();
              });
              actions.append(moreBtn);
              header.append(actions);
              header.addEventListener("click", () => {
                if (svTabs[0]) {
                  gBrowser.selectedTab = svTabs[0];
                  this._lastActiveTabByWs.set(activeWs.id, svTabs[0]);
                }
              });

              const body = h("div", { class: "ay-sv-sb-body" });
              svTabs.forEach((st, idx) => {
                body.append(
                  buildTabRow(st, accentHex, {
                    splitIndex: idx + 1,
                    splitView: sv,
                  })
                );
              });
              card.append(header, body);
              container.append(card);
            } else {
              container.append(buildTabRow(tab, accentHex));
            }
          }
        };

        if (tabs.length === 0) {
          this.workspacesTabs.append(
            h("div", { class: "ay-ws-empty" }, this.t("noOpenTabs"))
          );
        } else {
          const seenGroups = new Set();
          for (const tab of tabs) {
            const grp = tab.group;
            if (grp) {
              if (seenGroups.has(grp)) {
                continue;
              }
              seenGroups.add(grp);
              const grpTabs = tabs.filter(t => t.group === grp);
              const grpHex = TG_HEX_BY_ID.get(grp.color) || "#3B82F6";
              const card = h("div", { class: "ay-tg-card" });
              card._ayGroup = grp;
              card.style.setProperty("--ay-tg-color", grpHex);

              const header = h("div", {
                class: "ay-tg-header",
                role: "button",
                tabindex: "0",
              });
              header._ayGroup = grp;
              const chev = svgIcon(
                grp.collapsed ? "chevronRight" : "chevronDown"
              );
              const dot = h("span", { class: "ay-tg-dot" });
              const lbl = h(
                "span",
                { class: "ay-tg-label" },
                grp.label || this.t("unnamedGroup")
              );
              const count = h("span", { class: "ay-tg-count" }, String(grpTabs.length));
              const actions = h("span", { class: "ay-tg-actions" });

              const addInGrpBtn = h("button", {
                class: "ay-tg-act-btn",
                type: "button",
                title: this.t("newTabInGroupTip"),
                "aria-label": this.t("newTabInGroupTip"),
              });
              addInGrpBtn.append(svgIcon("plus"));
              addInGrpBtn.addEventListener("click", ev => {
                ev.stopPropagation();
                const created = gBrowser.addTrustedTab("about:newtab", {
                  userContextId: activeWs.userContextId || 0,
                });
                this._tagTab(created, activeWs);
                try {
                  grp.addTabs([created]);
                  grp.collapsed = false;
                } catch {}
                gBrowser.selectedTab = created;
              });

              const editGrpBtn = h("button", {
                class: "ay-tg-act-btn",
                type: "button",
                title: this.t("manageGroupTip"),
                "aria-label": this.t("manageGroupTip"),
              });
              editGrpBtn.append(svgIcon("dots"));
              editGrpBtn.addEventListener("click", ev => {
                ev.stopPropagation();
                this.openTabGroupModal(grp);
              });

              actions.append(addInGrpBtn, editGrpBtn);
              header.append(chev, dot, lbl, count, actions);

              const toggleCollapse = () => {
                grp.collapsed = !grp.collapsed;
                window.setTimeout(() => this.renderWorkspaces(), 0);
              };
              header.addEventListener("click", toggleCollapse);
              header.addEventListener("auxclick", ev => {
                if (ev.button === 1) {
                  ev.preventDefault();
                  ev.stopPropagation();
                  try {
                    grp.saveAndClose?.();
                  } catch {}
                }
              });
              header.addEventListener("keydown", ev => {
                if (ev.key === "Enter" || ev.key === " ") {
                  ev.preventDefault();
                  toggleCollapse();
                }
              });
              card.append(header);

              if (!grp.collapsed) {
                const body = h("div", { class: "ay-tg-body" });
                renderTabSequence(body, grpTabs, grpHex);
                card.append(body);
              }
              this.workspacesTabs.append(card);
            } else {
              // Render standalone or ungrouped Split View sequence directly
              const sv = tab.splitview;
              if (sv && sv.tabs.length >= 2) {
                const ungroupedInSv = tabs.filter(t => !t.group && t.splitview === sv);
                if (ungroupedInSv[0] !== tab) {
                  continue;
                }
                renderTabSequence(this.workspacesTabs, ungroupedInSv, activeWs.accentColor);
              } else {
                this.workspacesTabs.append(buildTabRow(tab, activeWs.accentColor));
              }
            }
          }
        }
      }

      if (this.workspacesArchived) {
        if (this._showArchivedWorkspaces && archived.length > 0) {
          this.workspacesArchived.hidden = false;
          this.workspacesArchived.replaceChildren(
            h("div", { class: "ay-ws-archived-title" }, this.t("archivedLabel"))
          );
          for (const ws of archived) {
            const row = h("div", {
              class: "ay-row",
              role: "button",
              tabindex: "0",
              "data-dimmed": "true",
              title: ws.name,
            });
            const badge = h("span", { class: "ay-badge" });
            renderBadgeContent(badge, ws.icon, ws.name.charAt(0).toUpperCase());
            badge.style.setProperty("--ay-badge-color", ws.accentColor);
            const editBtn = h("button", {
              class: "ay-row-edit",
              type: "button",
              title: this.t("manageWsTip"),
            });
            editBtn.append(svgIcon("dots"));
            editBtn.addEventListener("click", ev => {
              ev.stopPropagation();
              this.openWorkspaceModal(ws);
            });
            row.append(badge, h("span", { class: "ay-row-label" }, ws.name), editBtn);
            row.addEventListener("click", () => this.openWorkspaceModal(ws));
            this.workspacesArchived.append(row);
          }
        } else {
          this.workspacesArchived.hidden = true;
          this.workspacesArchived.replaceChildren();
        }
      }
    },

    /* ---------- Native about:preferences Routing ---------- */
    openSettingsModal(initialTab = "appearance") {
      const pane = initialTab === "newtab" ? "paneHome" : "paneAppearance";
      if (typeof window.openPreferences === "function") {
        window.openPreferences(pane);
        return;
      }
      const tab = gBrowser.addTrustedTab(
        pane === "paneHome" ? "about:preferences#home" : "about:preferences#appearance"
      );
      gBrowser.selectedTab = tab;
    },

    async _saveWallpaperFile(file) {
      if (!file) {
        return;
      }
      const bitmap = await createImageBitmap(file);
      const maxSize = 2560;
      const scale = Math.min(
        1,
        maxSize / Math.max(bitmap.width, bitmap.height)
      );
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const hPx = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = new OffscreenCanvas(w, hPx);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#141416";
      ctx.fillRect(0, 0, w, hPx);
      ctx.drawImage(bitmap, 0, 0, w, hPx);
      const blob = await canvas.convertToBlob({
        type: "image/jpeg",
        quality: 0.9,
      });
      const folder = PathUtils.join(PathUtils.profileDir, "ayascell-newtab");
      await IOUtils.makeDirectory(folder, {
        ignoreExisting: true,
        createAncestors: true,
      });
      const oldName = Services.prefs.getStringPref(PREF_NT_BG_IMAGE, "");
      const fileName = `bg-${Date.now()}.jpg`;
      await IOUtils.write(PathUtils.join(folder, fileName), await blob.bytes());
      Services.prefs.setStringPref(PREF_NT_BG_IMAGE, fileName);
      Services.prefs.setStringPref(PREF_NT_BG, "image");
      if (oldName) {
        await IOUtils.remove(PathUtils.join(folder, oldName), {
          ignoreAbsent: true,
        });
      }
      Services.obs.notifyObservers(null, this._themeMod.TOPIC, "wallpaper");
    },

    async _removeWallpaperFile() {
      const oldName = Services.prefs.getStringPref(PREF_NT_BG_IMAGE, "");
      const folder = PathUtils.join(PathUtils.profileDir, "ayascell-newtab");
      Services.prefs.setStringPref(PREF_NT_BG_IMAGE, "");
      if (oldName) {
        await IOUtils.remove(PathUtils.join(folder, oldName), {
          ignoreAbsent: true,
        });
      }
      Services.obs.notifyObservers(null, this._themeMod.TOPIC, "wallpaper");
    },

    _tabHost(tab) {
      try {
        const uri = tab?.linkedBrowser?.currentURI;
        if (uri && (uri.scheme === "http" || uri.scheme === "https")) {
          return uri.host.replace(/^www\./, "");
        }
      } catch {}
      return "";
    },

    _suggestGroupName(tab) {
      const host = this._tabHost(tab);
      if (!host) {
        return "";
      }
      const core = host.split(".").slice(-2)[0] || host;
      return core.charAt(0).toUpperCase() + core.slice(1);
    },

    openTabGroupModal(group = null, preselectTab = null) {
      const activeWs = this._workspacesMod.getById(this._activeWorkspaceId);
      const wsTabs = activeWs ? this._tabsForWorkspace(activeWs.id) : [];
      const ungrouped = wsTabs.filter(t => !t.group);
      const focusTab =
        preselectTab && !preselectTab.group
          ? preselectTab
          : gBrowser.selectedTab && !gBrowser.selectedTab.group
            ? gBrowser.selectedTab
            : ungrouped[0] || null;
      let chosenColor =
        group?.color && TG_HEX_BY_ID.has(group.color)
          ? group.color
          : TAB_GROUP_COLORS[0].id;

      this._openModal(close => {
        this.modalContent.append(
          h(
            "h3",
            { class: "ay-modal-title" },
            group ? this.t("editTabGroupTitle") : this.t("newTabGroupTitle")
          ),
          h("p", { class: "ay-modal-desc" }, this.t("tabGroupDesc"))
        );

        const nameInput = h("input", {
          class: "ay-input",
          type: "text",
          maxlength: "40",
          value: group ? group.label || "" : this._suggestGroupName(focusTab),
          placeholder: this.t("groupNamePlaceholder"),
        });

        const f1 = h("div", { class: "ay-field" });
        f1.append(h("label", {}, this.t("labelGroupName")), nameInput);

        const colorWrap = h("div", { class: "ay-color-row" });
        for (const c of TAB_GROUP_COLORS) {
          const sw = h("button", {
            class: "ay-color-swatch",
            type: "button",
            title: c.id,
            "data-selected": String(c.id === chosenColor),
          });
          sw.style.backgroundColor = c.hex;
          sw.addEventListener("click", () => {
            chosenColor = c.id;
            for (const el of colorWrap.children) {
              el.setAttribute("data-selected", "false");
            }
            sw.setAttribute("data-selected", "true");
          });
          colorWrap.append(sw);
        }
        const f2 = h("div", { class: "ay-field" });
        f2.append(h("label", {}, this.t("labelGroupColor")), colorWrap);

        const err = h("p", { class: "ay-modal-error" });
        this.modalContent.append(f1, f2);

        let checkEntries = [];
        if (!group) {
          const f3 = h("div", { class: "ay-field" });
          f3.append(h("label", {}, this.t("labelGroupTabs")));

          const focusHost = this._tabHost(focusTab);
          if (focusHost) {
            const matching = ungrouped.filter(t => this._tabHost(t) === focusHost);
            if (matching.length >= 2) {
              const sameBtn = h(
                "button",
                { class: "ay-tg-samehost-btn", type: "button" },
                this.t("selectSameSiteBtn", { host: focusHost })
              );
              sameBtn.addEventListener("click", () => {
                for (const entry of checkEntries) {
                  if (this._tabHost(entry.tab) === focusHost) {
                    entry.input.checked = true;
                  }
                }
                if (!nameInput.value.trim()) {
                  nameInput.value = this._suggestGroupName(focusTab);
                }
              });
              f3.append(sameBtn);
            }
          }

          const list = h("div", { class: "ay-tg-checklist" });
          for (const t of ungrouped) {
            const row = h("label", { class: "ay-tg-check-item" });
            const input = h("input", { type: "checkbox" });
            input.checked = t === focusTab;
            const title = h(
              "span",
              { class: "ay-ws-tab-title" },
              t.label || this.t("newTabInWs")
            );
            row.append(input, title);
            list.append(row);
            checkEntries.push({ tab: t, input });
          }
          f3.append(list);
          this.modalContent.append(f3);
        }

        const actions = h("div", { class: "ay-modal-actions" });
        if (group) {
          actions.append(
            this._makeBtn("", "restore", this.t("btnUngroup"), () => {
              try {
                group.ungroupTabs();
              } catch {}
              this.renderWorkspaces();
              close();
            }),
            this._makeBtn("ay-btn-danger", "trash", this.t("btnCloseGroup"), () => {
              const toClose = [...(group.tabs || [])];
              for (const t of toClose) {
                gBrowser.removeTab(t);
              }
              this.renderWorkspaces();
              close();
            })
          );
        }
        actions.append(
          this._makeBtn("", "close", this.t("btnCancel"), close),
          this._makeBtn(
            "ay-btn-primary",
            "check",
            group ? this.t("btnSave") : this.t("btnCreate"),
            () => {
              const cleanLabel = nameInput.value.trim().slice(0, 40);
              if (group) {
                group.label = cleanLabel;
                group.color = chosenColor;
                this.renderWorkspaces();
                close();
                return;
              }
              const picked = checkEntries
                .filter(e => e.input.checked && !e.tab.closing)
                .map(e => e.tab);
              if (picked.length === 0) {
                err.textContent = this.t("groupTabsRequiredErr");
                return;
              }
              try {
                const created = gBrowser.addTabGroup(picked, {
                  label: cleanLabel,
                  color: chosenColor,
                  isUserTriggered: true,
                });
                if (activeWs) {
                  for (const t of picked) {
                    this._tagTab(t, activeWs);
                  }
                }
                created.collapsed = false;
                this.renderWorkspaces();
                close();
              } catch (ex) {
                err.textContent = ex.message;
              }
            }
          )
        );
        this.modalContent.append(err, actions);
      });
    },

    /* ---------- Modals ---------- */
    _openModal(builder) {
      this.modalContent.replaceChildren();
      builder(() => this.modal.close());
      if (!this.modal.open) {
        this.modal.showModal();
      }
    },

    _colorPicker(selectedColor, onChange) {
      const wrap = h("div", { class: "ay-color-row" });
      for (const color of this._wsColors) {
        const swatch = h("button", {
          class: "ay-color-swatch",
          type: "button",
          title: color,
          "data-selected": String(
            color.toLowerCase() === String(selectedColor).toLowerCase()
          ),
        });
        swatch.style.backgroundColor = color;
        swatch.addEventListener("click", () => {
          for (const el of wrap.children) {
            el.setAttribute("data-selected", "false");
          }
          swatch.setAttribute("data-selected", "true");
          onChange(color);
        });
        wrap.append(swatch);
      }
      return wrap;
    },

    _iconPicker(initialIcon, accentColor, fallbackLetter, onChange) {
      let currentIcon = String(initialIcon || "").trim();
      let mode = currentIcon.startsWith("svg:") ? "icon" : "letter";
      let expanded =
        mode === "icon" &&
        !PRESET_ICONS.find(p => `svg:${p.id}` === currentIcon)?.featured;
      let currentColor = accentColor || "#FF6B1A";
      let fallbackChar = String(fallbackLetter || "W").charAt(0).toUpperCase() || "W";
      const loc = this._i18n.getLocale();

      const root = h("div", { class: "ay-icon-picker" });
      const topBar = h("div", { class: "ay-icon-picker-top" });
      const preview = h("span", { class: "ay-badge ay-badge-preview" });
      preview.style.setProperty("--ay-badge-color", currentColor);
      const seg = h("div", { class: "ay-icon-seg" });
      const iconTab = h("button", { class: "ay-icon-seg-btn", type: "button" }, this.t("tabIconPicker"));
      const letterTab = h("button", { class: "ay-icon-seg-btn", type: "button" }, this.t("tabLetterPicker"));
      seg.append(iconTab, letterTab);
      topBar.append(preview, seg);

      const gridWrap = h("div", { class: "ay-icon-grid-wrap" });
      const grid = h("div", { class: "ay-icon-grid" });
      const moreBtn = h("button", { class: "ay-btn ay-icon-more-btn", type: "button" });
      gridWrap.append(grid, moreBtn);

      const letterWrap = h("div", { class: "ay-icon-letter-wrap" });
      const letterInput = h("input", {
        class: "ay-input",
        type: "text",
        maxlength: "2",
        value: mode === "letter" ? currentIcon : "",
        placeholder: fallbackChar,
      });
      letterWrap.append(letterInput);

      const syncPreview = () => {
        preview.style.setProperty("--ay-badge-color", currentColor);
        renderBadgeContent(preview, currentIcon, fallbackChar);
      };

      const renderGrid = () => {
        grid.replaceChildren();
        const items = expanded
          ? PRESET_ICONS
          : PRESET_ICONS.filter(p => p.featured);
        for (const preset of items) {
          const val = `svg:${preset.id}`;
          const btn = h("button", {
            class: "ay-icon-choice",
            type: "button",
            title: loc === "en" ? preset.en : preset.tr,
            "aria-label": loc === "en" ? preset.en : preset.tr,
            "data-selected": String(currentIcon === val),
          });
          btn.append(svgIconFromPaths(preset.paths, "ay-svg"));
          btn.addEventListener("click", () => {
            currentIcon = val;
            onChange(currentIcon);
            syncPreview();
            renderGrid();
          });
          grid.append(btn);
        }
        moreBtn.textContent = expanded
          ? this.t("fewerIconsBtn")
          : this.t("moreIconsBtn");
      };

      const syncMode = () => {
        iconTab.setAttribute("data-active", String(mode === "icon"));
        letterTab.setAttribute("data-active", String(mode === "letter"));
        gridWrap.hidden = mode !== "icon";
        letterWrap.hidden = mode !== "letter";
        if (mode === "icon") {
          renderGrid();
        }
        syncPreview();
      };

      iconTab.addEventListener("click", () => {
        mode = "icon";
        if (!currentIcon.startsWith("svg:")) {
          currentIcon = "svg:globe";
          onChange(currentIcon);
        }
        syncMode();
      });

      letterTab.addEventListener("click", () => {
        mode = "letter";
        currentIcon = letterInput.value.trim() || fallbackChar;
        letterInput.value = currentIcon;
        onChange(currentIcon);
        syncMode();
        letterInput.focus();
      });

      moreBtn.addEventListener("click", () => {
        expanded = !expanded;
        renderGrid();
      });

      letterInput.addEventListener("input", () => {
        currentIcon = letterInput.value.trim().slice(0, 2);
        onChange(currentIcon || fallbackChar);
        syncPreview();
      });

      root.append(topBar, gridWrap, letterWrap);
      syncMode();

      return {
        el: root,
        updateColor(c) {
          currentColor = c || "#FF6B1A";
          syncPreview();
        },
        setFallback(ch) {
          fallbackChar = String(ch || "W").charAt(0).toUpperCase() || "W";
          letterInput.placeholder = fallbackChar;
          if (!currentIcon) {
            syncPreview();
          }
        },
      };
    },

    _makeBtn(cls, iconName, label, onClick) {
      const btn = h("button", {
        class: cls ? `ay-btn ${cls}` : "ay-btn",
        type: "button",
      });
      if (iconName) {
        btn.append(svgIcon(iconName));
      }
      btn.append(h("span", {}, label));
      if (onClick) {
        btn.addEventListener("click", onClick);
      }
      return btn;
    },

    openProfileModal(profile) {
      let chosenColor = profile?.accentColor || "#FF6B1A";
      let chosenIcon = profile?.icon || "P";
      const isCurrent = profile ? this._profilesMod.isCurrent(profile) : false;

      this._openModal(close => {
        this.modalContent.append(
          h(
            "h3",
            { class: "ay-modal-title" },
            profile ? this.t("editProfileTitle") : this.t("newProfileTitle")
          ),
          h(
            "p",
            { class: "ay-modal-desc" },
            profile
              ? this.t("profileDirDesc", { dir: profile.profileDir })
              : this.t("profileCreateDesc")
          )
        );

        const nameInput = h("input", {
          class: "ay-input",
          type: "text",
          maxlength: "48",
          value: profile?.name || "",
          placeholder: this.t("namePlaceholderProfile"),
        });
        const iconPicker = this._iconPicker(
          chosenIcon,
          chosenColor,
          profile?.name?.charAt(0) || "P",
          val => {
            chosenIcon = val;
          }
        );
        nameInput.addEventListener("input", () => {
          iconPicker.setFallback(nameInput.value.trim().charAt(0) || "P");
        });
        const err = h("p", { class: "ay-modal-error" });

        const f1 = h("div", { class: "ay-field" });
        f1.append(h("label", {}, this.t("labelProfileName")), nameInput);
        const f2 = h("div", { class: "ay-field" });
        f2.append(h("label", {}, this.t("labelBadgeMode")), iconPicker.el);
        const f3 = h("div", { class: "ay-field" });
        f3.append(
          h("label", {}, this.t("labelAccentColor")),
          this._colorPicker(chosenColor, c => {
            chosenColor = c;
            iconPicker.updateColor(c);
          })
        );

        const actions = h("div", { class: "ay-modal-actions" });
        if (profile) {
          if (profile.archived) {
            actions.append(
              this._makeBtn("", "restore", this.t("btnRestore"), async () => {
                await this._profilesMod.setArchived(profile.id, false);
                await this.loadProfiles();
                close();
              })
            );
          }
          if (!isCurrent) {
            actions.append(
              this._makeBtn("", "openTab", this.t("btnOpenProfile"), () => {
                this._profilesMod.launch(profile);
                close();
              }),
              this._makeBtn(
                "ay-btn-danger",
                "trash",
                this.t("btnDeleteProfileEllipsis"),
                () => this.openDeleteProfileModal(profile)
              )
            );
          }
        }

        actions.append(
          this._makeBtn("", "close", this.t("btnCancel"), close),
          this._makeBtn(
            "ay-btn-primary",
            "check",
            profile ? this.t("btnSave") : this.t("btnCreate"),
            async () => {
              try {
                if (profile) {
                  await this._profilesMod.update(profile.id, {
                    name: nameInput.value,
                    icon: chosenIcon,
                    accentColor: chosenColor,
                  });
                } else {
                  await this._profilesMod.create({
                    name: nameInput.value,
                    icon: chosenIcon,
                    accentColor: chosenColor,
                  });
                }
                await this.loadProfiles();
                close();
              } catch (ex) {
                err.textContent = ex.message;
              }
            }
          )
        );
        this.modalContent.append(f1, f2, f3, err, actions);
      });
    },

    openDeleteProfileModal(profile) {
      this._openModal(close => {
        const err = h("p", { class: "ay-modal-error" });
        this.modalContent.append(
          h("h3", { class: "ay-modal-title" }, this.t("deleteProfileTitle", { name: profile.name })),
          h("p", { class: "ay-modal-desc" }, this.t("deleteProfileDesc")),
          err
        );
        const actions = h("div", { class: "ay-modal-actions" });
        actions.append(
          this._makeBtn("", "close", this.t("btnCancel"), close),
          this._makeBtn("", "archive", this.t("btnArchiveHide"), async () => {
            try {
              await this._profilesMod.deleteProfile(profile.id, { deleteData: false });
              await this.loadProfiles();
              close();
            } catch (ex) {
              err.textContent = ex.message;
            }
          }),
          this._makeBtn("ay-btn-danger", "trash", this.t("btnDeleteData"), async () => {
            try {
              await this._profilesMod.deleteProfile(profile.id, { deleteData: true });
              await this.loadProfiles();
              close();
            } catch (ex) {
              err.textContent = ex.message;
            }
          })
        );
        this.modalContent.append(actions);
      });
    },

    openQuickAppModal(app) {
      let chosenColor = app?.color || "#FF6B1A";
      this._openModal(close => {
        this.modalContent.append(
          h(
            "h3",
            { class: "ay-modal-title" },
            app ? this.t("editQuickAppTitle") : this.t("addQuickAppTitle")
          )
        );
        const nameInput = h("input", {
          class: "ay-input",
          type: "text",
          maxlength: "48",
          value: app?.name || "",
          placeholder: this.t("namePlaceholderApp"),
        });
        const urlInput = h("input", {
          class: "ay-input",
          type: "url",
          value: app?.url || "",
          placeholder: "https://discord.com/app",
        });
        const faviconInput = h("input", {
          class: "ay-input",
          type: "url",
          value: app?.favicon || "",
          placeholder: "https://example.com/favicon.ico",
        });
        const iconInput = h("input", {
          class: "ay-input",
          type: "text",
          maxlength: "2",
          value: app?.icon || "",
          placeholder: "D",
        });
        const zoomInput = h("input", {
          class: "ay-input",
          type: "number",
          min: "50",
          max: "150",
          step: "1",
          value: String(Math.round((app?.zoom ?? 1.0) * 100)),
        });
        const mobileInput = h("input", { type: "checkbox" });
        mobileInput.checked = Boolean(app?.mobileUA);
        const mobileRow = h("label", { class: "ay-check-row" });
        mobileRow.append(mobileInput, h("span", {}, this.t("labelMobileUa")));
        const err = h("p", { class: "ay-modal-error" });

        const f1 = h("div", { class: "ay-field" });
        f1.append(h("label", {}, this.t("labelName")), nameInput);
        const f2 = h("div", { class: "ay-field" });
        f2.append(h("label", {}, this.t("labelUrl")), urlInput);
        const f3 = h("div", { class: "ay-field" });
        f3.append(h("label", {}, this.t("labelFavicon")), faviconInput);
        const f4 = h("div", { class: "ay-field" });
        f4.append(h("label", {}, this.t("labelIcon")), iconInput);
        const f5 = h("div", { class: "ay-field" });
        f5.append(h("label", {}, this.t("labelZoom")), zoomInput);
        const f6 = h("div", { class: "ay-field" });
        f6.append(
          h("label", {}, this.t("labelBadgeColor")),
          this._colorPicker(chosenColor, c => {
            chosenColor = c;
          })
        );

        const actions = h("div", { class: "ay-modal-actions" });
        if (app) {
          actions.append(
            this._makeBtn("", "arrowLeft", this.t("btnUp"), () => {
              this._quickAppsMod.move(app.id, -1);
              this.renderQuickApps();
            }),
            this._makeBtn("", "arrowRight", this.t("btnDown"), () => {
              this._quickAppsMod.move(app.id, 1);
              this.renderQuickApps();
            }),
            this._makeBtn(
              "",
              "pin",
              app.pinned ? this.t("btnUnpin") : this.t("btnPin"),
              () => {
                this._quickAppsMod.togglePin(app.id);
                this.renderQuickApps();
                close();
              }
            ),
            this._makeBtn(
              "",
              app.hidden ? "eye" : "eyeOff",
              app.hidden ? this.t("btnShow") : this.t("btnHide"),
              () => {
                this._quickAppsMod.toggleHide(app.id);
                this.renderQuickApps();
                close();
              }
            ),
            this._makeBtn("ay-btn-danger", "trash", this.t("btnRemove"), () => {
              this._quickAppsMod.remove(app.id);
              for (const [k, br] of this._appBrowsers.entries()) {
                if (k.endsWith(`:${app.id}`)) {
                  br.remove();
                  this._appBrowsers.delete(k);
                }
              }
              if (this._activeAppId === app.id) {
                this.closeQuickAppPanel();
              }
              this.renderQuickApps();
              close();
            })
          );
        }

        actions.append(
          this._makeBtn("", "close", this.t("btnCancel"), close),
          this._makeBtn("ay-btn-primary", "check", this.t("btnSave"), () => {
            try {
              const zoomVal = Number(zoomInput.value) / 100;
              if (app) {
                const updated = this._quickAppsMod.update(app.id, {
                  name: nameInput.value,
                  url: urlInput.value,
                  favicon: faviconInput.value,
                  icon: iconInput.value,
                  color: chosenColor,
                  zoom: zoomVal,
                  mobileUA: mobileInput.checked,
                });
                for (const [k, br] of this._appBrowsers.entries()) {
                  if (k.endsWith(`:${app.id}`)) {
                    if (br.currentURI?.spec !== updated.url) {
                      br.remove();
                      this._appBrowsers.delete(k);
                    } else {
                      br.fullZoom = updated.zoom;
                      this._applyMobileUA(br, updated.mobileUA);
                    }
                  }
                }
              } else {
                this._quickAppsMod.add({
                  name: nameInput.value,
                  url: urlInput.value,
                  favicon: faviconInput.value,
                  icon: iconInput.value,
                  color: chosenColor,
                  zoom: zoomVal,
                  mobileUA: mobileInput.checked,
                });
              }
              this.renderQuickApps();
              this._syncActiveAppControls();
              close();
            } catch (ex) {
              err.textContent = ex.message;
            }
          })
        );
        this.modalContent.append(f1, f2, f3, f4, f5, mobileRow, f6, err, actions);
      });
    },

    openWorkspaceModal(ws) {
      let chosenColor = ws?.accentColor || "#FF6B1A";
      let chosenIcon = ws?.icon || "svg:briefcase";
      const all = this._workspacesMod.list();
      const otherActive = all.filter(
        item => item.id !== ws?.id && !item.archived
      );
      const canDelete = Boolean(ws && (ws.archived || otherActive.length > 0));

      this._openModal(close => {
        const kind = ws
          ? ws.userContextId > 0
            ? this.t("wsContainerIsolated", { id: ws.userContextId })
            : this.t("wsContainerDefault")
          : "";
        this.modalContent.append(
          h(
            "h3",
            { class: "ay-modal-title" },
            ws ? this.t("manageWsTitle") : this.t("newWsTitle")
          ),
          h(
            "p",
            { class: "ay-modal-desc" },
            ws ? this.t("wsManageDesc", { kind }) : this.t("wsCreateDesc")
          )
        );

        const nameInput = h("input", {
          class: "ay-input",
          type: "text",
          maxlength: "48",
          value: ws?.name || "",
          placeholder: this.t("namePlaceholderWs"),
        });
        const iconPicker = this._iconPicker(
          chosenIcon,
          chosenColor,
          ws?.name?.charAt(0) || "W",
          val => {
            chosenIcon = val;
          }
        );
        nameInput.addEventListener("input", () => {
          iconPicker.setFallback(nameInput.value.trim().charAt(0) || "W");
        });
        const err = h("p", { class: "ay-modal-error" });

        const f1 = h("div", { class: "ay-field" });
        f1.append(h("label", {}, this.t("labelWsName")), nameInput);
        const f2 = h("div", { class: "ay-field" });
        f2.append(h("label", {}, this.t("labelBadgeMode")), iconPicker.el);
        const f3 = h("div", { class: "ay-field" });
        f3.append(
          h("label", {}, this.t("labelAccentColor")),
          this._colorPicker(chosenColor, c => {
            chosenColor = c;
            iconPicker.updateColor(c);
          })
        );

        const actions = h("div", { class: "ay-modal-actions" });
        if (ws) {
          actions.append(
            this._makeBtn("", "arrowLeft", this.t("btnUp"), () => {
              this._workspacesMod.move(ws.id, -1);
              this.renderWorkspaces();
            }),
            this._makeBtn("", "arrowRight", this.t("btnDown"), () => {
              this._workspacesMod.move(ws.id, 1);
              this.renderWorkspaces();
            })
          );
          if (ws.archived) {
            actions.append(
              this._makeBtn("", "restore", this.t("btnRestore"), () => {
                this._workspacesMod.setArchived(ws.id, false);
                this.renderWorkspaces();
                close();
              })
            );
          }
          const delBtn = this._makeBtn(
            "ay-btn-danger",
            "trash",
            this.t("btnDeleteEllipsis"),
            !canDelete ? null : () => this.openDeleteWorkspaceModal(ws)
          );
          if (!canDelete) {
            delBtn.disabled = true;
            delBtn.setAttribute("title", this.t("cannotDeleteLastWsTip"));
          }
          actions.append(delBtn);
        }

        actions.append(
          this._makeBtn("", "close", this.t("btnCancel"), close),
          this._makeBtn(
            "ay-btn-primary",
            "check",
            ws ? this.t("btnSave") : this.t("btnCreate"),
            () => {
              try {
                if (ws) {
                  const updated = this._workspacesMod.update(ws.id, {
                    name: nameInput.value,
                    icon: chosenIcon,
                    accentColor: chosenColor,
                  });
                  for (const tab of this._tabsForWorkspace(updated.id)) {
                    this._tagTab(tab, updated);
                  }
                } else {
                  const created = this._workspacesMod.create({
                    name: nameInput.value,
                    icon: chosenIcon,
                    accentColor: chosenColor,
                  });
                  this.switchWorkspace(created.id);
                }
                this._syncActiveWsPill();
                this._applyWindowTheme();
                this.renderWorkspaces();
                close();
              } catch (ex) {
                err.textContent = ex.message;
              }
            }
          )
        );
        this.modalContent.append(f1, f2, f3, err, actions);
      });
    },

    openDeleteWorkspaceModal(ws) {
      this._openModal(close => {
        const err = h("p", { class: "ay-modal-error" });
        this.modalContent.append(
          h("h3", { class: "ay-modal-title" }, this.t("deleteWsTitle", { name: ws.name })),
          h("p", { class: "ay-modal-desc" }, this.t("deleteWsDesc")),
          err
        );

        const actions = h("div", { class: "ay-modal-actions" });
        const cancelBtn = this._makeBtn("", "close", this.t("btnCancel"), close);
        actions.append(cancelBtn);

        let archiveBtn = null;
        if (!ws.archived) {
          archiveBtn = this._makeBtn(
            "",
            "archive",
            this.t("btnArchiveHide"),
            async () => {
              try {
                const res = await this._workspacesMod.deleteWorkspace(ws.id, {
                  deleteData: false,
                });
                if (this._activeWorkspaceId === ws.id) {
                  this.switchWorkspace(res.fallbackId);
                }
                this.renderWorkspaces();
                close();
              } catch (ex) {
                err.textContent = ex.message;
              }
            }
          );
          actions.append(archiveBtn);
        }

        const wipeBtn = this._makeBtn(
          "ay-btn-danger",
          "trash",
          this.t("btnDeleteData"),
          async () => {
            const setBusy = busy => {
              cancelBtn.disabled = busy;
              wipeBtn.disabled = busy;
              if (archiveBtn) {
                archiveBtn.disabled = busy;
              }
            };
            setBusy(true);
            try {
              const all = this._workspacesMod.list();
              const fallback = all.find(
                item => item.id !== ws.id && !item.archived
              );
              const tabs = this._tabsForWorkspace(ws.id);
              const wasActive = this._activeWorkspaceId === ws.id;
              if (wasActive && fallback) {
                this.switchWorkspace(fallback.id);
              }
              for (const tab of tabs) {
                gBrowser.removeTab(tab);
              }
              for (const [k, br] of this._appBrowsers.entries()) {
                if (k.startsWith(`${ws.id}:`)) {
                  br.remove();
                  this._appBrowsers.delete(k);
                }
              }
              await this._workspacesMod.deleteWorkspace(ws.id, {
                deleteData: true,
              });
              this._lastActiveTabByWs.delete(ws.id);
              this.renderWorkspaces();
              close();
            } catch (ex) {
              setBusy(false);
              err.textContent = ex.message;
            }
          }
        );

        actions.append(wipeBtn);
        this.modalContent.append(actions);
      });
    },
  };

  window.AyascellWindow = AyascellWindow;

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", () => AyascellWindow.init(), {
      once: true,
    });
  } else {
    AyascellWindow.init();
  }
})();
