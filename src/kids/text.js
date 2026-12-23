// The words of the kids' game that are not part of a level. English and Hindi sit side by side here
// and in the levels; the other languages are in ./lang, keyed by the English sentence.
// (Python itself stays Python: that is what the child is learning.)

export const KID_LANGS = [
  { code: "en", name: "English", voice: "en-US" },
  { code: "hi", name: "हिन्दी", voice: "hi-IN" },
  { code: "bn", name: "বাংলা", voice: "bn-IN" },
  { code: "mr", name: "मराठी", voice: "mr-IN" },
  { code: "ta", name: "தமிழ்", voice: "ta-IN" },
  { code: "te", name: "తెలుగు", voice: "te-IN" },
  { code: "es", name: "Español", voice: "es-ES" },
];
const known = (code) => KID_LANGS.some((l) => l.code === code);

let lang = "en";
let table = null;
let asked = 0;

export const kidLang = () => lang;
/** The sentence for an [English, Hindi] pair, in the child's language; English if it has none. */
export const L = (pair) => (lang === "hi" ? pair[1] : table?.[pair[0]] ?? pair[0]);

/** What was chosen before, or else the first language the device asks for that the game speaks. */
export function startLang(chosen, wanted = globalThis.navigator?.languages || []) {
  return chosen.find(known) || wanted.map((tag) => tag.toLowerCase().split("-")[0]).find(known) || "en";
}

/** Mark the page with the child's language, for fonts and screen readers. */
export function markLang() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = "ltr";
}

