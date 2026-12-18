// Pip the parrot: repeats whatever you tell it, in your own words.

const INK = "#231f1a";

const EYES = {
  idle: `<g class="pip-eye"><circle cx="51" cy="46" r="7" fill="${INK}"/><circle cx="53.500" cy="43.500" r="2.300" fill="#fff"/></g>`,
  happy: `<path d="M43 48q8-11 16 0" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/>`,
  oops: `<circle cx="51" cy="47" r="6" fill="${INK}"/><circle cx="52.500" cy="45" r="1.800" fill="#fff"/><path d="M42 35l17 4" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
};

export function pipSvg(mood = "idle") {
  const cheer = mood === "happy";
  return `<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
  <g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">
    <path d="M45 24c-9-14 6-22 14-12 1-13 20-11 17 4 11-6 20 7 8 15z" fill="#e5533d"/>
    <path d="M24 108c-8-27-9-58 10-76 17-14 46-11 55 9 8 20-3 40-1 67z" fill="#2f9e68"/>
    <path d="M${cheer ? "30 78c-18-4-27-20-24-34 6 9 13 10 19 9-3 7 4 13 14 14" : "29 68c20-3 33 14 24 40-12-3-23-14-24-40"}z" fill="#2f5fd0"/>
  </g>
  <ellipse cx="56" cy="50" rx="21" ry="20" fill="#fff4d6"/>
  ${EYES[mood] || EYES.idle}
  <circle cx="45" cy="60" r="4.500" fill="#f59a86" opacity=".7"/>
  <g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">
    <path d="M68 45c19-9 39 5 32 27-2 6-8 8-10 2 2-10-6-12-17-8-11-4-13-16-5-21z" fill="#f4b41a"/>
    <path d="M73 68c3 8 10 10 16 6" fill="#d9930a"/>
    <path d="M18 108h84" fill="none"/>
    <path d="M44 108v6M52 108v7M68 108v7M76 108v6" fill="none"/>
  </g>
</svg>`;
}

export function setPip(el, mood = "idle") {
  if (el) el.innerHTML = pipSvg(mood);
}
