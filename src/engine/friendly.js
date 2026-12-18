// Friendly errors: Python's complaint, said kindly, with the learner's own words.

import { PYTHON_WORDS } from "./words.js";

const RULES = [
  // [type, message pattern or null, key]
  ["SyntaxError", /expected ':'/, "colon"],
  ["SyntaxError", /expected '[)\]}]'|never closed/, "bracket"],
  ["SyntaxError", /unterminated string/, "quote"],
  ["SyntaxError", /invalid character/, "char"],
  ["SyntaxError", /expected an indented block/, "emptyblock"],
  ["SyntaxError", /unexpected indent/, "indent"],
  ["SyntaxError", /unindent does not match/, "unindent"],
  ["SyntaxError", /cannot assign/, "assign"],
  ["SyntaxError", /invalid decimal literal/, "number"],
  ["SyntaxError", null, "syntax"],
  ["NameError", null, "name"],
  ["TypeError", /concatenate|unsupported operand/, "mix"],
  ["TypeError", /not callable/, "call"],
  ["TypeError", /missing \d+ required/, "args"],
  ["TypeError", /positional argument/, "args2"],
  ["TypeError", /not subscriptable|not iterable/, "iter"],
  ["TypeError", null, "kind"],
  ["ValueError", /invalid literal for int|could not convert string to float/, "notnumber"],
  ["ValueError", null, "value"],
  ["ZeroDivisionError", null, "zero"],
  ["IndexError", null, "index"],
  ["KeyError", null, "key"],
  ["AttributeError", null, "attr"],
  ["RecursionError", null, "recursion"],
  ["TimeoutError", null, "timeout"],
  ["OutputLimit", null, "toomuch"],
  ["RuntimeError", /too many strokes/, "strokes"],
  ["AssertionError", null, "assert"],
  ["ImportError", null, "import"],
];

