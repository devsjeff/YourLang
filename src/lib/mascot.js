// Reuse the same Pip throughout the journey. Swapping moods keeps the image
// mounted so even a quick sequence of steps doesn't flash an empty sprite.
export function setPip(el, mood = "idle") {
  if (!el) return;
  if (!el.querySelector("img")) {
    const img = document.createElement("img");
    img.src = "assets/pip.webp";
    img.alt = "";
    img.draggable = false;
    el.replaceChildren(img);
  }
  el.dataset.mood = mood;
}
