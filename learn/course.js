export const formats = {
  fill: "Fill in the blank",
  order: "Arrange the lines",
  predict: "Predict the output",
  write: "Write code",
};

const topicTitles = [
  "Python Basics",
  "Variables",
  "Numbers & Math",
  "User Input",
  "Decisions",
  "Loops",
  "Drawing with Code",
  "Lists",
  "Functions",
  "Final Projects",
];

// A puzzle always produces editable Python. The same tests run in either mode.
const gaps = {
  "say-1": ["print", "say", "print", "show"],
  "say-3": ["5 + 3", '"5 + 3"', "5 + 3", "53"],
  "boxes-1": ['"Pip"', "Pip", "pet", '"Pip"'],
  "numbers-1": ["*", "*", "+", "/"],
  "numbers-3": [", age,", ', "age",', ", age,", " + age +"],
  "ask-1": [", name", ' + "name"', ", name", ', "name"'],
  "ask-3": ["int", "str", "int", "print"],
  "decide-1": [">", "<", "==", ">"],
  "decide-3": ["% 2", "% 2", "* 2", "/ 2"],
  "loops-1": ["range(5)", "range(4)", "range(5)", "range(6)"],
  "loops-2": ["1, 11", "1, 10", "10", "1, 11"],
  "draw-1": ["forward", "forward", "turn_left", "jump_to"],
  "draw-5": ["120", "60", "90", "120"],
  "lists-1": ['"apple", "banana"', '"apple"', '"apple", "banana"', '["apple", "banana"]'],
  "tricks-3": ["n * 2", "n + 2", "n * 2", "n // 2"],
  "quest-3": ["[::-1]", "[1:]", "[0]", "[::-1]"],
};
const ordering = new Set([
  "say-2",
  "boxes-2",
  "ask-2",
  "decide-2",
  "loops-4",
  "draw-2",
  "lists-2",
  "tricks-2",
]);
const predictions = {
  "say-predict": ["Hello Pip", "Hello, Pip", "HelloPip"],
  "boxes-3": ["43", "7", "4"],
  "loops-3": ["3, 6, …, 30", "1, 2, …, 10", "0, 3, …, 27"],
  "lists-4": ["94 then 45", "45 then 94", "45 then 30"],
};

const extras = [
  {
    id: "say-predict",
    title: "A little space",
    story:
      "You can give print() two pieces of text. A comma between them adds a space when the program runs.",
    task: "Read the program. What will you see when it runs?",
    hints: ["The comma stays in the code. Python puts a space between the words."],
    solution: 'print("Hello", "Pip")',
    answer: 0,
    expected: ["Hello Pip"],
    hi: [
      "थोड़ी जगह",
      "print() में दो शब्दों के बीच कॉमा लगाने पर उनके बीच एक खाली जगह दिखती है।",
      "कोड पढ़ो। क्या दिखाई देगा?",
      "कॉमा नहीं दिखेगा, उसकी जगह खाली रहेगी।",
    ],
    zh: [
      "留个空格",
      "在 print() 中用逗号分开两段文字，输出时中间会有一个空格。",
      "读一读代码，运行后会显示什么？",
      "逗号不会显示，两个单词中间会有空格。",
    ],
  },
  {
    id: "say-write",
    title: "Your first program",
    story:
      "Now you’re the programmer. Each print() starts a fresh line. Remember the matching quotes and parentheses.",
    task: "Print Ready on one line and Go! on the next.",
    hints: ['Start with print("Ready"). Press Enter to add the next line.'],
    starter: "# Start the race!\n",
    solution: 'print("Ready")\nprint("Go!")',
    expected: ["Ready", "Go!"],
    hi: [
      "पहला प्रोग्राम",
      "हर print() एक नई लाइन शुरू करता है। दोनों तरफ़ उद्धरण और कोष्ठक लगाओ।",
      "पहली लाइन में Ready और अगली में Go! दिखाओ।",
      'print("Ready") से शुरू करो। अगली लाइन के लिए Enter दबाओ।',
    ],
    zh: [
      "第一个程序",
      "每个 print() 都从新的一行开始。记得把引号和括号写完整。",
      "第一行输出 Ready，下一行输出 Go!。",
      '先写 print("Ready")，再按回车键换行。',
    ],
  },
];