const TEXT = {
  en: {
    colon: ["A colon is missing", "A line that starts a block ({w:if}, {w:for}, {w:while}, {w:def}…) must end with a colon  :"],
    bracket: ["A bracket is still open", "Every ( [ { needs a matching ) ] }. Count them on this line."],
    quote: ["Text is missing its closing quote", "Text must start and end with the same quote mark, like \"hello\"."],
    char: ["There's a character I can't use here", "If this is meant to be text, put it inside quotes."],
    emptyblock: ["This block is empty", "The lines that belong to a block must be moved to the right (press Tab), right under the line that ends with a colon."],
    indent: ["This line is moved too far right", "Move it back so it lines up with the lines around it."],
    unindent: ["The spacing doesn't line up", "The spaces at the start of this line don't match any of the lines above."],
    assign: ["Mixed up = and ==", "Use  =  to store a value and  ==  to compare two values."],
    number: ["A name can't start with a number", "Put a letter first, for example  team1  instead of  1team."],
    syntax: ["I can't understand this line", "Check for a missing bracket, quote, comma or colon, or a misspelled word."],
    name: ["I don't know this name", "Check the spelling. If it's a variable, give it a value before you use it."],
    mix: ["These two things don't fit together", "You may be mixing text and numbers. Turn a number into text with {w:str}( ) or text into a number with {w:int}( )."],
    call: ["This isn't something you can call with ( )", "Only functions can be followed by ( )."],
    args: ["The function needs more values", "Give it every value it asks for inside the ( )."],
    args2: ["Too many values for this function", "Check how many values the function expects inside the ( )."],
    iter: ["This can't be used like a list", "Only lists, text and similar collections can be looped over or indexed with [ ]."],
    kind: ["The wrong kind of value", "Check what kind of value each part is."],
    notnumber: ["That text isn't a number", "{w:int}( ) only works on text that looks like a number, such as \"42\"."],
    value: ["That value doesn't work here", ""],
    zero: ["You can't divide by zero", "Check the number on the right of the / before dividing."],
    index: ["That position doesn't exist", "Positions start at 0, so a list with 3 items has positions 0, 1 and 2."],
    key: ["That name isn't in the dictionary", "Check the spelling of the key, or add it first."],
    attr: ["This thing can't do that", "Check the spelling of the word after the dot."],
    recursion: ["A function kept calling itself", "A function that calls itself needs a case where it stops."],
    timeout: ["The program ran for too long", "Maybe a loop never ends. Check the condition of your {w:while}."],
    toomuch: ["The program printed too much", "Maybe a loop never ends and keeps printing."],
    strokes: ["The picture got too big", "Maybe a loop repeats far more often than you meant."],
    assert: ["A check failed", "The condition after {w:assert} was not true."],
    import: ["That toolbox isn't available here", "You can use: {w:math}, {w:random} and {w:time}."],
    other: ["Something went wrong", ""],
    didyoumean: "Did you mean",
    line: "line",
  },
  hi: {
    colon: ["कोलन : छूट गया", "जो लाइन ब्लॉक शुरू करती है ({w:if}, {w:for}, {w:while}, {w:def}…) उसके अंत में कोलन  :  लगाओ।"],
    bracket: ["कोई ब्रैकेट खुला रह गया", "हर ( [ { का एक ) ] } जोड़ीदार चाहिए। इस लाइन में गिनकर देखो।"],
    quote: ["लिखावट का आख़िरी कोट गायब है", "लिखावट जिस कोट से शुरू हो उसी से ख़त्म होनी चाहिए, जैसे \"नमस्ते\"।"],
    char: ["यहाँ एक अक्षर नहीं चल सकता", "अगर यह लिखावट है तो इसे कोट्स के अंदर रखो।"],
    emptyblock: ["यह ब्लॉक खाली है", "ब्लॉक की लाइनें दाईं ओर खिसकाओ (Tab दबाओ), कोलन वाली लाइन के ठीक नीचे।"],
    indent: ["यह लाइन ज़्यादा दाईं ओर है", "इसे आसपास की लाइनों के बराबर में लाओ।"],
    unindent: ["खाली जगह बराबर नहीं है", "इस लाइन की शुरुआती जगह ऊपर की किसी लाइन से मेल नहीं खाती।"],
    assign: ["= और == में गड़बड़", "मान रखने के लिए  =  और मिलाने के लिए  ==  इस्तेमाल करो।"],
    number: ["नाम अंक से शुरू नहीं हो सकता", "पहले अक्षर रखो, जैसे  team1  न कि  1team।"],
    syntax: ["मुझे यह लाइन समझ नहीं आई", "ब्रैकेट, कोट, कॉमा, कोलन या गलत स्पेलिंग देखो।"],
    name: ["मैं यह नाम नहीं जानता", "स्पेलिंग देखो। अगर यह वेरिएबल है तो इस्तेमाल से पहले उसे कोई मान दो।"],
    mix: ["ये दोनों चीज़ें मेल नहीं खातीं", "शायद तुम लिखावट और संख्या मिला रहे हो। संख्या को लिखावट बनाओ {w:str}( ) से, या उलटा {w:int}( ) से।"],
    call: ["इसे ( ) से नहीं बुला सकते", "सिर्फ़ फ़ंक्शन के बाद ( ) लग सकता है।"],
    args: ["फ़ंक्शन को और मान चाहिए", "( ) के अंदर वे सब मान दो जो वह माँगता है।"],
    args2: ["इस फ़ंक्शन को बहुत ज़्यादा मान मिले", "देखो ( ) के अंदर कितने मान चाहिए।"],
    iter: ["इसे लिस्ट की तरह नहीं चला सकते", "सिर्फ़ लिस्ट, लिखावट जैसी चीज़ों पर लूप या [ ] चलता है।"],
    kind: ["गलत तरह का मान", "देखो हर हिस्सा किस तरह का मान है।"],
    notnumber: ["यह लिखावट संख्या नहीं है", "{w:int}( ) सिर्फ़ ऐसी लिखावट पर चलता है जो संख्या जैसी हो, जैसे \"42\"।"],
    value: ["यह मान यहाँ नहीं चलता", ""],
    zero: ["शून्य से भाग नहीं दे सकते", "भाग देने से पहले / के दाईं ओर की संख्या देखो।"],
    index: ["वह जगह मौजूद नहीं है", "जगह 0 से शुरू होती है, इसलिए 3 चीज़ों की लिस्ट में 0, 1 और 2 होते हैं।"],
    key: ["यह नाम डिक्शनरी में नहीं है", "की की स्पेलिंग देखो, या पहले उसे जोड़ो।"],
    attr: ["यह चीज़ यह नहीं कर सकती", "बिंदु के बाद वाले शब्द की स्पेलिंग देखो।"],
    recursion: ["फ़ंक्शन ख़ुद को बुलाता ही रहा", "जो फ़ंक्शन ख़ुद को बुलाता है उसे रुकने की कोई शर्त चाहिए।"],
    timeout: ["प्रोग्राम बहुत देर चला", "शायद कोई लूप कभी ख़त्म नहीं होता। अपने {w:while} की शर्त देखो।"],
    toomuch: ["प्रोग्राम ने बहुत ज़्यादा छापा", "शायद कोई लूप कभी ख़त्म नहीं होता।"],
    strokes: ["चित्र बहुत बड़ा हो गया", "शायद कोई लूप ज़रूरत से बहुत ज़्यादा बार चल रहा है।"],
    assert: ["जाँच फ़ेल हुई", "{w:assert} के बाद की शर्त सही नहीं थी।"],
    import: ["वह टूलबॉक्स यहाँ नहीं है", "तुम {w:math}, {w:random} और {w:time} इस्तेमाल कर सकते हो।"],
    other: ["कुछ गड़बड़ हो गई", ""],
    didyoumean: "क्या तुम्हारा मतलब था",
    line: "लाइन",
  },
  zh: {
    colon: ["少了冒号", "开始一个代码块的那一行（{w:if}、{w:for}、{w:while}、{w:def}……）末尾要加冒号  :"],
    bracket: ["有个括号没关上", "每个 ( [ { 都要有配对的 ) ] }。数一数这一行。"],
    quote: ["文字少了结尾的引号", "文字要用同一种引号开头和结尾，比如 \"你好\"。"],
    char: ["这里不能用这个字符", "如果这是文字，请放在引号里面。"],
    emptyblock: ["这个代码块是空的", "属于代码块的行要向右缩进（按 Tab），就在带冒号那一行的正下方。"],
    indent: ["这一行缩进太多了", "把它移回去，和周围的行对齐。"],
    unindent: ["缩进对不上", "这一行开头的空格和上面任何一行都对不上。"],
    assign: ["把 = 和 == 弄混了", "用  =  来存值，用  ==  来比较两个值。"],
    number: ["名字不能以数字开头", "先写字母，例如  team1  而不是  1team。"],
    syntax: ["我看不懂这一行", "检查是不是少了括号、引号、逗号、冒号，或者拼错了词。"],
    name: ["我不认识这个名字", "检查拼写。如果是变量，先给它一个值再使用。"],
    mix: ["这两样东西不能放在一起", "可能把文字和数字混在一起了。用 {w:str}( ) 把数字变成文字，用 {w:int}( ) 把文字变成数字。"],
    call: ["这个不能用 ( ) 来调用", "只有函数后面才能跟 ( )。"],
    args: ["函数需要更多的值", "把它要的每个值都放进 ( ) 里。"],
    args2: ["给这个函数的值太多了", "看看 ( ) 里需要几个值。"],
    iter: ["这个不能当列表用", "只有列表、文字这类东西才能循环或用 [ ] 取值。"],
    kind: ["值的种类不对", "检查每一部分是什么种类的值。"],
    notnumber: ["这段文字不是数字", "{w:int}( ) 只能处理看起来像数字的文字，比如 \"42\"。"],
    value: ["这个值在这里不能用", ""],
    zero: ["不能除以零", "做除法之前，先看看 / 右边的数。"],
    index: ["没有那个位置", "位置从 0 开始，所以 3 个东西的列表有 0、1、2 这几个位置。"],
    key: ["字典里没有这个名字", "检查键的拼写，或者先把它加进去。"],
    attr: ["这个东西做不到这件事", "检查点后面那个词的拼写。"],
    recursion: ["函数一直在调用自己", "调用自己的函数需要一个停下来的条件。"],
    timeout: ["程序运行太久了", "也许有个循环永远不会结束。检查你的 {w:while} 条件。"],
    toomuch: ["程序打印得太多了", "也许有个循环永远不会结束，一直在打印。"],
    strokes: ["图画太大了", "也许有个循环重复的次数比你想的多得多。"],
    assert: ["检查没通过", "{w:assert} 后面的条件不成立。"],
    import: ["这里没有那个工具箱", "你可以用 {w:math}、{w:random} 和 {w:time}。"],
    other: ["出了点问题", ""],
    didyoumean: "你是不是想写",
    line: "行",
  },
};

