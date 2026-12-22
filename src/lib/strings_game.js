import "./strings_island.js";
// The words of the adventure: the intro, Robot Beach, Word Workshop and Python Peak.
// English, Hindi, Hinglish and Chinese are complete. Other languages fall back to English
// for anything missing here (strings.js has their menu, paywall and settings text).
import { addStrings } from "./strings.js";

const en = {
  blocksUsed: "{n} blocks used", perfect: "Perfect!",
  tabMap: "Adventure",
  skip: "Skip", next2: "Next", startAdv: "Start the adventure!",
  isl1: "Robot Beach", isl1d: "Drag blocks to guide Pip",
  isl2: "Word Workshop", isl2d: "Invent your own coding words",
  isl3: "Python Peak", isl3d: "Real Python, in your words",
  // blocks
  blkStart: "When I tap Go", blkWalk: "Walk", blkLeft: "Turn left", blkRight: "Turn right", blkRepeat: "Repeat", blkSay: "Say", blkTimes: "times",
  go: "Go!", blkReset: "Reset", peek: "Peek at the code", peekTitle: "Your blocks are really code!",
  peekMine: "In {lang}", peekPy: "In Python", peekText: "Blocks are a friendly way to write code. Python is the real thing.",
  trash: "Drop here to delete", maxBlocks: "{used}/{max} blocks", tooMany: "Too many blocks! Try Repeat.",
  bump: "Oops! Pip bumped into something.", short: "Pip didn't reach the flag.", missedStars: "Pip missed {n} star(s).", noSay: "Make Pip speak after reaching the flag.",
  emptyProg: "Add some blocks first!", tapAdd: "Tap a block to add it, or drag it.", delBlock: "Remove block",
  beachN: "Level {n}", beachDone: "Robot Beach complete!", beachDoneText: "You can code! Next: invent your own coding words.",
  toWorkshop: "To the Word Workshop", replay: "Play again", sayText: "Hello",
  // workshop
  wTitle: "Word Workshop", wStep: "Step {n} of 4",
  w1Title: "The secret code", w1Text: "Each block turns into a line of code. Tap Decode to see how!", w1Btn: "Decode!",
  w2Title: "Name your commands", w2Text: "Choose a word for each action. YourLang translates your words into Python.",
  cmdforward: "Walk forward", cmdturn_left: "Turn left", cmdturn_right: "Turn right", cmdprint: "Say something",
  yourWord: "Your word", ideas: "Ideas", wordOk: "Looks good!",
  errEmpty: "Type a word first.", errBad: "A word can't have quotes, # or a backslash.", errDigit: "A word can't start with a number.",
  errPy: "\"{w}\" already means something in Python.", errClash: "\"{w}\" is already used for another command.", errSym: "\"{w}\" is already a Python symbol.",
  errSpaces: "Use letters, or letters with spaces. Not a mix with symbols.",
  w3Title: "Test your language", w3Text: "Write a program in YOUR words: walk to the flag, then say Hi. Tap the word keys below!",
  w3Run: "Run my program", w3Ok: "It works! Pip understood your language.", w3Fail: "Not quite. Check the words and try again.",
  w4Title: "Name your language", w4Text: "Every language needs a name. What will you call yours?", w4Ph: "My language",
  w4Color: "Pick a colour", w4Btn: "Create my language!", w4Born: "{name} is born!",
  w4Done: "You made a real programming language. Now climb Python Peak using your own words!", toPeak: "Climb Python Peak",
  bMaker: "Language Maker", bBeach: "Beach Hero", bPython: "Pythonista",
  // words editor
  myWords: "My words", editWords: "Edit all my words", wordsSaved: "Words saved", wordsFix: "Fix {n} word(s) first",
  wordsHelp: "Type your words. Use commas to add more words for the same command. The first one is the main word.",
  useMine: "Use my words", usePblkReset: "Use {lang}'s words", myLangName: "Language name",
  // peak
  peakLocked1: "Finish Robot Beach first to open this island.", peakLocked2: "Finish the Word Workshop first to open this island.",
  wsLocked: "Finish level 6 of Robot Beach to open this island.",
  viewWords: "My words", viewPython: "Python", decoded: "Same program in real Python",
  pyMode: "Real Python mode", pyModeText: "You're writing real Python now. Same program, standard words!",
  summit: "Summit challenge", summitText: "Pass {n} levels in real Python", summitDone: "You reached the summit!",
  winPython: "Your code in real Python", close2: "Close",
  mapPip1: "Let's go!", continueAdv: "Continue",
  levelN: "Level {n}", stars3: "{n} of 3 stars",
  myLang: "My language", myLangSub: "Your own coding words",
  restart: "Start the adventure again", restartAsk: "Go back to the very beginning? Your stars stay.",
};