/** Switch language. A language's sentences are loaded only when somebody wants them. */
export async function setKidLang(code) {
  const next = known(code) ? code : "en";
  const mine = ++asked;
  let words = null;
  if (next !== "en" && next !== "hi") {
    try { words = (await import(`./lang/${next}.js`)).default; }
    catch { return; } // offline and never loaded: keep the language we have
  }
  if (mine !== asked) return; // a later choice won
  lang = next; table = words;
  markLang();
}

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
  hear: ["Hear the song", "गाना सुनो"],
  // what a line of code does (see hints.js)
  hSay: ["Say {n}", "{n} बोलो"],
  hSayIt: ["Say it", "इसे बोलो"],
  hRepeat: ["Do it {n} times", "{n} बार करो"],
  hAgain: ["Do it again and again", "बार-बार करो"],
  hEach: ["Do it for every one", "हर एक के लिए करो"],
  hWhile: ["Keep going while this is true", "जब तक सच है, करते रहो"],
  hIf: ["If this is true, do it", "अगर ये सच है, तो करो"],
  hElif: ["Or else, if this is true", "या फिर, अगर ये सच है"],
  hElse: ["If not, do this", "नहीं तो, ये करो"],
  hDef: ["Learn a new word: {n}", "नया शब्द सीखो: {n}"],
  hCall: ["Do the word {n}", "{n} वाला काम करो"],
  hBox: ["Put it in the box: {n}", "इसे {n} डिब्बे में रखो"],
  hAdd: ["Add one more to the list", "लिस्ट में एक और जोड़ो"],
  hReturn: ["Give the answer back", "जवाब वापस दो"],
  hImport: ["Get a helper", "एक मददगार लाओ"],
  hAsk: ["Ask a question", "सवाल पूछो"],
  hBack: ["Go back", "पीछे जाओ"],
  hColour: ["Change the pen colour", "पेन का रंग बदलो"],
  hCircle: ["Draw a circle", "गोला बनाओ"],
  hDot: ["Draw a dot", "बिंदु बनाओ"],
  playground: ["Playground", "खेल का मैदान"],
  playgroundSub: ["No task. Just play!", "कोई काम नहीं। बस खेलो!"],
  locked: ["Finish the level before this one first.", "पहले इससे पिछला लेवल पूरा करो।"],
  done: ["{n} is done!", "{n} पूरा हुआ!"],
  cert: ["You are a coder!", "तुम कोडर हो!"],
  certText: ["finished {n} levels and wrote real Python.", "ने {n} लेवल पूरे किए और असली पाइथन लिखा।"],
  superCert: ["You are a SUPER CODER!", "तुम सुपर कोडर हो!"],
  certName: ["Child's name", "बच्चे का नाम"],
  certPrint: ["Print", "प्रिंट करो"],
  progress: ["Levels finished: {n}", "पूरे हुए लेवल: {n}"],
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
  shape: ["Not the same picture yet. Try again!", "चित्र अभी वैसा नहीं बना। फिर कोशिश करो!"],
  spell: ["I do not know that word. Check spelling and quotes!", "ये शब्द मुझे नहीं पता। स्पेलिंग और निशान जाँचो!"],
  syntax: ["A mark is missing or extra. Look at the red line!", "कोई निशान कम या ज़्यादा है। लाल लाइन देखो!"],
  index: ["There is no wagon with that number!", "इस नंबर का कोई डिब्बा नहीं है!"],
  key: ["That name is not in the dictionary!", "ये नाम डिक्शनरी में नहीं है!"],
  emptyLoop: ["Put something inside the repeat.", "दोहराव के अंदर कुछ रखो।"],
  tooLong: ["That runs forever! Check your loop.", "ये कभी रुकेगा ही नहीं! लूप जाँचो।"],
  pickLine: ["First tap the wrong line.", "पहले गलत लाइन दबाओ।"],
  yourAnswer: ["Your answer", "तुम्हारा जवाब"],
  ok: ["OK", "ठीक है"],
  extra: ["More coding", "और कोडिंग"],
  gym: ["Puzzle Gym", "पहेली अखाड़ा"],
  gymSub: ["New coding puzzles, forever", "हमेशा नई कोडिंग पहेलियाँ"],
  puzzle: ["Puzzle {n}", "पहेली {n}"],
  nextPuzzle: ["Next puzzle", "अगली पहेली"],
  band: ["Animal Band", "जानवरों का बैंड"],
  bandCard: ["Make songs with code", "कोड से गाने बनाओ"],
  bandSub: ["Tap an animal. Then press play!", "किसी जानवर को दबाओ। फिर बजाओ!"],
  bandEmpty: ["Your song is empty. Tap an animal!", "तुम्हारा गाना खाली है। कोई जानवर दबाओ!"],
  playSong: ["Play it", "बजाओ"],
  stop: ["Stop", "रोको"],
  songFarm: ["Farm song", "खेत का गाना"],
  songNight: ["Night song", "रात का गाना"],
  songWild: ["Wild song", "जंगली गाना"],
  studio: ["Code Studio", "कोड स्टूडियो"],
  studioSub: ["Write your own code", "अपना कोड खुद लिखो"],
  undo: ["Undo", "एक कदम वापस"],
  clear: ["Clear", "सब साफ़"],
  endRepeat: ["End repeat", "दोहराव खत्म"],
  typeIt: ["Type it myself", "खुद टाइप करूँगा"],
  useBlocks: ["Use buttons", "बटन से लिखूँगा"],
  ideas: ["Try an idea", "कोई नमूना आज़माओ"],
  square: ["Square", "चौकोर"],
  star: ["Star", "तारा"],
  flower: ["Flower", "फूल"],
  rangoli: ["Rangoli", "रंगोली"],
  spiral: ["Spiral", "घुमावदार"],
  studioEmpty: ["Tap a button to write code", "कोड लिखने के लिए बटन दबाओ"],
  language: ["Language", "भाषा"],
  watch: ["Watch", "देखो"],
  slow: ["Slow", "धीरे"],
  wants: ["Pip wants", "पिप चाहता है"],
  made: ["You made", "तुमने बनाया"],
  wordBook: ["Word Book", "शब्दों की किताब"],
  playMore: ["Play more to open this word.", "ये शब्द खोलने के लिए और खेलो।"],
  noVoice: ["This device cannot speak this language yet.", "यह डिवाइस अभी यह भाषा नहीं बोल सकता।"],
};

export const PRAISE = [["Yay!", "वाह!"], ["Great job!", "बहुत बढ़िया!"], ["You did it!", "तुमने कर दिखाया!"], ["Super!", "शाबाश!"], ["Wow!", "अरे वाह!"]];

export const w = (key, n) => L(WORDS[key]).replace("{n}", n);