const lev = (a, b) => {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
};
const closest = (word, pool, cutoff = 0.6) => {
  let best = null, score = 0;
  for (const p of new Set(pool)) {
    if (p === word) continue;
    const s = 1 - lev(word, p) / Math.max(word.length, p.length);
    if (s > score) { score = s; best = p; }
  }
  return score >= cutoff ? best : null;
};

const swapWords = (text, profile) => text.replace(/\{w:(\w+)\}/g, (_, py) => profile.reverse[py] || py);
const localise = (message, profile) => message.replace(/(['"])([A-Za-z_]\w*)(['"])/g, (m, a, w, b) => (profile.reverse[w] ? a + profile.reverse[w] + b : m));

function vocabulary(profile) {
  const words = [];
  for (const [py, list] of Object.entries(profile.words)) for (const a of list) if (!a.includes(" ")) words.push(a);
  for (const w of PYTHON_WORDS) if (!(w.py in profile.words)) words.push(w.py);
  return words;
}

/** {type, message, line} (from the runner) -> {title, hint, message, line, suggestion, type} */
export function friendlyError(raw, profile, source, lang) {
  const text = TEXT[lang] || TEXT.en;
  const rule = RULES.find(([type, pattern]) => type === raw.type && (pattern === null || pattern.test(raw.message)));
  const key = rule ? rule[2] : "other";
  const [title, hint] = text[key] || TEXT.en[key] || TEXT.en.other;
  let suggestion = null;
  if (raw.type === "NameError") {
    const m = /name '([^']+)' is not defined/.exec(raw.message);
    if (m) {
      const names = (source.match(/[\p{L}_][\p{L}\p{N}_]*/gu) || []).filter((n) => n !== m[1]);
      suggestion = closest(m[1], [...names, ...vocabulary(profile)]);
    }
  }
  return {
    type: raw.type, line: raw.line || 0, title,
    hint: swapWords(hint, profile),
    message: localise(raw.message, profile),
    suggestion, didYouMean: text.didyoumean, lineWord: text.line,
  };
}
