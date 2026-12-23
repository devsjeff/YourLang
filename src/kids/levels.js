// The levels a child plays, in worlds of ten: the first eleven worlds here, five more in levels_more.js.
//
// Every level is real Python. The child taps pieces, the pieces become lines of Python, and the
// interpreter in src/engine runs them. One new idea per world, one small step per level:
//
//   1  tap a word, Pip does it        7  boxes with names (variables)
//   2  make a plan (a program)        8  if / else
//   3  print() with animal sounds     9  lists
//   4  print() with any words        10  def (your own words)
//   5  for i in range(n)             11  typing real code
//   6  numbers, + and -
//
// Text is a pair: [English, Hindi]. Keep it short: it is read aloud to a child.
//
// Map letters:  P Pip   . floor   F friend   # rock   ~ water   * star   a apple

import { MORE_WORLDS } from "./levels_more.js";
import { LOOP, c, did, fill, nums, pic, plan, said, str, tap, times, type } from "./make.js";

// ---------------------------------------------------------------- the pieces a child taps
export const PIECES = {
  right: { code: "right()", art: "right", name: ["Right", "दाएँ"] },
  left: { code: "left()", art: "left", name: ["Left", "बाएँ"] },
  up: { code: "up()", art: "up", name: ["Up", "ऊपर"] },
  down: { code: "down()", art: "down", name: ["Down", "नीचे"] },
  jump: { code: "jump()", emoji: "🦘", name: ["Jump", "कूदो"] },
  clap: { code: "clap()", emoji: "👏", name: ["Clap", "ताली"] },
  spin: { code: "spin()", emoji: "🌀", name: ["Spin", "घूमो"] },
  hello: { code: 'print("hello")', emoji: "👋", name: ["Say hello", "हेलो बोलो"] },
  two: { code: "print(2)", emoji: "✌️", name: ["Say 2", "2 बोलो"] },
  three: { code: "print(3)", emoji: "🤟", name: ["Say 3", "3 बोलो"] },
  four: { code: "print(4)", emoji: "🖖", name: ["Say 4", "4 बोलो"] },
  stair: { code: "stair()", emoji: "🪜", name: ["Stair", "सीढ़ी"] },
  moo: { code: 'print("moo")', animal: "cow", name: ["Cow", "गाय"] },
  woof: { code: 'print("woof")', animal: "dog", name: ["Dog", "कुत्ता"] },
  meow: { code: 'print("meow")', animal: "cat", name: ["Cat", "बिल्ली"] },
  quack: { code: 'print("quack")', animal: "duck", name: ["Duck", "बत्तख"] },
  baa: { code: 'print("baa")', animal: "sheep", name: ["Sheep", "भेड़"] },
  ribbit: { code: 'print("ribbit")', animal: "frog", name: ["Frog", "मेंढक"] },
  fd: { code: "forward(100)", emoji: "✏️", name: ["Forward", "आगे"] },
  rt: { code: "turn_right(90)", emoji: "↪️", name: ["Turn", "मुड़ो"] },
};