const first = {
  en: [
    "Hello, Python!",
    "Use print() to show a message on the screen. Text in quotes is called a string.",
    "Fill in the blank to display “Hello, world!”",
    "The function starts with p. Put its name just before the opening parenthesis.",
  ],
  hi: [
    "नमस्ते, Python!",
    "Python में print() स्क्रीन पर एक संदेश दिखाता है। टेक्स्ट को उद्धरण चिह्नों में लिखते हैं। इसे स्ट्रिंग कहते हैं।",
    "खाली जगह भरो ताकि स्क्रीन पर Hello, world! दिखे।",
    "इस फ़ंक्शन का नाम p से शुरू होता है। इसे कोष्ठक से पहले रखो।",
  ],
  zh: [
    "你好，Python！",
    "在 Python 中，print() 可以在屏幕上显示消息。用引号把文字括起来，就变成了字符串。",
    "填入代码，让程序显示 Hello, world!",
    "函数名的首字母是 p，把它放在左括号前面。",
  ],
};

export function curriculum(data, lang) {
  const local = data.translations[lang];
  return data.topics.map((topic, index) => {
    const levels = [...topic.levels];
    if (!index) {
      levels.splice(1, 0, extras[0]);
      levels.push(extras[1]);
    }
    const title = local?.topics[topic.id].title || topicTitles[index];
    return {
      ...topic,
      title,
      levels: levels.map((original) => {
        const id = original.id;
        const lesson = { draw: null, need: ["call:print"], ...original, ...local?.levels[id] };
        if (id === "say-1") {
          lesson.solution = '# My first Python program\nprint("Hello, world!")';
          lesson.starter = '# My first Python program\n("Hello, world!")';
          lesson.expected = ["Hello, world!"];
        }
        const copy = id === "say-1" ? first[lang] : original[lang];
        if (copy) {
          [lesson.title, lesson.story, lesson.task] = copy;
          lesson.hints = [copy[3]];
        }
        if (lesson.expected) lesson.cases = [{ expect: lesson.expected, inputs: [] }];
        lesson.solution = lesson.solution.trimEnd();
        if (gaps[id]) {
          lesson.kind = "fill";
          const [key, ...options] = gaps[id];
          lesson.options = options;
          // Blank one expression, even if its spelling also appears in a string or identifier.
          const at = id === "ask-3" ? lesson.solution.indexOf(key) : lesson.solution.lastIndexOf(key);
          lesson.parts = [lesson.solution.slice(0, at), lesson.solution.slice(at + key.length)];
        } else if (ordering.has(id)) {
          lesson.kind = "order";
          lesson.options = lesson.solution.split("\n").filter(Boolean);
          lesson.starter = "";
        } else if (predictions[id]) {
          lesson.kind = "predict";
          lesson.options = predictions[id];
          lesson.answer ??= id === "loops-3" ? 0 : 1;
          if (!lesson.expected) {
            lesson.task = {
              en: "Read the code and choose what it will display.",
              hi: "कोड पढ़ो और सही आउटपुट चुनो।",
              zh: "读代码，选择正确的输出。",
            }[lang];
          }
        } else {
          lesson.kind = "write";
        }
        return lesson;
      }),
    };
  });
}

export const samples = [
  ["Welcome message", 'name = input("What is your name? ")\nprint("Hello,", name)'],
  [
    "Color spiral",
    'colors = ["violet", "royalblue", "teal", "orange"]\nfor i in range(36):\n    pen_color(colors[i % 4])\n    forward(6 * i)\n    turn_right(92)',
  ],
  [
    "Secret number",
    'secret = 7\nwhile True:\n    guess = int(input("Pick a number from 1 to 10 "))\n    if guess == secret:\n        print("You got it!")\n        break\n    elif guess < secret:\n        print("Go higher!")\n    else:\n        print("Go lower!")',
  ],
  [
    "Flower maker",
    'pen_color("purple")\nfor i in range(12):\n    circle(45)\n    pen_up()\n    forward(36)\n    turn_right(30)\n    pen_down()',
  ],
  [
    "Score keeper",
    'points = [10, 30, 25, 40]\nprint("Best score", max(points))\nprint("Total", sum(points))',
  ],
];