const hi = {
  blocksUsed: "{n} ब्लॉक इस्तेमाल हुए", perfect: "बिल्कुल सही!",
  tabMap: "सफ़र",
  skip: "छोड़ो", next2: "आगे", startAdv: "सफ़र शुरू करो!",
  isl1: "रोबोट बीच", isl1d: "ब्लॉक खींचकर पिप को रास्ता दिखाओ",
  isl2: "शब्द कार्यशाला", isl2d: "कोडिंग के अपने शब्द बनाओ",
  isl3: "Python पर्वत", isl3d: "असली Python, तुम्हारे शब्दों में",
  blkStart: "जब मैं चलो! दबाऊँ", blkWalk: "चलो", blkLeft: "बाएँ मुड़ो", blkRight: "दाएँ मुड़ो", blkRepeat: "दोहराओ", blkSay: "बोलो", blkTimes: "बार",
  go: "चलो!", blkReset: "फिर से", peek: "कोड झाँको", peekTitle: "तुम्हारे ब्लॉक असल में कोड हैं!",
  peekMine: "{lang} में", peekPy: "Python में", peekText: "ब्लॉक कोड लिखने का आसान तरीका है। Python असली चीज़ है।",
  trash: "मिटाने के लिए यहाँ छोड़ो", maxBlocks: "{used}/{max} ब्लॉक", tooMany: "बहुत ज़्यादा ब्लॉक! दोहराओ आज़माओ।",
  bump: "अरे! पिप किसी चीज़ से टकरा गया।", short: "पिप झंडे तक नहीं पहुँचा।", missedStars: "पिप के {n} तारे छूट गए।", noSay: "झंडे पर पहुँचने के बाद पिप से बुलवाओ।",
  emptyProg: "पहले कुछ ब्लॉक जोड़ो!", tapAdd: "ब्लॉक को छुओ या खींचो।", delBlock: "ब्लॉक हटाओ",
  beachN: "लेवल {n}", beachDone: "रोबोट बीच पूरा!", beachDoneText: "तुम कोड कर सकते हो! अब कोडिंग के अपने शब्द बनाओ।",
  toWorkshop: "शब्द कार्यशाला चलो", replay: "फिर खेलो", sayText: "नमस्ते",
  wTitle: "शब्द कार्यशाला", wStep: "कदम {n}/4",
  w1Title: "गुप्त कोड", w1Text: "हर ब्लॉक कोड की एक लाइन बन जाता है। डिकोड दबाकर देखो!", w1Btn: "डिकोड!",
  w2Title: "अपने कमांड को नाम दो", w2Text: "हर काम के लिए अपना शब्द चुनो। YourLang उसे Python में बदलेगा।",
  cmdforward: "आगे चलो", cmdturn_left: "बाएँ मुड़ो", cmdturn_right: "दाएँ मुड़ो", cmdprint: "कुछ बोलो",
  yourWord: "तुम्हारा शब्द", ideas: "सुझाव", wordOk: "बढ़िया!",
  errEmpty: "पहले एक शब्द लिखो।", errBad: "शब्द में कोट, # या बैकस्लैश नहीं हो सकता।", errDigit: "शब्द अंक से शुरू नहीं हो सकता।",
  errPy: "\"{w}\" का Python में पहले से मतलब है।", errClash: "\"{w}\" किसी और कमांड के लिए इस्तेमाल हो चुका है।", errSym: "\"{w}\" पहले से Python का चिह्न है।",
  errSpaces: "अक्षर इस्तेमाल करो, या स्पेस के साथ अक्षर। चिह्नों के साथ मिलाकर नहीं।",
  w3Title: "अपनी भाषा आज़माओ", w3Text: "अपने शब्दों में प्रोग्राम लिखो: झंडे तक चलो, फिर Hi बोलो। नीचे के शब्द-बटन छुओ!",
  w3Run: "मेरा प्रोग्राम चलाओ", w3Ok: "चल गया! पिप ने तुम्हारी भाषा समझ ली।", w3Fail: "थोड़ा और। शब्द देखो और फिर कोशिश करो।",
  w4Title: "अपनी भाषा को नाम दो", w4Text: "हर भाषा का एक नाम होता है। तुम अपनी का क्या नाम रखोगे?", w4Ph: "मेरी भाषा",
  w4Color: "रंग चुनो", w4Btn: "मेरी भाषा बनाओ!", w4Born: "{name} का जन्म हुआ!",
  w4Done: "तुमने एक असली प्रोग्रामिंग भाषा बना ली। अब अपने शब्दों से Python पर्वत चढ़ो!", toPeak: "Python पर्वत चढ़ो",
  bMaker: "भाषा निर्माता", bBeach: "बीच का हीरो", bPython: "Python वीर",
  myWords: "मेरे शब्द", editWords: "मेरे सारे शब्द बदलो", wordsSaved: "शब्द सेव हुए", wordsFix: "पहले {n} शब्द ठीक करो",
  wordsHelp: "अपने शब्द लिखो। एक ही कमांड के और शब्द जोड़ने के लिए कॉमा लगाओ। पहला शब्द मुख्य है।",
  useMine: "मेरे शब्द इस्तेमाल करो", usePblkReset: "{lang} के शब्द इस्तेमाल करो", myLangName: "भाषा का नाम",
  peakLocked1: "इस द्वीप के लिए पहले रोबोट बीच पूरा करो।", peakLocked2: "इस द्वीप के लिए पहले शब्द कार्यशाला पूरी करो।",
  wsLocked: "इस द्वीप के लिए रोबोट बीच का लेवल 6 पूरा करो।",
  viewWords: "मेरे शब्द", viewPython: "Python", decoded: "वही प्रोग्राम असली Python में",
  pyMode: "असली Python मोड", pyModeText: "अब तुम असली Python लिख रहे हो। वही प्रोग्राम, मानक शब्दों में!",
  summit: "शिखर की चुनौती", summitText: "असली Python में {n} लेवल पास करो", summitDone: "तुम शिखर पर पहुँच गए!",
  winPython: "तुम्हारा कोड असली Python में", close2: "बंद करो",
  mapPip1: "चलो!", continueAdv: "आगे बढ़ो",
  levelN: "लेवल {n}", stars3: "3 में से {n} तारे",
  myLang: "मेरी भाषा", myLangSub: "कोडिंग के तुम्हारे अपने शब्द",
  restart: "सफ़र फिर से शुरू करो", restartAsk: "बिल्कुल शुरुआत में लौटें? तुम्हारे तारे बने रहेंगे।",
};