// ---------------------------------------------------------------- the first eleven worlds
const FIRST_WORLDS = [
  {
    id: "beach", icon: "🏖️", sky: "#8fdcff", ground: "#ffe3a3", name: ["Pip's Beach", "पिप का बीच"],
    idea: ["Tell Pip what to do", "पिप को बताओ क्या करना है"],
    levels: [
      tap(["P*"], ["right"], ["right"],
        ["I am Pip. I move only when you tell me. Tap the arrow!", "मैं पिप हूँ। तुम बोलोगे तभी मैं चलूँगा। तीर दबाओ!"], { hand: true }),
      tap(["P..*"], ["right"], times(3, "right"),
        ["The star is far. Tap, tap, tap!", "तारा दूर है। दबाओ, दबाओ, दबाओ!"], { hand: true }),
      tap(["*", ".", "P"], ["up", "right"], ["up", "up"],
        ["Now the star is up. Take me up!", "अब तारा ऊपर है। मुझे ऊपर ले चलो!"], {
          hand: true, note: ["You told me, and I did it. That is CODING!", "तुमने बताया और मैंने किया। यही कोडिंग है!"] }),
      tap(["P..", "..*"], ["right", "down"], ["right", "right", "down"],
        ["Go to the star!", "तारे तक जाओ!"]),
      tap(null, ["jump"], ["jump"],
        ["I can jump! Tap Jump.", "मैं कूद सकता हूँ! कूदो दबाओ।"], { hand: true, goal: did("jump") }),
      tap(null, ["jump", "clap"], ["jump", "clap"],
        ["First jump. Then clap.", "पहले कूदो। फिर ताली।"], {
          goal: did("jump", "clap"), note: ["First this, then that. The order matters!", "पहले ये, फिर वो। क्रम ज़रूरी है!"] }),
      tap(["P#*", "..."], ["right", "down", "up"], ["down", "right", "right", "up"],
        ["A rock! Go around it.", "पत्थर है! घूम कर जाओ।"]),
      tap(["*.P.*"], ["left", "right"], ["left", "left", "right", "right", "right", "right"],
        ["Get both stars!", "दोनों तारे लो!"]),
      tap(["P.~", "~..", "~~*"], ["right", "down", "left", "up"], ["right", "down", "right", "down"],
        ["Do not fall in the water!", "पानी में मत गिरना!"]),
      tap(["..#F", "P..."], ["right", "up", "left", "down"], ["right", "right", "right", "up"],
        ["Go and meet the turtle!", "कछुए से मिलने चलो!"], {
          friend: "🐢", note: ["My words are called PYTHON. right() is Python!", "मेरे शब्दों का नाम पाइथन है। right() पाइथन है!"] }),
    ],
  },
  {
    id: "jungle", icon: "🌴", sky: "#b8ecc1", ground: "#d7f2a6", name: ["Jungle Plans", "जंगल की योजना"],
    idea: ["Make a plan, then press GO", "पहले योजना, फिर GO"],
    teach: {
      icon: "🗺️", code: "right()\nright()", word: "right()", demo: { map: ["P.."] },
      say: ["Now we make a PLAN. Put the arrows in a row. Then press GO. I do them one by one.", "अब हम योजना बनाएँगे। तीर एक के बाद एक रखो। फिर GO दबाओ। मैं एक-एक करके करूँगा।"],
    },
    levels: [
      plan(["P.*"], ["right"], ["right", "right"],
        ["Put two arrows. Then press GO!", "दो तीर रखो। फिर GO दबाओ!"], { hand: true }),
      plan(["P...*"], ["right"], times(4, "right"),
        ["Make a long plan!", "लंबी योजना बनाओ!"]),
      plan(["..*", "P.."], ["up", "right"], ["up", "right", "right"],
        ["Plan the way to the star.", "तारे तक का रास्ता बनाओ।"]),
      plan(["P..", "..#", "..*"], ["down", "right"], ["down", "down", "right", "right"],
        ["Look for the rock. Then plan.", "पत्थर देखो। फिर योजना बनाओ।"]),
      plan(["P..*"], ["right", "left"], ["right", "right", "right"],
        ["Oh, a bug! One arrow is wrong. Tap it to take it out.", "अरे, एक गलती है! गलत तीर पर दबाकर उसे हटाओ।"], {
          bug: ["right", "left", "right"], hand: true, note: ["You fixed a bug. Real coders do that!", "तुमने गलती ठीक की। असली कोडर यही करते हैं!"] }),
      plan(["*..", "P.*"], ["up", "right", "down"], ["up", "right", "right", "down"],
        ["Pick up two stars.", "दो तारे उठाओ।"]),
      plan(["P.F"], ["right", "clap"], ["right", "right", "clap"],
        ["Walk to your friend. Then clap!", "दोस्त के पास जाओ। फिर ताली!"], { friend: "🐵", goal: did("clap") }),
      plan(["P..", "..*"], ["right", "up", "down"], ["right", "right", "down"],
        ["A bug again! Find the wrong arrow.", "फिर एक गलती! गलत तीर ढूँढो।"], { bug: ["right", "up", "down"] }),
      plan(["...F", ".##.", "P..."], ["up", "right", "down"], ["up", "up", "right", "right", "right"],
        ["Go around the rocks to the frog.", "पत्थरों से बचकर मेंढक के पास जाओ।"], { friend: "🐸" }),
      plan(["..*", ".#.", "P.F"], ["up", "right", "down"], ["up", "up", "right", "right", "down", "down"],
        ["Get the star, then visit the lion.", "पहले तारा लो, फिर शेर से मिलो।"], {
          friend: "🦁", note: ["A plan for a computer is called a PROGRAM.", "कंप्यूटर की योजना को प्रोग्राम कहते हैं।"] }),
    ],
  },
  {
    id: "friends", icon: "🐮", sky: "#bfe8ff", ground: "#a8dd72", name: ["Animal Friends", "जानवर दोस्त"],
    idea: ["print() says it out loud", "print() ज़ोर से बोलता है"],
    teach: {
      icon: "🐮", code: 'print("moo")', word: "print()", demo: { friend: "🐮" },
      parts: [
        ["print", "📣", ["say it out loud", "ज़ोर से बोलो"]],
        ['"moo"', "💬", ["the sound to say", "जो आवाज़ बोलनी है"]],
      ],
      say: ["Animals talk! In Python, print means: say it. The sound goes inside the marks.", "जानवर बोलते हैं! पाइथन में print का मतलब है: बोलो। आवाज़ निशानों के अंदर रहती है।"],
    },
    levels: [
      tap(null, ["moo"], ["moo"],
        ["Tap the cow. Listen!", "गाय को दबाओ। सुनो!"], {
          friends: ["cow"], hand: true, goal: said("moo"), note: ["print means: say it!", "print का मतलब: बोलो!"] }),
      tap(null, ["moo", "woof"], ["woof"],
        ["Now make the dog talk.", "अब कुत्ते से बुलवाओ।"], { friends: ["cow", "dog"], hand: true, goal: said("woof") }),
      tap(null, ["meow", "quack", "moo"], ["meow", "quack"],
        ["First the cat. Then the duck.", "पहले बिल्ली। फिर बत्तख।"], { friends: ["cat", "duck", "cow"], goal: said("meow", "quack") }),
      plan(null, ["moo", "quack"], ["moo", "moo"],
        ["Make the cow talk two times. Press GO!", "गाय से दो बार बुलवाओ। GO दबाओ!"], { friends: ["cow", "duck"], hand: true, goal: said("moo", "moo") }),
      plan(null, ["baa", "ribbit"], ["baa", "baa", "ribbit"],
        ["Sheep, sheep, then frog.", "भेड़, भेड़, फिर मेंढक।"], { friends: ["sheep", "frog"], goal: said("baa", "baa", "ribbit") }),
      fill(['print("?")'], [[c("woof", "🐶"), c("moo", "🐮"), c("meow", "🐱")]], ["moo"],
        ["Which word does the cow say?", "गाय कौन सा शब्द बोलती है?"], { friends: ["cow"], goal: said("moo") }),
      fill(['print("?")'], [[c("tweet", "🐦"), c("oink", "🐷"), c("roar", "🦁")]], ["roar"],
        ["Make the lion roar.", "शेर से दहाड़ लगवाओ।"], { friends: ["lion"], goal: said("roar") }),
      fill(['print("?")', 'print("?")'], [[c("oink", "🐷"), c("quack", "🦆")], [c("quack", "🦆"), c("oink", "🐷")]], ["oink", "quack"],
        ["First the pig. Then the duck.", "पहले सूअर। फिर बत्तख।"], { friends: ["pig", "duck"], goal: said("oink", "quack") }),
      fill(["print(?)"], [[str("baa", "🐑"), str("tweet", "🐦")]], ['"tweet"'],
        ["The bird sings. Give me its word.", "चिड़िया गाती है। उसका शब्द दो।"], { friends: ["bird"], goal: said("tweet") }),
      plan(null, ["moo", "woof", "quack"], ["moo", "woof", "quack"],
        ["Listen to the song. Then make it.", "गाना सुनो। फिर वैसा ही बनाओ।"], {
          friends: ["cow", "dog", "duck"], song: true, goal: said("moo", "woof", "quack"),
          note: ["Three lines of Python! You are a coder!", "पाइथन की तीन लाइनें! तुम कोडर हो!"] }),
    ],
  },
  {
    id: "town", icon: "🎤", sky: "#ffd6e8", ground: "#ffe9b8", name: ["Talking Town", "बोलता शहर"],
    idea: ["print() can say any words", "print() कोई भी शब्द बोलता है"],
    teach: {
      icon: "💬", code: 'print("hi")', word: '"hi"',
      say: ["You know print! It can say any words. Keep them inside the quotes.", "तुम print जानते हो! ये कोई भी शब्द बोल सकता है। शब्द निशानों के अंदर रखो।"],
    },
    levels: [
      fill(["print(?)"], [[str("hi", "👋")]], ['"hi"'],
        ["Tap the word. Then press GO. I will say it!", "शब्द दबाओ। फिर GO। मैं बोलूँगा!"], { friend: "🐱", goal: said("hi"), hand: true }),
      fill(["print(?)"], [[str("hi", "👋"), str("bye", "🙋")]], ['"bye"'],
        ["The cat is going home. Say bye!", "बिल्ली घर जा रही है। bye बोलो!"], { friend: "🐱", goal: said("bye") }),
      fill(["print(?)"], [[str("cat", "🐱"), str("dog", "🐶"), str("cow", "🐮")]], ['"dog"'],
        ["Who is this? Make me say it.", "ये कौन है? मुझसे बुलवाओ।"], { friend: "🐶", goal: said("dog") }),
      fill(["print(?)"], [[str("meow", "🐱"), str("moo", "🐮"), str("woof", "🐶")]], ['"moo"'],
        ["What does the cow say?", "गाय क्या बोलती है?"], { friend: "🐮", goal: said("moo") }),
      fill(["print(?)", "print(?)"], [[str("bye", "🙋"), str("hi", "👋")], [str("bye", "🙋"), str("hi", "👋")]], ['"hi"', '"bye"'],
        ["Say hi first. Then say bye.", "पहले hi बोलो। फिर bye।"], { friend: "🐰", goal: said("hi", "bye") }),
      fill(["print(?)"], [[pic("🍎"), pic("🍌"), pic("🍇")]], ['"🍌"'],
        ["The monkey wants a banana.", "बंदर को केला चाहिए।"], { friend: "🐵", want: "🍌", goal: said("🍌") }),
      fill(["print(?)"], [[str("blue", "🔵"), str("red", "🔴"), str("green", "🟢")]], ['"red"'],
        ["What color is the balloon?", "गुब्बारा किस रंग का है?"], { friend: "🎈", goal: said("red") }),
      fill(["print(?)"], [[c("cat", "🐱"), str("cat", "🐱")]], ['"cat"'],
        ["Words need a hug of quotes. Which one has the hug?", "शब्दों को दोनों तरफ़ निशान चाहिए। किसमें हैं?"], {
          friend: "🐱", goal: said("cat"), note: ["Words always go inside quotes.", "शब्द हमेशा निशानों के अंदर रहते हैं।"] }),
      fill(["print(?)", "print(?)", "print(?)"],
        [[str("sun", "☀️"), str("rain", "🌧️"), str("rainbow", "🌈")], [str("rain", "🌧️"), str("rainbow", "🌈"), str("sun", "☀️")], [str("rainbow", "🌈"), str("sun", "☀️"), str("rain", "🌧️")]],
        ['"rain"', '"sun"', '"rainbow"'],
        ["Tell the story. Rain, then sun, then rainbow.", "कहानी सुनाओ। बारिश, फिर धूप, फिर इंद्रधनुष।"], { items: "🌧️ ➜ ☀️ ➜ 🌈", goal: said("rain", "sun", "rainbow") }),
      plan(["P..F"], ["right", "hello"], ["right", "right", "right", "hello"],
        ["Walk to Grandma. Then say hello!", "दादी के पास जाओ। फिर hello बोलो!"], {
          friend: "👵", goal: said("hello"), note: ["print() is a real Python word. You used it!", "print() असली पाइथन शब्द है। तुमने इस्तेमाल किया!"] }),
    ],
  },
  {
    id: "fair", icon: "🎡", sky: "#cdd9ff", ground: "#ffd9a8", name: ["Fun Fair", "मज़े का मेला"],
    idea: ["Say it once, Pip repeats it", "एक बार बोलो, पिप बार-बार करे"],
    teach: {
      icon: "🔁", code: "for i in range(3):\n    clap()", word: "for",
      say: ["Tap, tap, tap is slow. Say REPEAT! range 3 means three times.", "बार-बार दबाना धीमा है। दोहराओ! range 3 मतलब तीन बार।"],
    },
    levels: [
      fill(LOOP(["    right()"]), [nums(2, 3, 4)], ["3"],
        ["How many steps to the star? Pick the number.", "तारे तक कितने कदम? गिनती चुनो।"], { map: ["P..*"], hand: true }),
      fill(LOOP(["    right()"]), [nums(3, 4, 5)], ["5"],
        ["A long walk. Count the steps!", "लंबा रास्ता। कदम गिनो!"], { map: ["P....*"] }),
      fill(LOOP(["    clap()"]), [nums(2, 3, 4)], ["3"],
        ["Clap three times.", "तीन बार ताली बजाओ।"], { items: "👏👏👏", goal: did(...times(3, "clap")) }),
      fill(LOOP(["    jump()"]), [nums(2, 3, 4)], ["4"],
        ["Jump four times.", "चार बार कूदो।"], { items: "🦘🦘🦘🦘", goal: did(...times(4, "jump")) }),
      fill(["for i in range(3):", "    ?"], [[c("right()", "➡️"), c("up()", "⬆️"), c("down()", "⬇️")]], ["up()"],
        ["Which word should I repeat?", "कौन सा शब्द दोहराऊँ?"], { map: ["*", ".", ".", "P"] }),
      fill(LOOP(['    print("la")']), [nums(2, 3, 4)], ["3"],
        ["Sing la, la, la. Three times.", "ला, ला, ला गाओ। तीन बार।"], { friend: "🎵", goal: said("la", "la", "la") }),
      fill(LOOP(["    ?"]), [nums(3, 4, 5), [c("left()", "⬅️"), c("right()", "➡️")]], ["4", "right()"],
        ["Get all the stars.", "सारे तारे लो।"], { map: ["P****"] }),
      fill(LOOP(["    up()", "    ?"]), [nums(2, 3, 4), [c("left()", "⬅️"), c("right()", "➡️")]], ["3", "right()"],
        ["Climb the stairs!", "सीढ़ियाँ चढ़ो!"], { map: ["...*", "..*.", ".*..", "P..."] }),
      fill(["for i in range(?):", "    right()", "for i in range(?):", "    up()"], [nums(2, 3, 4), nums(2, 3, 4)], ["3", "2"],
        ["First go right, then go up.", "पहले दाएँ, फिर ऊपर।"], { map: ["...F", "....", "P..."], friend: "🐘" }),
      fill(LOOP(["    jump()", '    print("🎉")']), [nums(2, 3, 4)], ["3"],
        ["Party time! Jump and cheer three times.", "पार्टी! तीन बार कूदो और जश्न मनाओ।"], {
          items: "🎉🎉🎉", goal: { ...did(...times(3, "jump")), ...said("🎉", "🎉", "🎉") },
          note: ["for means: do it again and again.", "for का मतलब: बार-बार करो।"] }),
    ],
  },
  {
    id: "farm", icon: "🍎", sky: "#bfe9ff", ground: "#c9ee9a", name: ["Apple Farm", "सेब का बाग"],
    idea: ["Pip can count", "पिप गिन सकता है"],
    teach: {
      icon: "🔢", code: "print(2 + 1)", word: "2 + 1", demo: { items: "🍎🍎 🍎" },
      say: ["I can count! Numbers do not need quotes. Plus puts together.", "मैं गिन सकता हूँ! नंबर को निशान नहीं चाहिए। प्लस जोड़ता है।"],
    },
    levels: [
      fill(["print(?)"], [nums(2, 3, 4)], ["3"],
        ["Count the apples.", "सेब गिनो।"], { items: "🍎🍎🍎", goal: said(3), hand: true }),
      fill(["print(?)"], [nums(4, 5, 6)], ["5"],
        ["How many ducks?", "कितनी बत्तखें?"], { items: "🦆🦆🦆🦆🦆", goal: said(5) }),
      fill(["print(2 + ?)"], [nums(1, 2, 3)], ["1"],
        ["Two apples and one more.", "दो सेब और एक और।"], { items: "🍎🍎 ➕ 🍎", goal: said(3) }),
      fill(["print(? + ?)"], [nums(3, 4), nums(2, 3)], ["3", "2"],
        ["Put the fish together.", "मछलियाँ जोड़ो।"], { items: "🐟🐟🐟 ➕ 🐟🐟", goal: said(5) }),
      fill(["print(5 - ?)"], [nums(1, 2, 3)], ["2"],
        ["Five balloons. Two go pop! How many now?", "पाँच गुब्बारे। दो फूट गए! अब कितने?"], { items: "🎈🎈🎈💥💥", goal: said(3) }),
      fill(["print(4 ? 1)"], [[c("-", "➖"), c("+", "➕")]], ["+"],
        ["One more cookie comes. Pick the sign.", "एक और बिस्किट आया। निशान चुनो।"], { items: "🍪🍪🍪🍪 ⬅️ 🍪", goal: said(5) }),
      fill(["print(4 ? 1)"], [[c("+", "➕"), c("-", "➖")]], ["-"],
        ["I ate one cookie. Pick the sign.", "मैंने एक बिस्किट खा लिया। निशान चुनो।"], { items: "🍪🍪🍪 😋", goal: said(3) }),
      fill(LOOP(['    print("🍎")']), [nums(2, 3, 4)], ["3"],
        ["The horse wants three apples.", "घोड़े को तीन सेब चाहिए।"], { friend: "🐴", want: "🍎🍎🍎", goal: said("🍎", "🍎", "🍎") }),
      fill(LOOP(["    print(i + 1)"]), [nums(2, 3, 4)], ["3"],
        ["Make me count: one, two, three.", "मुझसे गिनवाओ: एक, दो, तीन।"], { items: "1️⃣ 2️⃣ 3️⃣", goal: said(1, 2, 3) }),
      plan(["Paaa"], ["right", "two", "three", "four"], ["right", "right", "right", "three"],
        ["Pick all the apples. Then say how many.", "सारे सेब उठाओ। फिर बताओ कितने।"], {
          goal: said(3), note: ["Computers are very good at counting.", "कंप्यूटर गिनने में बहुत तेज़ होता है।"] }),
    ],
  },
  {
    id: "toys", icon: "🧸", sky: "#e6d6ff", ground: "#ffd9c2", name: ["Toy Room", "खिलौना घर"],
    idea: ["A box with a name", "नाम वाला डिब्बा"],
    teach: {
      icon: "📦", code: 'toy = "🧸"\nprint(toy)', word: "toy =",
      say: ["A box keeps a thing. Give the box a name. Say the name to get the thing.", "डिब्बा चीज़ संभाल कर रखता है। डिब्बे को नाम दो। नाम बोलो, चीज़ मिल जाएगी।"],
    },
    levels: [
      fill(["toy = ?", "print(toy)"], [[pic("🚗"), pic("🧸"), pic("⚽")]], ['"🧸"'],
        ["Put the teddy in the toy box.", "टेडी को toy डिब्बे में रखो।"], { goal: said("🧸"), hand: true }),
      fill(["pet = ?", "print(pet)"], [[pic("🐶"), pic("🐰"), pic("🐱")]], ['"🐱"'],
        ["The girl wants her cat.", "लड़की को अपनी बिल्ली चाहिए।"], { friend: "👧", want: "🐱", goal: said("🐱") }),
      fill(['snack = "🍪"', "print(?)"], [[str("snack", "🔤"), c("snack", "📦")]], ["snack"],
        ["Open the box. Show the cookie!", "डिब्बा खोलो। बिस्किट दिखाओ!"], { goal: said("🍪") }),
      fill(["age = ?", "print(age)"], [nums(4, 5, 6, 7)], ["5"],
        ["How old are you? Put your number in the box.", "तुम कितने साल के हो? अपना नंबर डिब्बे में रखो।"], { goal: { saidAny: true }, many: true }),
      fill(['ball = "🔴"', "ball = ?", "print(ball)"], [[pic("🟢"), pic("🔵"), pic("🔴")]], ['"🔵"'],
        ["A box can change. I want the blue ball.", "डिब्बा बदल सकता है। मुझे नीली गेंद चाहिए।"], { want: "🔵", friend: "🐼", goal: said("🔵") }),
      fill(['red = "🍎"', 'yellow = "🍌"', "print(?)"], [[c("red", "📕"), c("yellow", "📒")]], ["yellow"],
        ["Which box has the banana?", "केला किस डिब्बे में है?"], { friend: "🐵", want: "🍌", goal: said("🍌") }),
      fill(["stars = 2", "stars = stars + ?", "print(stars)"], [nums(1, 2, 3)], ["1"],
        ["You found one more star.", "तुम्हें एक और तारा मिला।"], { items: "⭐⭐ ➕ ⭐", goal: said(3) }),
      fill(["cookies = 5", "cookies = cookies - ?", "print(cookies)"], [nums(1, 2, 3)], ["2"],
        ["You ate two cookies. How many are left?", "तुमने दो बिस्किट खाए। कितने बचे?"], { items: "🍪🍪🍪 😋😋", goal: said(3) }),
      fill(["steps = ?", "for i in range(steps):", "    right()"], [nums(3, 4, 5)], ["4"],
        ["Put the number of steps in the box.", "कदमों की गिनती डिब्बे में रखो।"], { map: ["P...*"] }),
      fill(["friend = ?", "times = ?", "for i in range(times):", '    print("hi " + friend)'], [[str("Sam", "👦"), str("Mia", "👧")], nums(2, 3)], ['"Mia"', "2"],
        ["Say hi to Mia two times.", "Mia को दो बार hi बोलो।"], {
          friend: "👧", goal: said("hi Mia", "hi Mia"), note: ["A box with a name is called a VARIABLE.", "नाम वाले डिब्बे को वेरिएबल कहते हैं।"] }),
    ],
  },
  {
    id: "hill", icon: "🌦️", sky: "#c4d6ee", ground: "#bfe6b0", name: ["Rainy Hill", "बारिश वाली पहाड़ी"],
    idea: ["If this, do that", "अगर ये, तो वो"],
    teach: {
      icon: "🤔", code: 'if weather == "rain":\n    print("☂️")', word: "if", demo: { weather: "rain", before: 'weather = "rain"' },
      say: ["IF it rains, take the umbrella. I can choose! Two equal signs ask: is it the same?", "अगर बारिश हो, तो छाता लो। मैं चुन सकता हूँ! दो बराबर के निशान पूछते हैं: क्या ये वही है?"],
    },
    levels: [
      fill(['weather = "rain"', 'if weather == "rain":', "    print(?)"], [[pic("🕶️"), pic("☂️")]], ['"☂️"'],
        ["It is raining. What do we need?", "बारिश हो रही है। क्या चाहिए?"], { weather: "rain", goal: said("☂️"), hand: true }),
      fill(['weather = "sun"', 'if weather == "sun":', "    print(?)"], [[pic("☂️"), pic("🧤"), pic("🕶️")]], ['"🕶️"'],
        ["The sun is bright. What do we wear?", "धूप तेज़ है। क्या पहनें?"], { weather: "sun", goal: said("🕶️") }),
      fill(['weather = "snow"', "if weather == ?:", '    print("🧤")'], [[str("sun", "☀️"), str("snow", "❄️"), str("rain", "🌧️")]], ['"snow"'],
        ["It is snowing. Finish the IF so I wear gloves.", "बर्फ़ गिर रही है। if पूरा करो ताकि मैं दस्ताने पहनूँ।"], { weather: "snow", goal: said("🧤") }),
      fill(['light = "red"', 'if light == "green":', '    print("go")', "else:", "    print(?)"], [[str("go", "🏃"), str("stop", "✋")]], ['"stop"'],
        ["The light is red. else means: if not.", "बत्ती लाल है। else मतलब: नहीं तो।"], { friend: "🚦", goal: said("stop") }),
      fill(['light = "green"', 'if light == "green":', "    ?", "else:", '    print("stop")'], [[c('print("stop")', "✋"), c("right()", "➡️"), c("left()", "⬅️")]], ["right()"],
        ["The light is green. What should I do?", "बत्ती हरी है। मैं क्या करूँ?"], { map: ["PF"], friend: "🚦" }),
      fill(['animal = "dog"', 'if animal == "dog":', "    print(?)", "else:", '    print("🐟")'], [[pic("🐟"), pic("🦴")]], ['"🦴"'],
        ["Feed the dog.", "कुत्ते को खाना दो।"], { friend: "🐶", goal: said("🦴") }),
      fill(['animal = "cat"', 'if animal == "dog":', '    print("🦴")', "else:", "    print(?)"], [[pic("🦴"), pic("🐟")]], ['"🐟"'],
        ["It is not a dog. Feed the cat.", "ये कुत्ता नहीं है। बिल्ली को खाना दो।"], { friend: "🐱", goal: said("🐟") }),
      fill(["apples = 3", "if apples == ?:", '    print("yay")'], [nums(2, 3, 4)], ["3"],
        ["Make me say yay. Count the apples!", "मुझसे yay बुलवाओ। सेब गिनो!"], { items: "🍎🍎🍎", goal: said("yay") }),
      fill(["coins = ?", "if coins > 2:", '    print("🍦")', "else:", '    print("🥕")'], [nums(1, 2, 3)], ["3"],
        ["Ice cream needs more than 2 coins.", "आइसक्रीम के लिए 2 से ज़्यादा सिक्के चाहिए।"], { want: "🍦", friend: "👦", goal: said("🍦") }),
      fill(["light = ?", 'if light == "green":', "    for i in range(?):", "        right()"], [[str("red", "🔴"), str("green", "🟢")], nums(2, 3, 4)], ['"green"', "3"],
        ["Turn on the green light. Then drive to the panda.", "हरी बत्ती जलाओ। फिर पांडा तक जाओ।"], {
          map: ["P..F"], friend: "🐼", note: ["if lets the computer choose.", "if से कंप्यूटर खुद चुनता है।"] }),
    ],
  },
  {
    id: "train", icon: "🚂", sky: "#ffe0b0", ground: "#d9c7a5", name: ["Animal Train", "जानवरों की रेल"],
    idea: ["A list holds many things", "लिस्ट में बहुत सी चीज़ें"],
    teach: {
      icon: "🚃", code: 'train = ["🐶", "🐱"]', word: "[ ]",
      say: ["A train carries many friends, one after another. In Python it is called a list.", "रेल में बहुत दोस्त बैठते हैं, एक के पीछे एक। पाइथन में इसे लिस्ट कहते हैं।"],
    },
    levels: [
      fill(['train = ["🐶", "🐱", ?]', "for animal in train:", "    print(animal)"], [[pic("🐰"), pic("🐸")]], ['"🐸"'],
        ["The frog wants a ride!", "मेंढक को भी रेल में बैठना है!"], { want: "🚂", friend: "🐸", goal: said("🐶", "🐱", "🐸"), hand: true }),
      fill(['train = ["🐶", "🐱", "🐸"]', "print(train[?])"], [nums(0, 1, 2)], ["0"],
        ["Who is first? Python counts from zero!", "पहले कौन है? पाइथन शून्य से गिनता है!"], { items: "0️⃣ 1️⃣ 2️⃣", goal: said("🐶") }),
      fill(['train = ["🐶", "🐱", "🐸"]', "print(train[?])"], [nums(0, 1, 2)], ["2"],
        ["Call the frog. Count: zero, one, two.", "मेंढक को बुलाओ। गिनो: शून्य, एक, दो।"], { items: "0️⃣ 1️⃣ 2️⃣", goal: said("🐸") }),
      fill(['basket = ["🍎", "🍌", "🍇"]', "print(len(?))"], [[str("basket", "🔤"), c("basket", "🧺")]], ["basket"],
        ["How many fruits? len counts them.", "कितने फल हैं? len गिनता है।"], { goal: said(3) }),
      fill(['train = ["🐶", "🐱"]', "for animal in ?:", "    print(animal)"], [[str("train", "🔤"), c("train", "🚂")]], ["train"],
        ["Call everyone on the train.", "रेल के सब दोस्तों को बुलाओ।"], { goal: said("🐶", "🐱") }),
      fill(['basket = ["🍎", "🍌", "🍇"]', "for fruit in basket:", "    print(?)"], [[str("fruit", "🔤"), c("fruit", "🍓")]], ["fruit"],
        ["Show every fruit in the basket.", "टोकरी का हर फल दिखाओ।"], { goal: said("🍎", "🍌", "🍇") }),
      fill(['train = ["🐶"]', "train.append(?)", "for animal in train:", "    print(animal)"], [[pic("🐼"), pic("🐰")]], ['"🐰"'],
        ["The rabbit hops on. append adds one.", "खरगोश चढ़ रहा है। append एक और जोड़ता है।"], { friend: "🐰", want: "🚂", goal: said("🐶", "🐰") }),
      fill(["for number in [1, 2, ?]:", "    print(number)"], [nums(5, 3, 4)], ["3"],
        ["Count the wagons: one, two, three.", "डिब्बे गिनो: एक, दो, तीन।"], { items: "🚃🚃🚃", goal: said(1, 2, 3) }),
      fill(['balloons = ["🔴", "🔵", "🟢"]', "print(balloons[?])"], [nums(0, 1, 2)], ["1"],
        ["Get the blue balloon.", "नीला गुब्बारा लाओ।"], { want: "🔵", friend: "🐨", goal: said("🔵") }),
      fill(["parade = [?, ?, ?]", "for friend in parade:", "    print(friend)", "    jump()"],
        [[pic("🐶"), pic("🐱"), pic("🐸")], [pic("🐱"), pic("🐸"), pic("🐶")], [pic("🐸"), pic("🐶"), pic("🐱")]], ['"🐸"', '"🐶"', '"🐱"'],
        ["Make the parade: frog, dog, cat.", "परेड बनाओ: मेंढक, कुत्ता, बिल्ली।"], {
          items: "🐸 ➜ 🐶 ➜ 🐱", goal: { ...said("🐸", "🐶", "🐱"), ...did("jump", "jump", "jump") },
          note: ["A list holds many things in order.", "लिस्ट बहुत सी चीज़ें क्रम से रखती है।"] }),
    ],
  },
  {
    id: "magic", icon: "🪄", sky: "#d9ccff", ground: "#b9e4d6", name: ["Magic School", "जादू का स्कूल"],
    idea: ["Teach Pip a new word", "पिप को नया शब्द सिखाओ"],
    teach: {
      icon: "✨", code: "def party():\n    jump()\n    clap()\n\nparty()", word: "def",
      say: ["Now YOU make a new word! def teaches me. Then say the word and I do it all.", "अब तुम नया शब्द बनाओ! def से मुझे सिखाओ। फिर वो शब्द बोलो, मैं सब करूँगा।"],
    },
    levels: [
      fill(["def party():", "    jump()", "    clap()", "", "?"], [[c('"party"', "🔤"), c("party()", "🥳")]], ["party()"],
        ["I learned the word party. Use it!", "मैंने party शब्द सीख लिया। बोलो!"], { goal: did("jump", "clap"), hand: true }),
      fill(["def dance():", "    ?", "    ?", "", "dance()"], [[c("clap()", "👏"), c("spin()", "🌀")], [c("spin()", "🌀"), c("clap()", "👏")]], ["spin()", "clap()"],
        ["Teach me to dance: spin, then clap.", "मुझे नाचना सिखाओ: घूमो, फिर ताली।"], { items: "🌀 ➜ 👏", goal: did("spin", "clap") }),
      fill(["def hop():", "    jump()", "", "hop()", "?"], [[c("clap()", "👏"), c("hop()", "🐇")]], ["hop()"],
        ["Hop two times.", "दो बार फुदको।"], { items: "🐇🐇", goal: did("jump", "jump") }),
      fill(["def go():", "    for i in range(?):", "        right()", "", "go()"], [nums(2, 3, 4)], ["3"],
        ["Teach me the way to the fox.", "लोमड़ी तक का रास्ता सिखाओ।"], { map: ["P..F"], friend: "🦊" }),
      fill(["def ?():", '    print("la la")', "", "?()"], [[c("roar", "🦁"), c("sing", "🎤")], [c("sing", "🎤"), c("roar", "🦁")]], ["sing", "sing"],
        ["Name your magic word. Then say the same name.", "अपने जादुई शब्द का नाम रखो। फिर वही नाम बोलो।"], { goal: said("la la"), many: true }),
      fill(["def hello(name):", '    print("hi " + name)', "", "hello(?)"], [[str("Pip", "🦜"), str("cat", "🐱")]], ['"cat"'],
        ["Say hi to the cat.", "बिल्ली को hi बोलो।"], { friend: "🐱", goal: said("hi cat") }),
      fill(["def feed(food):", '    print("yum " + food)', "", "feed(?)"], [[pic("🍕"), pic("🥕")]], ['"🥕"'],
        ["Feed the rabbit.", "खरगोश को खिलाओ।"], { friend: "🐰", want: "🥕", goal: said("yum 🥕") }),
      fill(["def wave():", '    print("👋")', "", "for i in range(?):", "    wave()"], [nums(2, 3, 4)], ["3"],
        ["Wave three times.", "तीन बार हाथ हिलाओ।"], { items: "👋👋👋", goal: said("👋", "👋", "👋") }),
      plan(["..*", ".*.", "P.."], ["stair"], ["stair", "stair"],
        ["I know the word stair. Use it to climb!", "मुझे stair शब्द आता है। उससे चढ़ो!"], { prelude: ["def stair():", "    up()", "    right()", ""] }),
      fill(["def walk():", "    right()", "    right()", "def climb():", "    up()", "    up()", "?", "?"],
        [[c("climb()", "🧗"), c("walk()", "🚶")], [c("walk()", "🚶"), c("climb()", "🧗")]], ["walk()", "climb()"],
        ["Use your two words to reach the unicorn.", "दोनों शब्दों से यूनिकॉर्न तक पहुँचो।"], {
          map: ["..F", "#..", "P.."], friend: "🦄", note: ["def makes your very own word. That is a FUNCTION.", "def से अपना शब्द बनता है। इसे फ़ंक्शन कहते हैं।"] }),
    ],
  },
  {
    id: "rocket", icon: "🚀", sky: "#2c2a6b", ground: "#7f6bd0", name: ["Rocket Sky", "रॉकेट आकाश"],
    idea: ["Type code like a real coder", "असली कोडर की तरह लिखो"],
    teach: {
      icon: "⌨️", code: "jump()", word: "jump()",
      say: ["Real coders type. You can too! Tap the glowing letter.", "असली कोडर टाइप करते हैं। तुम भी कर सकते हो! चमकता अक्षर दबाओ।"],
    },
    levels: [
      type(["jump()"], ["Type jump. Tap the glowing letters.", "jump लिखो। चमकते अक्षर दबाओ।"], { goal: did("jump"), hand: true }),
      type(["clap()"], ["Type clap.", "clap लिखो।"], { goal: did("clap") }),
      type(['print("hi")'], ["Type it, and I say hi.", "ये लिखो, मैं hi बोलूँगा।"], { friend: "🐱", goal: said("hi") }),
      type(["right()"], ["Type your way to the star.", "लिखकर तारे तक जाओ।"], { map: ["P*"] }),
      type(['print("cat")'], ["Make me say cat.", "मुझसे cat बुलवाओ।"], { friend: "🐱", goal: said("cat") }),
      type(["print(2+3)"], ["Type a sum.", "जोड़ लिखो।"], { items: "🍎🍎 ➕ 🍎🍎🍎", goal: said(5) }),
      type(['toy = "car"', "print(toy)"], ["Make a box. Then open it.", "डिब्बा बनाओ। फिर खोलो।"], { goal: said("car") }),
      type(["for i in range(3):", "    jump()"], ["Type a repeat. Jump three times!", "दोहराव लिखो। तीन बार कूदो!"], { goal: did("jump", "jump", "jump") }),
      plan(["..F", "*..", "P.."], ["up", "right", "hello", "clap"], ["up", "up", "right", "right", "hello"],
        ["Get the star, find the alien, say hello.", "तारा लो, एलियन ढूँढो, hello बोलो।"], { friend: "👽", goal: said("hello") }),
      fill(["for i in range(?):", "    print(3 - i)", "?"], [nums(2, 3, 4), [c('print("stop")', "✋"), c('print("go")', "🚀")]], ["3", 'print("go")'],
        ["Launch the rocket! Three, two, one, go!", "रॉकेट उड़ाओ! तीन, दो, एक, go!"], {
          friend: "🚀", items: "3️⃣ 2️⃣ 1️⃣ 🚀", goal: said(3, 2, 1, "go"), launch: true,
          note: ["You wrote real Python. YOU ARE A CODER!", "तुमने असली पाइथन लिखा। तुम कोडर हो!"] }),
    ],
  },
];

