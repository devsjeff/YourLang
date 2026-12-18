import {
  createElement,
  BookOpen,
  CodeXml,
  ChartNoAxesColumn,
  Volume2,
  VolumeX,
  Zap,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Play,
  RotateCcw,
  Maximize2,
  Minimize2,
  Terminal,
  Trash2,
  Puzzle,
  Target,
  X,
  Check,
  CircleCheck,
  GripVertical,
  ArrowRight,
  Trophy,
  ListOrdered,
  PencilLine,
  Languages,
  MousePointerClick,
  Square,
  Medal,
  Keyboard,
  ListChecks,
  FolderOpen,
  Download,
  LayoutGrid,
} from "lucide";

const icons = {
  BookOpen,
  CodeXml,
  ChartNoAxesColumn,
  Volume2,
  VolumeX,
  Zap,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Play,
  RotateCcw,
  Maximize2,
  Minimize2,
  Terminal,
  Trash2,
  Puzzle,
  Target,
  X,
  Check,
  CircleCheck,
  GripVertical,
  ArrowRight,
  Trophy,
  ListOrdered,
  PencilLine,
  Languages,
  MousePointerClick,
  Square,
  Medal,
  Keyboard,
  ListChecks,
  FolderOpen,
  Download,
  LayoutGrid,
};

export const icon = (name, size = 20) =>
  createElement(icons[name], {
    "aria-hidden": "true",
    width: size,
    height: size,
    "stroke-width": 2.15,
    class: "i-" + name,
  }).outerHTML;
export const $ = (sel) => document.querySelector(sel);
export const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const avatar = '<img src="pip.webp" alt="Pip" class="avatar">';
export const tool = (action, label, glyph) =>
  `<button class="tool" data-action="${action}" title="${label}" aria-label="${label}">${icon(glyph, 19)}</button>`;

export function formatted(text) {
  return esc(text).replace(
    /\[\[(\w+)\]\]|\b(print\(\)|input\(\)|range\(\))|“([^”]+)”/g,
    (_, name, call, quote) => `<code>${name || call || quote}</code>`,
  );
}

export function celebrate() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const button = $(".next");
  const box = button.getBoundingClientRect();
  for (let i = 0; i < 32; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.background = ["#7248fa", "#29c7aa", "#ffa635", "#ef89ba", "#78baff"][i % 5];
    piece.style.left = box.left + box.width / 2 + "px";
    piece.style.top = box.top + "px";
    document.body.append(piece);
    const dx = Math.random() * 320 - 160;
    const height = 40 + Math.random() * 130;
    piece.animate(
      [
        { transform: "translate(0,0) rotate(0deg)" },
        { transform: `translate(${dx * 0.7}px,-${height}px) rotate(270deg)`, offset: 0.45 },
        { transform: `translate(${dx}px,70px) rotate(550deg)`, opacity: 0 },
      ],
      { duration: 800 + Math.random() * 350, easing: "ease-out" },
    ).onfinish = () => piece.remove();
  }
}