const hn = {
  blocksUsed: "{n} blocks use hue", perfect: "Bilkul sahi!",
  tabMap: "Safar",
  skip: "Chhodo", next2: "Aage", startAdv: "Safar shuru karo!",
  isl1: "Robot Beach", isl1d: "Blocks kheenchkar Pip ko raasta dikhao",
  isl2: "Shabd Workshop", isl2d: "Coding ke apne shabd banao",
  isl3: "Python Parvat", isl3d: "Asli Python, tumhare shabdon mein",
  blkStart: "Jab main Chalo dabaun", blkWalk: "Chalo", blkLeft: "Baayen mudo", blkRight: "Daayen mudo", blkRepeat: "Dohrao", blkSay: "Bolo", blkTimes: "baar",
  go: "Chalo!", blkReset: "Phir se", peek: "Code jhaanko", peekTitle: "Tumhare blocks asal mein code hain!",
  peekMine: "{lang} mein", peekPy: "Python mein", peekText: "Blocks code likhne ka aasan tareeka hain. Python asli cheez hai.",
  trash: "Hatane ke liye yahan chhodo", maxBlocks: "{used}/{max} blocks", tooMany: "Bahut zyada blocks! Dohrao try karo.",
  bump: "Arre! Pip kisi cheez se takra gaya.", short: "Pip jhande tak nahi pahuncha.", missedStars: "Pip ke {n} taare chhoot gaye.", noSay: "Jhande par pahunchne ke baad Pip se bulwao.",
  emptyProg: "Pehle kuch blocks jodo!", tapAdd: "Block ko chhuo ya kheencho.", delBlock: "Block hatao",
  beachN: "Level {n}", beachDone: "Robot Beach poora!", beachDoneText: "Tum code kar sakte ho! Ab coding ke apne shabd banao.",
  toWorkshop: "Shabd Workshop chalo", replay: "Phir khelo", sayText: "Namaste",
  wTitle: "Shabd Workshop", wStep: "Kadam {n}/4",
  w1Title: "Gupt code", w1Text: "Har block code ki ek line ban jaata hai. Decode dabakar dekho!", w1Btn: "Decode!",
  w2Title: "Apne commands ko naam do", w2Text: "Har kaam ke liye apna shabd chuno. YourLang use Python mein badlega.",
  cmdforward: "Aage chalo", cmdturn_left: "Baayen mudo", cmdturn_right: "Daayen mudo", cmdprint: "Kuch bolo",
  yourWord: "Tumhara shabd", ideas: "Sujhaav", wordOk: "Badhiya!",
  errEmpty: "Pehle ek shabd likho.", errBad: "Shabd mein quote, # ya backslash nahi ho sakta.", errDigit: "Shabd number se shuru nahi ho sakta.",
  errPy: "\"{w}\" ka Python mein pehle se matlab hai.", errClash: "\"{w}\" kisi aur command ke liye use ho chuka hai.", errSym: "\"{w}\" pehle se Python ka symbol hai.",
  errSpaces: "Letters use karo, ya spaces ke saath letters. Symbols ke saath mila kar nahi.",
  w3Title: "Apni bhasha try karo", w3Text: "Apne shabdon mein program likho: jhande tak chalo, phir Hi bolo. Neeche ke shabd-buttons chhuo!",
  w3Run: "Mera program chalao", w3Ok: "Chal gaya! Pip ne tumhari bhasha samajh li.", w3Fail: "Thoda aur. Shabd dekho aur phir try karo.",
  w4Title: "Apni bhasha ko naam do", w4Text: "Har bhasha ka ek naam hota hai. Tum apni ka kya naam rakhoge?", w4Ph: "Meri bhasha",
  w4Color: "Rang chuno", w4Btn: "Meri bhasha banao!", w4Born: "{name} ka janm hua!",
  w4Done: "Tumne ek asli programming bhasha bana li. Ab apne shabdon se Python Parvat chadho!", toPeak: "Python Parvat chadho",
  bMaker: "Bhasha Nirmata", bBeach: "Beach Hero", bPython: "Python Veer",
  myWords: "Mere shabd", editWords: "Mere saare shabd badlo", wordsSaved: "Shabd save hue", wordsFix: "Pehle {n} shabd theek karo",
  wordsHelp: "Apne shabd likho. Ek hi command ke aur shabd jodne ke liye comma lagao. Pehla shabd mukhya hai.",
  useMine: "Mere shabd use karo", usePblkReset: "{lang} ke shabd use karo", myLangName: "Bhasha ka naam",
  peakLocked1: "Is dweep ke liye pehle Robot Beach poora karo.", peakLocked2: "Is dweep ke liye pehle Shabd Workshop poori karo.",
  wsLocked: "Is dweep ke liye Robot Beach ka level 6 poora karo.",
  viewWords: "Mere shabd", viewPython: "Python", decoded: "Wahi program asli Python mein",
  pyMode: "Asli Python mode", pyModeText: "Ab tum asli Python likh rahe ho. Wahi program, standard shabdon mein!",
  summit: "Shikhar ki chunauti", summitText: "Asli Python mein {n} level pass karo", summitDone: "Tum shikhar par pahunch gaye!",
  winPython: "Tumhara code asli Python mein", close2: "Band karo",
  mapPip1: "Chalo!", continueAdv: "Aage badho",
  levelN: "Level {n}", stars3: "3 mein se {n} taare",
  myLang: "Meri bhasha", myLangSub: "Coding ke tumhare apne shabd",
  restart: "Safar phir se shuru karo", restartAsk: "Bilkul shuruaat par wapas jaaye? Tumhare taare bane rahenge.",
};