export const WORLDS = [...FIRST_WORLDS, ...MORE_WORLDS];

/** All the levels in order, numbered from 1. */
export const LEVELS = WORLDS.flatMap((world, w) => world.levels.map((level, i) => Object.assign(level, {
  id: w * 10 + i + 1, world: w, spot: i,
  teach: i === 0 ? world.teach : undefined,
})));

export const levelById = (id) => LEVELS[id - 1];

/** The last level of the typing world: the child's first certificate. */
export const CODER_LEVEL = LEVELS.find((l) => l.spot === 9 && WORLDS[l.world].id === "rocket").id;

/** A place to play with no task: every move Pip knows. */
export const PLAYGROUND = {
  id: 0, world: 0, spot: 0, mode: "tap", stage: "grid", free: true,
  map: ["*...*", ".....", "..P..", ".....", "*...*"],
  pieces: ["up", "down", "left", "right", "jump", "clap", "spin", "hello"],
  say: ["Play! Tell me anything.", "खेलो! मुझे कुछ भी बोलो।"],
};

/** One sticker for every level. (The third ten belong to the Animal Friends.) */
export const STICKERS = [..."🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🐤🦆🐑🐐🐓🦃🦢🦩🦚🦜🦔🦥🦅🦉🦇🐺🐗🐴🦄🐝🐛🦋🐌🐞🐜🐢🐍🦎🐙🦑🦐🦀🐡🐠🐟🐬🐳🐋🦈🐊🐅🐆🦓🦍🐘🦏🐪🐫🦒🐃🐂🐄🍎🍌🍇🍓🍉🍒🍑🍍🥝🍅🥕🌽🍕🍔🍟🌭🍿🍩🍪🎂🚗🚕🚌🚑🚒🚜🚲🚂🚁🚀⛵🛸🎈🎁🧸⚽🏀🎸🌈👑🌸🌼🌻🌷🌹🍀🌵🌴🌲🍄🐚🌙🌍🌋🗻🏰🗼🗽🎡🎢🎠🎪🎨🎭🎯🎲🎮🎺🎻🥁🏏🏑🏸🎾🏐🏓🥇🏆🎓📚🔭🔬💎🔮🪁🧩🤖👾🛺🌟"];
