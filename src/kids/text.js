// The words of the kids' game that are not part of a level. English and Hindi, side by side.
// (Python itself stays Python: that is what the child is learning.)
import { getLang } from "../lib/strings.js";

export const kidLang = () => (getLang() === "hi" ? "hi" : "en");
/** Pick from an [English, Hindi] pair. */
export const L = (pair) => pair[kidLang() === "hi" ? 1 : 0];

export const WORDS = {
  hello: ["Hi! I am Pip!", "नमस्ते! मैं पिप हूँ!"],
  welcome: ["Tell me what to do, and I will do it. Press play!", "तुम बताओ, मैं करूँगा। खेलो दबाओ!"],
  play: ["Play", "खेलो"],
  playLevel: ["Play level {n}", "लेवल {n} खेलो"],
  home: ["Home", "घर"],
  map: ["Map", "नक्शा"],
  stickers: ["My stickers", "मेरे स्टिकर"],
  grownups: ["For grown-ups", "बड़ों के लिए"],
  level: ["Level {n}", "लेवल {n}"],
  go: ["GO!", "चलाओ!"],
  again: ["Start again", "फिर से"],
  help: ["Show me", "दिखाओ"],
  listen: ["Read to me", "पढ़कर सुनाओ"],
  next: ["Next", "आगे"],
  nextWorld: ["Next world", "अगली दुनिया"],
  replay: ["Play again", "फिर खेलो"],
  tryIt: ["OK, let's try!", "ठीक है, करते हैं!"],
  newSticker: ["New sticker!", "नया स्टिकर!"],
  python: ["Pip's Python", "पिप का पाइथन"],
  empty: ["Your code shows here", "तुम्हारा कोड यहाँ दिखेगा"],
  bump: ["Oops! Bump! Try another way.", "अरे! टक्कर! दूसरा रास्ता आज़माओ।"],
  water: ["Splash! Water! Try another way.", "छपाक! पानी! दूसरा रास्ता आज़माओ।"],
  short: ["Not there yet. Try again!", "अभी नहीं पहुँचे। फिर कोशिश करो!"],
  wrong: ["Not quite. Try again!", "थोड़ा गलत। फिर कोशिश करो!"],
  quotes: ["I do not know that word. Words need quotes!", "ये शब्द मुझे नहीं पता। शब्दों को निशान चाहिए!"],
  error: ["Oops! Try again!", "अरे! फिर कोशिश करो!"],
  playground: ["Playground", "खेल का मैदान"],
  playgroundSub: ["No task. Just play!", "कोई काम नहीं। बस खेलो!"],
  locked: ["Finish the level before this one first.", "पहले इससे पिछला लेवल पूरा करो।"],
  done: ["{n} is done!", "{n} पूरा हुआ!"],
  cert: ["You are a coder!", "तुम कोडर हो!"],
  certText: ["finished all 100 levels and wrote real Python.", "सारे 100 लेवल पूरे किए और असली पाइथन लिखा।"],
  certName: ["Child's name", "बच्चे का नाम"],
  certPrint: ["Print", "प्रिंट करो"],
  progress: ["{n} of 100 levels", "100 में से {n} लेवल"],
  learning: ["What your child is learning", "आपका बच्चा क्या सीख रहा है"],
  tip: ["Sit beside your child and let them press. Ask: what do you think Pip will do?", "बच्चे के पास बैठें और उसे खुद दबाने दें। पूछें: तुम्हें क्या लगता है, पिप क्या करेगा?"],
  voice: ["Pip reads aloud", "पिप पढ़कर सुनाए"],
  sound: ["Sounds", "आवाज़ें"],
  openAll: ["Open every level", "सारे लेवल खोलें"],
  erase: ["Erase the game's progress", "खेल की प्रगति मिटाएँ"],
  eraseAsk: ["Erase all stars and stickers on this device?", "इस डिवाइस के सारे तारे और स्टिकर मिटाएँ?"],
  yes: ["Yes, erase", "हाँ, मिटाओ"],
  no: ["No, keep", "नहीं, रहने दो"],
  older: ["For bigger kids: own words and typing Python", "बड़े बच्चों के लिए: अपने शब्द और पाइथन लिखना"],
  classroom: ["Python classroom (ages 10+)", "पाइथन क्लासरूम (10+ साल)"],
};

export const PRAISE = [["Yay!", "वाह!"], ["Great job!", "बहुत बढ़िया!"], ["You did it!", "तुमने कर दिखाया!"], ["Super!", "शाबाश!"], ["Wow!", "अरे वाह!"]];

export const w = (key, n) => L(WORDS[key]).replace("{n}", n);