const zh = {
  blocksUsed: "用了 {n} 块积木", perfect: "完美！",
  tabMap: "冒险",
  skip: "跳过", next2: "下一步", startAdv: "开始冒险！",
  isl1: "机器人海滩", isl1d: "拖动积木，带皮普前进",
  isl2: "词语工坊", isl2d: "发明你自己的编程词语",
  isl3: "Python 山峰", isl3d: "真正的 Python，用你的词语",
  blkStart: "点击出发时", blkWalk: "前进", blkLeft: "左转", blkRight: "右转", blkRepeat: "重复", blkSay: "说", blkTimes: "次",
  go: "出发！", blkReset: "重来", peek: "偷看代码", peekTitle: "你的积木其实就是代码！",
  peekMine: "用{lang}", peekPy: "用 Python", peekText: "积木是写代码的友好方式。Python 才是真家伙。",
  trash: "拖到这里删除", maxBlocks: "{used}/{max} 块积木", tooMany: "积木太多了！试试“重复”。",
  bump: "哎呀！皮普撞到东西了。", short: "皮普没有走到旗子那里。", missedStars: "皮普漏了 {n} 颗星星。", noSay: "先走到旗子那里，再让皮普说话。",
  emptyProg: "先加几块积木吧！", tapAdd: "点一下积木添加，或者拖动它。", delBlock: "删除积木",
  beachN: "第 {n} 关", beachDone: "机器人海滩通关！", beachDoneText: "你会编程啦！下一步：发明你自己的编程词语。",
  toWorkshop: "去词语工坊", replay: "再玩一次", sayText: "你好",
  wTitle: "词语工坊", wStep: "第 {n} 步，共 4 步",
  w1Title: "秘密代码", w1Text: "每块积木都能变成一行代码。点“解码”看看吧！", w1Btn: "解码！",
  w2Title: "给命令起名字", w2Text: "为每个动作选一个词。YourLang 会帮你翻译成 Python。",
  cmdforward: "向前走", cmdturn_left: "向左转", cmdturn_right: "向右转", cmdprint: "说点什么",
  yourWord: "你的词", ideas: "点子", wordOk: "不错！",
  errEmpty: "先输入一个词。", errBad: "词里不能有引号、# 或反斜杠。", errDigit: "词不能以数字开头。",
  errPy: "“{w}”在 Python 里已经有意思了。", errClash: "“{w}”已经用在别的命令上了。", errSym: "“{w}”已经是 Python 的符号了。",
  errSpaces: "请用文字，或带空格的文字，不要和符号混用。",
  w3Title: "测试你的语言", w3Text: "用你自己的词写一个程序：走到旗子那里，然后说 Hi。点下面的词语按键！",
  w3Run: "运行我的程序", w3Ok: "成功了！皮普听懂了你的语言。", w3Fail: "差一点。检查一下词语再试试。",
  w4Title: "给你的语言起名", w4Text: "每种语言都有名字。你想叫它什么？", w4Ph: "我的语言",
  w4Color: "选个颜色", w4Btn: "创造我的语言！", w4Born: "{name} 诞生了！",
  w4Done: "你创造了一种真正的编程语言。现在用你自己的词去爬 Python 山峰吧！", toPeak: "爬 Python 山峰",
  bMaker: "语言创造者", bBeach: "海滩英雄", bPython: "Python 达人",
  myWords: "我的词语", editWords: "修改我所有的词", wordsSaved: "词语已保存", wordsFix: "先修正 {n} 个词",
  wordsHelp: "输入你的词。同一个命令想加更多词，用逗号隔开。第一个是主要的词。",
  useMine: "使用我的词语", usePblkReset: "使用{lang}词语", myLangName: "语言名称",
  peakLocked1: "先通关机器人海滩，才能打开这座岛。", peakLocked2: "先完成词语工坊，才能打开这座岛。",
  wsLocked: "先通关机器人海滩第 6 关，才能打开这座岛。",
  viewWords: "我的词语", viewPython: "Python", decoded: "同一个程序，真正的 Python",
  pyMode: "真正的 Python 模式", pyModeText: "你现在写的是真正的 Python。同一个程序，标准的词语！",
  summit: "登顶挑战", summitText: "用真正的 Python 通过 {n} 关", summitDone: "你登顶了！",
  winPython: "你的代码，真正的 Python", close2: "关闭",
  mapPip1: "出发！", continueAdv: "继续",
  levelN: "第 {n} 关", stars3: "{n}/3 颗星",
  myLang: "我的语言", myLangSub: "你自己的编程词语",
  restart: "重新开始冒险", restartAsk: "回到最开始吗？你的星星会保留。",
};

