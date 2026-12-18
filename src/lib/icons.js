// A small hand-drawn icon set (24×24, round strokes).

const FILL = 'fill="currentColor" stroke="currentColor"';
const PATHS = {
  play: `<path d="M7 5.5v13l11-6.5z" ${FILL}/>`,
  stop: `<rect x="6" y="6" width="12" height="12" rx="2" ${FILL}/>`,
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.4"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  first: '<path d="M17 5l-7 7 7 7M6 5v14"/>',
  steps: `<path d="M5 6v12l8-6z" ${FILL}/><path d="M18 5v14"/>`,
  check: '<path d="M4.5 12.5l5 5L19.5 6.5" stroke-width="3"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18" stroke-width="2.8"/>',
  chevron: '<path d="M6 9.5l6 6 6-6"/>',
  back: '<path d="M20 12H5M11 5.5L4.5 12l6.5 6.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5V4H4v11h1"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3.5v4h-4"/>',
  pencil: '<path d="M4 20l1.2-4.6L16 4.6a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8zM13.8 7l3.2 3.2"/>',
  book: '<path d="M12 6.5C9.5 4.5 6.5 4.5 3.5 5.5v13c3-1 6-1 8.5 1 2.500-2 5.500-2 8.500-1v-13c-3-1-6-1-8.500 1zM12 6.500v13"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  speaker: '<path d="M4 9.500v5h3.500l5 4.500V5l-5 4.500zM16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500l5 4.500V5l-5 4.500zM16 9.500l5 5M21 9.500l-5 5"/>',
  bulb: '<path d="M9 17.500h6M10 21h4M12 3a6 6 0 0 0-3.800 10.700c.8.7 1 1.500 1 2.300h5.600c0-.8.2-1.6 1-2.3A6 6 0 0 0 12 3z"/>',
  eye: '<path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.8"/>',
  star: `<path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.8z" ${FILL}/>`,
  spark: '<path d="M12 3l1.8 5.700L19.500 10.500l-5.700 1.800L12 18l-1.800-5.700L4.500 10.500l5.700-1.8zM18.500 16v4M16.500 18h4"/>',
  speech: '<path d="M4 5h16v11H11l-5 4v-4H4zM8 9.500h8M8 12.500h5"/>',
  box: '<path d="M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10"/>',
  sum: '<path d="M4 7h7M7.500 3.500v7M14 7h6M5 15l5 5M10 15l-5 5M14 15.500h6M14 19.500h6"/>',
  question: '<path d="M8.500 8.500a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.200-1.500 2.300v1M12 19v.5" stroke-width="2.8"/>',
  fork: '<path d="M12 21v-7L5.500 7.500V4M12 14l6.500-6.500V4M3 6.500L5.500 4 8 6.500M16 6.500L18.500 4 21 6.500"/>',
  loop: '<path d="M17 3l3 3-3 3M20 6H9a5 5 0 0 0-5 5M7 21l-3-3 3-3M4 18h11a5 5 0 0 0 5-5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5" stroke-width="2.6"/>',
  wand: '<path d="M4 20L15 9M15 3v3M21 9h-3M19 5l-2 2M10.500 5.500l1.500 1.5M18.500 13.500L17 12"/>',
  flag: '<path d="M5 21V4M5 5h12l-2.500 4L17 13H5"/>',
};

export function iconHtml(name, extra = "") {
  return `<svg class="icon ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ""}</svg>`;
}

export function icon(name, extra = "") {
  const t = document.createElement("template");
  t.innerHTML = iconHtml(name, extra);
  return t.content.firstChild;
}

/** Put the icon named in data-icon at the start of each such element. */
export function hydrateIcons(root = document) {
  for (const el of root.querySelectorAll("[data-icon]")) {
    el.querySelector(":scope > .icon")?.remove();
    el.prepend(icon(el.dataset.icon));
  }
}
