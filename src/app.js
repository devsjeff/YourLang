// A tiny hub so screens can open each other without importing each other in circles.
// main.js fills these in when the app starts.
export const app = {
  home: (tab) => {},          // show the main tabs
  beach: (index) => {},       // open a Robot Beach level
  workshop: (step) => {},     // open the Word Workshop
  lesson: (id) => {},         // open a Python Peak level
  free: (example) => {},      // open a free-coding idea
  intro: () => {},            // the opening story
  plus: () => {},             // the Plus offer
  refresh: () => {},          // redraw the current tab
};