addStrings("en", en);
addStrings("hi", hi);
addStrings("hn", hn);
addStrings("zh", zh);

// A few essentials for the other four languages, so the main buttons make sense.
addStrings("es", { tabMap: "Aventura", blkStart: "Al pulsar Ir", blkWalk: "Avanzar", blkLeft: "Girar izquierda", blkRight: "Girar derecha", blkRepeat: "Repetir", blkSay: "Decir", blkTimes: "veces", go: "¡Ir!", blkReset: "Reiniciar", skip: "Saltar", next2: "Siguiente", isl1: "Playa Robot", isl2: "Taller de Palabras", isl3: "Pico Python", startAdv: "¡Empieza la aventura!", sayText: "Hola", viewWords: "Mis palabras", viewPython: "Python" });
addStrings("fr", { tabMap: "Aventure", blkStart: "Quand j'appuie sur Go", blkWalk: "Avancer", blkLeft: "Tourner à gauche", blkRight: "Tourner à droite", blkRepeat: "Répéter", blkSay: "Dire", blkTimes: "fois", go: "Go !", blkReset: "Recommencer", skip: "Passer", next2: "Suivant", isl1: "Plage Robot", isl2: "Atelier des Mots", isl3: "Pic Python", startAdv: "Commence l'aventure !", sayText: "Bonjour", viewWords: "Mes mots", viewPython: "Python" });
addStrings("ar", { tabMap: "المغامرة", blkStart: "عند الضغط على انطلق", blkWalk: "تقدّم", blkLeft: "انعطف يسارًا", blkRight: "انعطف يمينًا", blkRepeat: "كرّر", blkSay: "قل", blkTimes: "مرات", go: "انطلق!", blkReset: "من جديد", skip: "تخطَّ", next2: "التالي", isl1: "شاطئ الروبوت", isl2: "ورشة الكلمات", isl3: "قمة بايثون", startAdv: "ابدأ المغامرة!", sayText: "مرحبًا", viewWords: "كلماتي", viewPython: "Python" });
addStrings("ru", { tabMap: "Приключение", blkStart: "Когда нажму «Вперёд»", blkWalk: "Иди", blkLeft: "Поверни налево", blkRight: "Поверни направо", blkRepeat: "Повтори", blkSay: "Скажи", blkTimes: "раз", go: "Вперёд!", blkReset: "Сначала", skip: "Пропустить", next2: "Дальше", isl1: "Пляж роботов", isl2: "Мастерская слов", isl3: "Пик Python", startAdv: "Начать приключение!", sayText: "Привет", viewWords: "Мои слова", viewPython: "Python" });

