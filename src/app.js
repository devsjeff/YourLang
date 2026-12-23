// A tiny hub so screens can open each other without importing each other in circles.
// main.js fills these in when the app starts.
export const app = {
  welcome: () => {},          // the first screen: Pip and one big Play button
  kidMap: (world) => {},      // the map of the game's worlds
  level: (id) => {},          // play a level of it (0 = the playground)
  gym: () => {},              // a new practice puzzle
  studio: () => {},           // write your own code
  band: () => {},             // make songs out of animal calls, with code
  stickers: () => {},         // the sticker book
  wordBook: () => {},         // every Python word met so far
  grownups: () => {},         // progress and settings, behind a sum
  home: (tab) => {},          // the older game for bigger kids: show its main tabs
  beach: (index) => {},       // open a Robot Beach level
  workshop: (step) => {},     // open the Word Workshop
  lesson: (id) => {},         // open a Python Peak level
  free: (example) => {},      // open a free-coding idea
  intro: () => {},            // the opening story
  plus: () => {},             // the Plus offer
  refresh: () => {},          // redraw the current tab
};
