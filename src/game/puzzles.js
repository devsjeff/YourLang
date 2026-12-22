// Tap-to-build puzzles for Python Peak: each lesson's answer with a few holes in it, and the pieces
// that fill them, so a child never has to type. Written once in Python; shown in the learner's words.
// ⟦…⟧ marks a hole. `parts` and `lines` are the wrong pieces offered next to the right ones.

export const PUZZLES = {
  "say-1": { code: `print(⟦"Hello"⟧)`, parts: [`"Bye"`, `""`] },
  "say-2": { code: `print("I am learning")
⟦print("to code")⟧`, lines: [`print("to cook")`, `print("I am learning")`] },
  "say-3": { code: `print("5 + 3 =", ⟦5 + 3⟧)`, parts: [`"5 + 3"`, `53`] },

  "boxes-1": { code: `pet = ⟦"Pip"⟧
print(⟦pet⟧)`, parts: [`"pet"`] },
  "boxes-2": { code: `score = 10
score = ⟦score + 5⟧
print(score)`, parts: [`5`, `score - 5`] },
  "boxes-3": { code: `apples = 4
oranges = 3
print(⟦apples + oranges⟧)`, parts: [`apples`, `"apples + oranges"`] },

  "numbers-1": { code: `rows = 7
chairs = 6
print(rows ⟦*⟧ chairs)`, parts: [`+`, `-`] },
  "numbers-2": { code: `sweets = 17
friends = 5
print(sweets ⟦//⟧ friends)
print(sweets ⟦%⟧ friends)`, parts: [`/`, `*`] },
  "numbers-3": { code: `age = 10
print("I am", ⟦age⟧, "years old")`, parts: [`"age"`, `100`] },

  "ask-1": { code: `name = input("What is your name? ")
print("Hello", ⟦name⟧)`, parts: [`"name"`, `"Hello"`] },
  "ask-2": { code: `food = input("What food do you like? ")
print("I like", ⟦food⟧, "too")`, parts: [`"food"`, `"Yum"`] },
  "ask-3": { code: `a = ⟦int⟧(input("First number: "))
b = ⟦int⟧(input("Second number: "))
print(a + b)`, parts: [`str`] },

  "decide-1": { code: `temp = int(input("How warm is it? "))
⟦if temp > 30:⟧
    ⟦print("Hot")⟧`, lines: [`if temp < 30:`, `print("Cold")`] },
  "decide-2": { code: `word = input("Password? ")
⟦if word == "mango":⟧
    print("Open")
⟦else:⟧
    print("Go away")`, lines: [`if word == "banana":`] },
  "decide-3": { code: `n = int(input("Pick a number: "))
⟦if n % 2 == 0:⟧
    print("Even")
⟦else:⟧
    print("Odd")`, lines: [`if n % 2 == 1:`] },
  "decide-4": { code: `score = int(input("Score? "))
if score >= 90:
    print("Gold")
⟦elif score >= 70:⟧
    print("Silver")
⟦else:⟧
    print("Bronze")`, lines: [`if score >= 70:`] },

  "loops-1": { code: `for i in range(⟦5⟧):
    print("Hooray")`, parts: [`2`, `3`] },
  "loops-2": { code: `for i in range(⟦1, 11⟧):
    print(i)`, parts: [`10`, `1, 10`] },
  "loops-3": { code: `for i in range(1, 11):
    print(⟦i * 3⟧)`, parts: [`i`, `i + 3`] },
  "loops-4": { code: `n = 5
⟦while n > 0:⟧
    print(n)
    ⟦n = n - 1⟧
print("Lift off")`, lines: [`while n > 5:`, `n = n + 1`] },
  "loops-5": { code: `total = 0
for i in range(1, 101):
    total = ⟦total + i⟧
print(total)`, parts: [`i`, `total + 1`] },

  "draw-1": { code: `⟦forward(100)⟧`, lines: [`turn_right(90)`, `circle(30)`] },
  "draw-2": { code: `forward(80)
⟦turn_right(90)⟧
⟦forward(80)⟧`, lines: [`turn_right(45)`] },
  "draw-3": { code: `forward(80)
turn_right(90)
forward(80)
⟦turn_right(90)⟧
⟦forward(80)⟧
⟦turn_right(90)⟧
⟦forward(80)⟧`, lines: [`turn_right(45)`] },
  "draw-4": { code: `⟦for side in range(4):⟧
    forward(80)
    turn_right(90)`, lines: [`for side in range(2):`, `for side in range(3):`] },
  "draw-5": { code: `for side in range(3):
    forward(110)
    turn_right(⟦120⟧)`, parts: [`90`, `60`] },
  "draw-6": { code: `⟦pen_color("orange")⟧
for side in range(5):
    forward(150)
    turn_right(⟦144⟧)`, lines: [`print("orange")`], parts: [`90`, `72`] },
  "draw-7": { code: `for i in range(⟦3⟧):
    circle(30)
    pen_up()
    ⟦forward(65)⟧
    pen_down()`, lines: [`turn_right(90)`], parts: [`1`] },

  "lists-1": { code: `⟦fruits = ["mango", "apple", "banana"]⟧
print(len(fruits))`, lines: [`fruits = ["mango"]`, `fruits = ["mango", "apple"]`] },
  "lists-2": { code: `fruits = ["mango", "apple", "banana"]
⟦fruits.append("grape")⟧
print(len(fruits))
print(fruits[⟦3⟧])`, lines: [`fruits = ["grape"]`], parts: [`0`] },
  "lists-3": { code: `friends = ["Asha", "Ben", "Chen"]
⟦for friend in friends:⟧
    print("Hi", ⟦friend⟧)`, lines: [`for friend in range(3):`], parts: [`friends`] },
  "lists-4": { code: `scores = [12, 45, 7, 30]
print(⟦max⟧(scores))
print(⟦sum⟧(scores))`, parts: [`len`, `min`] },

  "tricks-1": { code: `def cheer():
    print("Hip hip")
    print("Hooray")

⟦cheer()⟧
⟦cheer()⟧`, lines: [`print("cheer")`] },
  "tricks-2": { code: `def greet(name):
    print("Hello", ⟦name⟧)

greet("Asha")
⟦greet("Ben")⟧`, lines: [`print("Ben")`], parts: [`"name"`] },
  "tricks-3": { code: `def double(n):
    return ⟦n * 2⟧

print(double(21))
print(double(5))`, parts: [`n`, `n + 2`] },
  "tricks-4": { code: `def square(side):
    ⟦for i in range(4):⟧
        forward(side)
        turn_right(90)

square(40)
⟦square(90)⟧`, lines: [`for i in range(2):`, `print("square")`] },

  "quest-1": { code: `for n in range(1, 16):
    if n % 15 == 0:
        print(⟦"FizzBuzz"⟧)
    elif n % 3 == 0:
        print(⟦"Fizz"⟧)
    elif n % 5 == 0:
        print(⟦"Buzz"⟧)
    ⟦else:⟧
        print(n)`, lines: [`if n % 2 == 0:`] },
  "quest-2": { code: `secret = 7
⟦while True:⟧
    guess = int(input("Guess: "))
    if guess < secret:
        print(⟦"Too small"⟧)
    elif guess > secret:
        print(⟦"Too big"⟧)
    else:
        print("You got it")
        ⟦break⟧`, lines: [`if True:`, `print("Again")`] },
  "quest-3": { code: `word = input("Type a word: ")
print(word⟦[::-1]⟧)`, parts: [`[0]`, `[1]`] },
  "quest-4": { code: `colors = ["tomato", "orange", "seagreen", "royalblue"]
for i in range(⟦32⟧):
    ⟦pen_color(colors[i % 4])⟧
    forward(i * 6 + 6)
    turn_right(90)`, lines: [`pen_color("orange")`], parts: [`4`] },
};