// Robot Beach
addStrings("es", {
  beachN: "Nivel {n}", isl1d: "Arrastra bloques para guiar a Pip", isl2d: "Inventa tus palabras", isl3d: "Python con tus palabras",
  tapAdd: "Toca o arrastra un bloque.", emptyProg: "¡Añade un bloque!", short: "Falta llegar a la bandera.", bump: "¡Pip se ha chocado!", noSay: "Haz que Pip salude al llegar a la bandera.",
  missedStars: "Faltan {n} estrellas.", maxBlocks: "{used}/{max} bloques", blocksUsed: "{n} bloques usados", peek: "Ver código", peekTitle: "¡Tus bloques son código!", peekMine: "En {lang}", peekPy: "En Python",
  perfect: "¡Perfecto!", beachDone: "¡Playa Robot completada!", beachDoneText: "Ahora inventa tus palabras.", toWorkshop: "Al taller", replay: "Jugar de nuevo",
});
addStrings("fr", {
  beachN: "Niveau {n}", isl1d: "Guide Pip avec les blocs", isl2d: "Invente tes mots", isl3d: "Python avec tes mots",
  tapAdd: "Touche ou glisse un bloc.", emptyProg: "Ajoute un bloc !", short: "Pip doit encore atteindre le drapeau.", bump: "Aïe, Pip a heurté un obstacle !", noSay: "Dis bonjour une fois au drapeau.",
  missedStars: "Il manque {n} étoile(s).", maxBlocks: "{used}/{max} blocs", blocksUsed: "{n} blocs utilisés", peek: "Voir le code", peekTitle: "Tes blocs sont du code !", peekMine: "En {lang}", peekPy: "En Python",
  perfect: "Parfait !", beachDone: "Plage Robot terminée !", beachDoneText: "À toi d’inventer tes mots.", toWorkshop: "À l’atelier", replay: "Rejouer",
});
addStrings("ar", {
  beachN: "المستوى {n}", isl1d: "وجّه بيب باللبنات", isl2d: "اخترع كلماتك", isl3d: "بايثون بكلماتك",
  tapAdd: "اضغط على لبنة أو اسحبها.", emptyProg: "أضف لبنة أولًا!", short: "لم يصل بيب إلى العَلَم.", bump: "اصطدم بيب بشيء!", noSay: "اجعل بيب يتكلّم عند العَلَم.",
  missedStars: "بقي من النجوم {n}.", maxBlocks: "{used}/{max} لبنات", blocksUsed: "عدد اللبنات {n}", peek: "شاهد الكود", peekTitle: "لبناتك صارت كودًا!", peekMine: "بلغة {lang}", peekPy: "بلغة بايثون",
  perfect: "رائع!", beachDone: "أنهيت شاطئ الروبوت!", beachDoneText: "حان وقت اختراع كلماتك.", toWorkshop: "إلى الورشة", replay: "العب مجددًا",
});
addStrings("ru", {
  beachN: "Уровень {n}", isl1d: "Управляй Пипом с помощью блоков", isl2d: "Придумай свои слова", isl3d: "Python твоими словами",
  tapAdd: "Нажми на блок или перетащи его.", emptyProg: "Добавь блок!", short: "Пип ещё не у флага.", bump: "Пип во что-то врезался!", noSay: "Пусть Пип поздоровается у флага.",
  missedStars: "Осталось звёзд: {n}.", maxBlocks: "{used}/{max} блоков", blocksUsed: "Блоков использовано: {n}", peek: "Показать код", peekTitle: "Твои блоки — это код!", peekMine: "Язык {lang}", peekPy: "На Python",
  perfect: "Отлично!", beachDone: "Пляж роботов пройден!", beachDoneText: "Пора придумать свои слова.", toWorkshop: "В мастерскую", replay: "Сыграть снова",
});