// a fixed shuffle: the same order every time, but not the answer's order
const hash = (text) => [...text].reduce((n, c) => (n * 33 + c.codePointAt(0)) % 100003, 7);

/**
 * A lesson's puzzle: `lines` of segments ({text} or {gap: index}), the `gaps` with their answers,
 * and the `tray` of pieces. A piece only goes into a hole of its own kind: a whole line, the first
 * line of a block ("head"), or a part of a line.
 */
export function puzzleFor(id) {
  const source = PUZZLES[id];
  if (!source) return null;
  const gaps = [];
  const lines = source.code.split("\n").map((line) => {
    const whole = /^\s*⟦[^⟧]*⟧$/.test(line);
    return line.split(/(⟦[^⟧]*⟧)/).filter(Boolean).map((piece) => {
      if (!piece.startsWith("⟦")) return { text: piece };
      const answer = piece.slice(1, -1);
      gaps.push({ answer, kind: whole ? (answer.endsWith(":") ? "head" : "line") : "part" });
      return { gap: gaps.length - 1 };
    });
  });
  const pieces = new Map();
  const add = (py, kind) => pieces.set(`${kind} ${py}`, { py, kind });
  for (const g of gaps) add(g.answer, g.kind);
  for (const py of source.parts || []) add(py, "part");
  for (const py of source.lines || []) add(py, py.endsWith(":") ? "head" : "line");
  const tray = [...pieces.values()].sort((a, b) => hash(id + a.py) - hash(id + b.py));
  return { id, lines, gaps, tray };
}

/** The program with the holes filled. `show` writes each bit in the learner's words. */
export function assemble(puzzle, filled, show = (py) => py) {
  const bit = (s) => (s.text !== undefined ? show(s.text) : filled[s.gap] ? show(filled[s.gap]) : "");
  return `${puzzle.lines.map((segments) => segments.map(bit).join("")).join("\n")}\n`;
}