// Short, simple words for young children. These come last, so they win over older wording.
addStrings("en", { b1t: "Go right", b1: "Go to the flag!", b2t: "Go up", b2: "Go up to the flag!", b3t: "Up and right", b3: "Go up, then right.", b4t: "Going down", b4: "Go right, then down.", b5t: "A star", b5: "Get the star, then the flag!", b6t: "The rock", b6: "Go around the rock!", b7t: "Say hello", b7: "Go to the flag and say hello!", b8t: "Big finish", b8: "Star, flag, then say hello!", tipTap: "Tap the arrow two times. Then tap Go!", tipSay: "The talking block makes Pip speak.", tryAgain: "Try again!", youWrote: "Your code:", wPick: "Pick your word", wPickTip: "Pip will obey your word.", ownWord: "Or type your own", cmdup: "Go up", cmddown: "Go down", cmdleft: "Go left", cmdright: "Go right", blkUp: "Up", blkDown: "Down", blkLeftMove: "Left", blkRightMove: "Right", homeTitle: "Let’s play!", playNow: "Play", more: "More", w3Title: "Use your words!", w3Text: "Get Pip to the flag, then say hello." });
addStrings("hi", { b1t: "दाएँ चलो", b1: "झंडे तक जाओ!", b2t: "ऊपर चलो", b2: "ऊपर झंडे तक जाओ!", b3t: "ऊपर और दाएँ", b3: "पहले ऊपर, फिर दाएँ।", b4t: "नीचे उतरो", b4: "पहले दाएँ, फिर नीचे।", b5t: "एक तारा", b5: "पहले तारा लो, फिर झंडा!", b6t: "पत्थर", b6: "पत्थर से बचकर जाओ!", b7t: "नमस्ते", b7: "झंडे पर जाकर नमस्ते बोलो!", b8t: "आखिरी खेल", b8: "तारा, झंडा, फिर नमस्ते!", tipTap: "तीर को दो बार दबाओ। फिर चलो! दबाओ।", tipSay: "बोलने वाले ब्लॉक से पिप बोलता है।", tryAgain: "फिर कोशिश करो!", youWrote: "तुम्हारा कोड:", wPick: "अपना शब्द चुनो", wPickTip: "पिप तुम्हारा शब्द मानेगा।", ownWord: "या खुद लिखो", cmdup: "ऊपर जाना", cmddown: "नीचे जाना", cmdleft: "बाएँ जाना", cmdright: "दाएँ जाना", blkUp: "ऊपर", blkDown: "नीचे", blkLeftMove: "बाएँ", blkRightMove: "दाएँ", homeTitle: "चलो खेलें!", playNow: "खेलो", more: "और", w3Title: "अपने शब्दों से खेलो!", w3Text: "पिप को झंडे तक ले जाओ, फिर नमस्ते बोलो।" });
addStrings("hn", { b1t: "Daayen chalo", b1: "Jhande tak jao!", b2t: "Upar chalo", b2: "Upar jhande tak jao!", b3t: "Upar aur daayen", b3: "Pehle upar, phir daayen.", b4t: "Neeche utro", b4: "Pehle daayen, phir neeche.", b5t: "Ek taara", b5: "Pehle taara lo, phir jhanda!", b6t: "Patthar", b6: "Patthar se bachkar jao!", b7t: "Namaste", b7: "Jhande par jaakar namaste bolo!", b8t: "Aakhri khel", b8: "Taara, jhanda, phir namaste!", tipTap: "Teer ko do baar dabao. Phir Chalo! dabao.", tipSay: "Bolne wale block se Pip bolta hai.", tryAgain: "Phir koshish karo!", youWrote: "Tumhara code:", wPick: "Apna shabd chuno", wPickTip: "Pip tumhara shabd maanega.", ownWord: "Ya khud likho", cmdup: "Upar jaana", cmddown: "Neeche jaana", cmdleft: "Baayen jaana", cmdright: "Daayen jaana", blkUp: "Upar", blkDown: "Neeche", blkLeftMove: "Baayen", blkRightMove: "Daayen", homeTitle: "Chalo khelein!", playNow: "Khelo", more: "Aur", w3Title: "Apne shabdon se khelo!", w3Text: "Pip ko jhande tak le jao, phir namaste bolo." });
addStrings("zh", { b1t: "向右走", b1: "走到旗子那里！", b2t: "向上走", b2: "向上走到旗子！", b3t: "上和右", b3: "先向上，再向右。", b4t: "往下走", b4: "先向右，再向下。", b5t: "一颗星", b5: "先拿星星，再去旗子！", b6t: "石头", b6: "绕过石头！", b7t: "说你好", b7: "走到旗子，说你好！", b8t: "最后一关", b8: "星星、旗子，再说你好！", tipTap: "点两下箭头，再点“出发”！", tipSay: "说话积木让皮普开口。", tryAgain: "再试一次！", youWrote: "你的代码：", wPick: "选一个你的词", wPickTip: "皮普会听你的词。", ownWord: "或者自己写", cmdup: "向上走", cmddown: "向下走", cmdleft: "向左走", cmdright: "向右走", blkUp: "上", blkDown: "下", blkLeftMove: "左", blkRightMove: "右", homeTitle: "来玩吧！", playNow: "开始", more: "更多", w3Title: "用你的词！", w3Text: "带皮普走到旗子，再说你好。" });
addStrings("es", { b1t: "A la derecha", b1: "¡Ve a la bandera!", b2t: "Hacia arriba", b2: "¡Sube hasta la bandera!", b3t: "Arriba y derecha", b3: "Sube y luego ve a la derecha.", b4t: "Hacia abajo", b4: "Ve a la derecha y luego baja.", b5t: "Una estrella", b5: "¡Coge la estrella y ve a la bandera!", b6t: "La roca", b6: "¡Rodea la roca!", b7t: "Saluda", b7: "¡Ve a la bandera y saluda!", b8t: "Gran final", b8: "¡Estrella, bandera y saluda!", tipTap: "Toca la flecha dos veces. ¡Luego toca Ir!", tipSay: "El bloque de hablar hace hablar a Pip.", tryAgain: "¡Inténtalo otra vez!", youWrote: "Tu código:", wPick: "Elige tu palabra", wPickTip: "Pip obedecerá tu palabra.", ownWord: "O escribe la tuya", cmdup: "Subir", cmddown: "Bajar", cmdleft: "Ir a la izquierda", cmdright: "Ir a la derecha", blkUp: "Arriba", blkDown: "Abajo", blkLeftMove: "Izquierda", blkRightMove: "Derecha", homeTitle: "¡A jugar!", playNow: "Jugar", more: "Más", w3Title: "¡Usa tus palabras!", w3Text: "Lleva a Pip a la bandera y saluda." });
addStrings("fr", { b1t: "À droite", b1: "Va au drapeau !", b2t: "Vers le haut", b2: "Monte jusqu’au drapeau !", b3t: "Haut et droite", b3: "Monte, puis va à droite.", b4t: "Vers le bas", b4: "Va à droite, puis descends.", b5t: "Une étoile", b5: "Prends l’étoile, puis le drapeau !", b6t: "Le rocher", b6: "Contourne le rocher !", b7t: "Bonjour", b7: "Va au drapeau et dis bonjour !", b8t: "Grand final", b8: "Étoile, drapeau, puis bonjour !", tipTap: "Touche la flèche deux fois. Puis touche Go !", tipSay: "Le bloc parole fait parler Pip.", tryAgain: "Essaie encore !", youWrote: "Ton code :", wPick: "Choisis ton mot", wPickTip: "Pip obéira à ton mot.", ownWord: "Ou écris le tien", cmdup: "Monter", cmddown: "Descendre", cmdleft: "Aller à gauche", cmdright: "Aller à droite", blkUp: "Haut", blkDown: "Bas", blkLeftMove: "Gauche", blkRightMove: "Droite", homeTitle: "On joue !", playNow: "Jouer", more: "Plus d’options", w3Title: "Utilise tes mots !", w3Text: "Amène Pip au drapeau, puis dis bonjour." });
addStrings("ar", { b1t: "إلى اليمين", b1: "اذهب إلى العَلَم!", b2t: "إلى الأعلى", b2: "اصعد إلى العَلَم!", b3t: "أعلى ثم يمين", b3: "اصعد ثم اتجه يمينًا.", b4t: "إلى الأسفل", b4: "اتجه يمينًا ثم انزل.", b5t: "نجمة", b5: "خذ النجمة ثم العَلَم!", b6t: "الصخرة", b6: "دُر حول الصخرة!", b7t: "قل مرحبًا", b7: "اذهب إلى العَلَم وقل مرحبًا!", b8t: "النهاية الكبرى", b8: "نجمة، عَلَم، ثم مرحبًا!", tipTap: "اضغط على السهم مرتين، ثم انطلق!", tipSay: "لبنة الكلام تجعل بيب يتكلم.", tryAgain: "حاول مرة أخرى!", youWrote: "برنامجك:", wPick: "اختر كلمتك", wPickTip: "سيطيع بيب كلمتك.", ownWord: "أو اكتب كلمتك", cmdup: "اصعد", cmddown: "انزل", cmdleft: "اذهب يسارًا", cmdright: "اذهب يمينًا", blkUp: "أعلى", blkDown: "أسفل", blkLeftMove: "يسار", blkRightMove: "يمين", homeTitle: "هيا نلعب!", playNow: "العب", more: "المزيد", w3Title: "استخدم كلماتك!", w3Text: "أوصل بيب إلى العَلَم ثم قل مرحبًا." });
addStrings("ru", { b1t: "Направо", b1: "Дойди до флага!", b2t: "Наверх", b2: "Поднимись к флагу!", b3t: "Вверх и вправо", b3: "Сначала вверх, потом вправо.", b4t: "Вниз", b4: "Вправо, потом вниз.", b5t: "Звезда", b5: "Возьми звезду и дойди до флага!", b6t: "Камень", b6: "Обойди камень!", b7t: "Привет", b7: "Дойди до флага и поздоровайся!", b8t: "Финал", b8: "Звезда, флаг и привет!", tipTap: "Нажми на стрелку два раза. Потом «Вперёд»!", tipSay: "Блок речи заставляет Пипа говорить.", tryAgain: "Попробуй ещё раз!", youWrote: "Твой код:", wPick: "Выбери своё слово", wPickTip: "Пип послушается твоего слова.", ownWord: "Или напиши своё", cmdup: "Вверх", cmddown: "Вниз", cmdleft: "Влево", cmdright: "Вправо", blkUp: "Вверх", blkDown: "Вниз", blkLeftMove: "Влево", blkRightMove: "Вправо", homeTitle: "Поиграем!", playNow: "Играть", more: "Ещё", w3Title: "Используй свои слова!", w3Text: "Доведи Пипа до флага и поздоровайся." });
addStrings("en", { tapBuild: "Tap the pieces to fill the boxes.", tapFix: "Almost! Change the red piece.", typeMyself: "Type it myself", tapPieces: "Tap the pieces", gapN: "Empty box {n}" });
addStrings("hi", { tapBuild: "डिब्बे भरने के लिए टुकड़ों को दबाओ।", tapFix: "लगभग हो गया! लाल टुकड़ा बदलो।", typeMyself: "खुद लिखो", tapPieces: "टुकड़े दबाओ", gapN: "खाली डिब्बा {n}" });
addStrings("hn", { tapBuild: "Dibbe bharne ke liye tukdon ko dabao.", tapFix: "Lagbhag ho gaya! Laal tukda badlo.", typeMyself: "Khud likho", tapPieces: "Tukde dabao", gapN: "Khaali dibba {n}" });
addStrings("zh", { tapBuild: "点一点积木，把空格填满。", tapFix: "就差一点！换掉红色的那块。", typeMyself: "自己打字", tapPieces: "点积木", gapN: "空格 {n}" });
addStrings("es", { tapBuild: "Toca las piezas para llenar los huecos.", tapFix: "¡Casi! Cambia la pieza roja.", typeMyself: "Escribirlo yo", tapPieces: "Tocar piezas", gapN: "Hueco {n}" });
addStrings("fr", { tapBuild: "Touche les pièces pour remplir les cases.", tapFix: "Presque ! Change la pièce rouge.", typeMyself: "L’écrire moi-même", tapPieces: "Toucher les pièces", gapN: "Case {n}" });
addStrings("ar", { tapBuild: "المس القطع لملء المربعات.", tapFix: "أوشكت! غيّر القطعة الحمراء.", typeMyself: "أكتبه بنفسي", tapPieces: "المس القطع", gapN: "مربع فارغ {n}" });
addStrings("ru", { tapBuild: "Нажимай на кусочки, чтобы заполнить клетки.", tapFix: "Почти! Замени красный кусочек.", typeMyself: "Напечатать самому", tapPieces: "Нажимать кусочки", gapN: "Пустая клетка {n}" });
addStrings("en", { startAgain: "Start again" });
addStrings("hi", { startAgain: "फिर से" });
addStrings("hn", { startAgain: "Phir se" });
addStrings("zh", { startAgain: "重新开始" });
addStrings("es", { startAgain: "Empezar de nuevo" });
addStrings("fr", { startAgain: "Recommencer" });
addStrings("ar", { startAgain: "من البداية" });
addStrings("ru", { startAgain: "Сначала" });
