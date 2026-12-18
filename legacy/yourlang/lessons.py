"""The learning path: topics, levels, and the checker that grades answers.

Lessons are written once in Python and shown in whatever words the learner
uses. In lesson text, ``[[print]]`` becomes the learner's word for ``print``.

A level is passed when the program meets every goal:
    cases   run with these typed answers; the output must contain these lines
    need    the code must use these ideas (a loop, a function, ...)
    draw    the picture must have this shape
"""

from __future__ import annotations

import ast
import math
import re
import time

from . import i18n
from .diagnostics import friendly
from .profile import Profile
from .translator import TranslationError, from_python


def _level(id, title, story, task, starter, solution, hints, **goals):
    return {"id": id, "title": title, "story": story, "task": task, "starter": starter,
            "solution": solution, "hints": hints, "cases": goals.get("cases", []),
            "need": goals.get("need", []), "draw": goals.get("draw")}


def _says(*lines, inputs=(), exact=True, never=()):
    return {"inputs": list(inputs), "expect": list(lines), "exact": exact, "never": list(never)}


def _code(*lines):
    return "\n".join(lines) + "\n"


TOPICS = [
    {"id": "say", "title": "Say it", "color": "tomato", "icon": "speech",
     "blurb": "Make the computer talk.", "levels": [
         _level("say-1", "First words",
                "Pip the parrot says exactly what you tell it to. [[print]] means “say this”. "
                "Words go between quote marks.",
                "Make Pip say  Hello",
                _code('# Type Hello between the quote marks', 'print("")'),
                _code('print("Hello")'),
                ["Click between the two quote marks, then type Hello."],
                cases=[_says("Hello")], need=["call:print"]),
         _level("say-2", "Two lines",
                "Every [[print]] starts a new line. The computer reads from top to bottom.",
                "Say  I am learning  and then  to code  on two lines.",
                _code('print("I am learning")', '# add one more line below'),
                _code('print("I am learning")', 'print("to code")'),
                ["Copy the first line and change the words inside the quotes."],
                cases=[_says("I am learning", "to code")], need=["call:print"]),
         _level("say-3", "Words and sums",
                "Things inside quotes are said as they are. Without quotes, the computer works "
                "them out. A comma puts two things on one line.",
                "Show  5 + 3 = 8  and let the computer do the adding.",
                _code('print("5 + 3 =")'),
                _code('print("5 + 3 =", 5 + 3)'),
                ["After the closing quote, type a comma and then 5 + 3 without quotes."],
                cases=[_says("5 + 3 = 8")], need=["math"]),
     ]},
    {"id": "boxes", "title": "Remember it", "color": "cobalt", "icon": "box",
     "blurb": "Keep things in named boxes.", "levels": [
         _level("boxes-1", "Your first box",
                "A variable is a box with a name. Put something in with  =  and use the name "
                "to get it back.",
                "Put  Pip  in the box called pet, then show what is inside.",
                _code('pet = ""', 'print(pet)'),
                _code('pet = "Pip"', 'print(pet)'),
                ["Type Pip between the quotes on the first line."],
                cases=[_says("Pip")], need=["var", "call:print"]),
         _level("boxes-2", "Change what's inside",
                "A box can get a new value. The right side is worked out first, then stored.",
                "Make score 5 bigger, then show it. You should see 15.",
                _code('score = 10', '# make score 5 bigger here', 'print(score)'),
                _code('score = 10', 'score = score + 5', 'print(score)'),
                ["New score = old score + 5."],
                cases=[_says("15")], need=["var"]),
         _level("boxes-3", "Boxes together",
                "You can do sums with box names, just like with numbers.",
                "Show how many fruits there are altogether.",
                _code('apples = 4', 'oranges = 3', 'print(apples)'),
                _code('apples = 4', 'oranges = 3', 'print(apples + oranges)'),
                ["Add the two box names together inside the brackets."],
                cases=[_says("7")], need=["var", "math"]),
     ]},
    {"id": "numbers", "title": "Number tricks", "color": "marigold", "icon": "sum",
     "blurb": "Let the computer do the maths.", "levels": [
         _level("numbers-1", "Rows of chairs",
                "*  means times. There are 7 rows with 6 chairs in each row.",
                "Show how many chairs there are.",
                _code('rows = 7', 'chairs = 6', 'print(rows + chairs)'),
                _code('rows = 7', 'chairs = 6', 'print(rows * chairs)'),
                ["Adding gives the wrong answer. Which sign means times?"],
                cases=[_says("42")], need=["math"]),
         _level("numbers-2", "Share the sweets",
                "//  shares into whole parts.  %  tells you what is left over.",
                "17 sweets, 5 friends. Show how many each gets, then how many are left.",
                _code('sweets = 17', 'friends = 5', 'print(sweets / friends)'),
                _code('sweets = 17', 'friends = 5', 'print(sweets // friends)',
                      'print(sweets % friends)'),
                ["Use two slashes for the first line.", "Add a second line that uses %."],
                cases=[_says("3", "2")], need=["math"]),
         _level("numbers-3", "Fill in the sentence",
                "Words in quotes stay as they are. A box name outside the quotes shows "
                "what is in the box.",
                "Show  I am 10 years old  using the box called age.",
                _code('age = 10', 'print("I am age years old")'),
                _code('age = 10', 'print("I am", age, "years old")'),
                ["Split the sentence into pieces: \"I am\", then age, then \"years old\"."],
                cases=[_says("I am 10 years old")], need=["var"]),
     ]},
    {"id": "ask", "title": "Ask me", "color": "leaf", "icon": "question",
     "blurb": "Ask questions and use the answers.", "levels": [
         _level("ask-1", "Nice to meet you",
                "[[input]] asks a question and waits. Whatever is typed goes into the box.",
                "Say  Hello  followed by the name that was typed.",
                _code('name = input("What is your name? ")', 'print("Hello")'),
                _code('name = input("What is your name? ")', 'print("Hello", name)'),
                ["After \"Hello\", add a comma and the box name."],
                cases=[_says("Hello Sam", inputs=["Sam"], exact=False),
                       _says("Hello Asha", inputs=["Asha"], exact=False)],
                need=["call:input"]),
         _level("ask-2", "Favourite food",
                "You can put the answer in the middle of a sentence.",
                "Ask for a food, then say  I like ___ too  with that food.",
                _code('food = input("What food do you like? ")', 'print("Yum")'),
                _code('food = input("What food do you like? ")', 'print("I like", food, "too")'),
                ["Three pieces: \"I like\", food, \"too\"."],
                cases=[_says("I like dosa too", inputs=["dosa"], exact=False),
                       _says("I like pizza too", inputs=["pizza"], exact=False)],
                need=["call:input"]),
         _level("ask-3", "Adding machine",
                "Answers arrive as text, so \"2\" + \"3\" makes \"23\"! [[int]] turns text "
                "into a whole number.",
                "Ask for two numbers and show their total.",
                _code('a = input("First number: ")', 'b = input("Second number: ")',
                      'print(a + b)'),
                _code('a = int(input("First number: "))', 'b = int(input("Second number: "))',
                      'print(a + b)'),
                ["Wrap each question in [[int]]( ... )."],
                cases=[_says("5", inputs=["2", "3"], exact=False),
                       _says("17", inputs=["10", "7"], exact=False)],
                need=["call:int", "call:input"]),
     ]},
    {"id": "decide", "title": "Decide", "color": "plum", "icon": "fork",
     "blurb": "Do different things at different times.", "levels": [
         _level("decide-1", "Only when it's hot",
                "[[if]] runs the lines inside it only when the question is true.  >  means "
                "“more than”.",
                "Say  Hot  only when the number is more than 30.",
                _code('temp = int(input("How warm is it? "))', '# add your check here'),
                _code('temp = int(input("How warm is it? "))', 'if temp > 30:',
                      '    print("Hot")'),
                ["Start with [[if]] temp > 30", "Put the [[print]] line inside the block."],
                cases=[_says("Hot", inputs=["35"], exact=False),
                       _says(inputs=["10"], exact=False, never=["Hot"])],
                need=["if"]),
         _level("decide-2", "Secret door",
                "[[else]] is what happens when the answer is no.  ==  asks “are these the same?”",
                "If the word is  mango  say  Open, otherwise say  Go away.",
                _code('word = input("Password? ")', 'print("Open")'),
                _code('word = input("Password? ")', 'if word == "mango":', '    print("Open")',
                      'else:', '    print("Go away")'),
                ["Use two equal signs to compare.", "[[else]] lines up with [[if]]."],
                cases=[_says("Open", inputs=["mango"], exact=False, never=["Go away"]),
                       _says("Go away", inputs=["banana"], exact=False, never=["Open"])],
                need=["if", "else"]),
         _level("decide-3", "Odd or even",
                "An even number leaves nothing over when you share it by 2.",
                "Ask for a number and say  Even  or  Odd.",
                _code('n = int(input("Pick a number: "))', 'print("Even")'),
                _code('n = int(input("Pick a number: "))', 'if n % 2 == 0:',
                      '    print("Even")', 'else:', '    print("Odd")'),
                ["n % 2 == 0 is true for even numbers."],
                cases=[_says("Even", inputs=["4"], exact=False, never=["Odd"]),
                       _says("Odd", inputs=["7"], exact=False, never=["Even"])],
                need=["if", "else"]),
         _level("decide-4", "Medal maker",
                "[[elif]] checks another question when the first one was no.",
                "90 or more: Gold. 70 or more: Silver. Anything else: Bronze.",
                _code('score = int(input("Score? "))', 'if score >= 90:', '    print("Gold")'),
                _code('score = int(input("Score? "))', 'if score >= 90:', '    print("Gold")',
                      'elif score >= 70:', '    print("Silver")', 'else:',
                      '    print("Bronze")'),
                ["Add an [[elif]] for 70, then an [[else]]."],
                cases=[_says("Gold", inputs=["95"], exact=False, never=["Silver", "Bronze"]),
                       _says("Silver", inputs=["75"], exact=False, never=["Gold", "Bronze"]),
                       _says("Bronze", inputs=["20"], exact=False, never=["Gold", "Silver"])],
                need=["if", "elif", "else"]),
     ]},
    {"id": "loops", "title": "Again & again", "color": "tomato", "icon": "loop",
     "blurb": "Repeat things without retyping them.", "levels": [
         _level("loops-1", "Five cheers",
                "[[for]] with [[range]](5) repeats the lines inside it five times.",
                "Say  Hooray  five times using a loop.",
                _code('print("Hooray")'),
                _code('for i in range(5):', '    print("Hooray")'),
                ["Start with [[for]] i [[in]] [[range]](5)"],
                cases=[_says(*["Hooray"] * 5)], need=["for"]),
         _level("loops-2", "Count to ten",
                "[[range]] starts at 0 and stops just before the end number. You can give it "
                "a start and an end.",
                "Fix the loop so it shows 1 to 10.",
                _code('for i in range(10):', '    print(i)'),
                _code('for i in range(1, 11):', '    print(i)'),
                ["[[range]](1, 11) goes from 1 up to 10."],
                cases=[_says(*[str(n) for n in range(1, 11)])], need=["for"]),
         _level("loops-3", "Three times table",
                "The loop number changes every round, so you can calculate with it.",
                "Show 3, 6, 9 … up to 30.",
                _code('for i in range(1, 11):', '    print(i)'),
                _code('for i in range(1, 11):', '    print(i * 3)'),
                ["Multiply i by 3 before showing it."],
                cases=[_says(*[str(n * 3) for n in range(1, 11)])], need=["for"]),
         _level("loops-4", "Countdown",
                "[[while]] keeps going as long as its question is true.",
                "Count 5 4 3 2 1 and then say  Lift off",
                _code('n = 5', 'print(n)'),
                _code('n = 5', 'while n > 0:', '    print(n)', '    n = n - 1',
                      'print("Lift off")'),
                ["Inside the loop, make n one smaller each time.",
                 "The Lift off line goes after the loop, not inside it."],
                cases=[_says("5", "4", "3", "2", "1", "Lift off")], need=["while"]),
         _level("loops-5", "Add them all",
                "Start a box at 0 and add to it inside a loop. This is called a running total.",
                "Add every number from 1 to 100 and show the answer.",
                _code('total = 0', 'print(total)'),
                _code('total = 0', 'for i in range(1, 101):', '    total = total + i',
                      'print(total)'),
                ["total = total + i belongs inside the loop.", "Show total after the loop."],
                cases=[_says("5050")], need=["for"]),
     ]},
    {"id": "draw", "title": "Draw", "color": "cobalt", "icon": "pencil",
     "blurb": "Steer a pen and make pictures.", "levels": [
         _level("draw-1", "Your first line",
                "There is a pen in the middle of the paper, pointing up. [[forward]] moves it "
                "and leaves a line.",
                "Draw a line.",
                _code('# move the pen forward 100 steps'),
                _code('forward(100)'),
                ["Type [[forward]](100)"],
                need=["call:forward"], draw={"lines": 1}),
         _level("draw-2", "Turn a corner",
                "[[turn_right]](90) turns the pen a quarter of the way round.",
                "Draw a corner: a line, a turn, another line.",
                _code('forward(80)'),
                _code('forward(80)', 'turn_right(90)', 'forward(80)'),
                ["After turning, move [[forward]] again."],
                need=["call:forward"], draw={"lines": 2, "corner": 90}),
         _level("draw-3", "A square",
                "A square has four equal sides and four quarter turns.",
                "Draw a whole square.",
                _code('forward(80)', 'turn_right(90)', 'forward(80)'),
                _code('forward(80)', 'turn_right(90)', 'forward(80)', 'turn_right(90)',
                      'forward(80)', 'turn_right(90)', 'forward(80)'),
                ["Keep going: turn, move, turn, move."],
                draw={"lines": 4, "corner": 90, "closed": True}),
         _level("draw-4", "The clever square",
                "You typed the same two lines again and again. A loop can do that for you.",
                "Draw a square using [[for]].",
                _code('forward(80)', 'turn_right(90)'),
                _code('for side in range(4):', '    forward(80)', '    turn_right(90)'),
                ["Repeat 4 times: move, then turn."],
                need=["for"], draw={"lines": 4, "corner": 90, "closed": True}),
         _level("draw-5", "Triangle",
                "To get back to the start you must turn a full circle: 360 in total.",
                "Fix the turn so the loop draws a closed triangle.",
                _code('for side in range(3):', '    forward(110)', '    turn_right(90)'),
                _code('for side in range(3):', '    forward(110)', '    turn_right(120)'),
                ["360 shared between 3 corners."],
                need=["for"], draw={"lines": 3, "corner": 120, "closed": True}),
         _level("draw-6", "Orange star",
                "A five-point star turns 144 each time. [[pen_color]] picks the colour.",
                "Draw a five-point star in any colour you like.",
                _code('for side in range(5):', '    forward(150)', '    turn_right(90)'),
                _code('pen_color("orange")', 'for side in range(5):', '    forward(150)',
                      '    turn_right(144)'),
                ["Change the turn to 144.", "Add [[pen_color]](\"orange\") before the loop."],
                need=["for", "call:pen_color"],
                draw={"lines": 5, "corner": 144, "closed": True}),
         _level("draw-7", "Bubble tower",
                "[[circle]] draws around the pen. Move between circles to stack them up.",
                "Draw at least three circles in different places.",
                _code('circle(30)'),
                _code('for i in range(3):', '    circle(30)', '    pen_up()', '    forward(65)',
                      '    pen_down()'),
                ["Draw a circle, move, draw another.",
                 "[[pen_up]]() lets you move without leaving a line."],
                need=["call:circle"], draw={"circles": 3}),
     ]},
    {"id": "lists", "title": "Lists", "color": "leaf", "icon": "list",
     "blurb": "Keep many things in order.", "levels": [
         _level("lists-1", "Fruit basket",
                "A list holds many things between [ ] with commas. [[len]] counts them.",
                "Put three fruits in the list. The program should show 3.",
                _code('fruits = ["mango"]', 'print(len(fruits))'),
                _code('fruits = ["mango", "apple", "banana"]', 'print(len(fruits))'),
                ["Add two more fruits inside the [ ], separated by commas."],
                cases=[_says("3")], need=["list"]),
         _level("lists-2", "One more",
                "[[append]] adds a thing to the end. Positions are counted from 0.",
                "Add  grape, then show the count and the item at position 3.",
                _code('fruits = ["mango", "apple", "banana"]', 'print(len(fruits))'),
                _code('fruits = ["mango", "apple", "banana"]', 'fruits.append("grape")',
                      'print(len(fruits))', 'print(fruits[3])'),
                ["Write fruits.[[append]](\"grape\") before showing anything.",
                 "fruits[3] is the fourth item."],
                cases=[_says("4", "grape")], need=["call:append"]),
         _level("lists-3", "Roll call",
                "[[for]] can visit every item in a list, one at a time.",
                "Say  Hi  to each friend on a separate line.",
                _code('friends = ["Asha", "Ben", "Chen"]', 'print("Hi", friends)'),
                _code('friends = ["Asha", "Ben", "Chen"]', 'for friend in friends:',
                      '    print("Hi", friend)'),
                ["Loop: [[for]] friend [[in]] friends"],
                cases=[_says("Hi Asha", "Hi Ben", "Hi Chen")], need=["for"]),
         _level("lists-4", "High scores",
                "[[max]] finds the biggest and [[sum]] adds everything up.",
                "Show the best score, then the total of all scores.",
                _code('scores = [12, 45, 7, 30]', 'print(scores)'),
                _code('scores = [12, 45, 7, 30]', 'print(max(scores))', 'print(sum(scores))'),
                ["Two [[print]] lines: one with [[max]], one with [[sum]]."],
                cases=[_says("45", "94")], need=["list"]),
     ]},
    {"id": "tricks", "title": "New tricks", "color": "plum", "icon": "wand",
     "blurb": "Make your own commands.", "levels": [
         _level("tricks-1", "Teach a cheer",
                "[[def]] teaches the computer a new command. It only happens when you call it "
                "by name with ( ).",
                "Call cheer two times.",
                _code('def cheer():', '    print("Hip hip")', '    print("Hooray")', '',
                      '# call cheer two times below'),
                _code('def cheer():', '    print("Hip hip")', '    print("Hooray")', '',
                      'cheer()', 'cheer()'),
                ["Write cheer() with no spaces at the start of the line."],
                cases=[_says("Hip hip", "Hooray", "Hip hip", "Hooray")], need=["def"]),
         _level("tricks-2", "Greet anyone",
                "Names inside the ( ) are boxes that get filled each time you call.",
                "Make greet work for  Asha  and for  Ben.",
                _code('def greet(name):', '    print("Hello")', '', 'greet("Asha")'),
                _code('def greet(name):', '    print("Hello", name)', '', 'greet("Asha")',
                      'greet("Ben")'),
                ["Use name inside the [[print]].", "Call greet a second time."],
                cases=[_says("Hello Asha", "Hello Ben")], need=["def"]),
         _level("tricks-3", "Give it back",
                "[[return]] hands an answer back to whoever asked.",
                "Make double give back twice the number.",
                _code('def double(n):', '    return n', '', 'print(double(21))',
                      'print(double(5))'),
                _code('def double(n):', '    return n * 2', '', 'print(double(21))',
                      'print(double(5))'),
                ["Change what comes after [[return]]."],
                cases=[_says("42", "10")], need=["def", "return"]),
         _level("tricks-4", "Square machine",
                "A command can draw. Teach it once, use it with any size.",
                "Teach square(side), then draw a small square and a big one.",
                _code('def square(side):', '    forward(side)', '    turn_right(90)', '',
                      'square(40)'),
                _code('def square(side):', '    for i in range(4):', '        forward(side)',
                      '        turn_right(90)', '', 'square(40)', 'square(90)'),
                ["Inside square, repeat the move and turn 4 times.", "Then call it twice."],
                need=["def", "for"], draw={"lines": 8, "corner": 90, "closed": True}),
     ]},
    {"id": "quest", "title": "Big quests", "color": "marigold", "icon": "flag",
     "blurb": "Put everything together.", "levels": [
         _level("quest-1", "FizzBuzz",
                "A famous puzzle. Check the “both” case first.",
                "For 1 to 15: say FizzBuzz if it divides by 3 and 5, Fizz for 3, Buzz for 5, "
                "otherwise the number.",
                _code('for n in range(1, 16):', '    print(n)'),
                _code('for n in range(1, 16):', '    if n % 15 == 0:', '        print("FizzBuzz")',
                      '    elif n % 3 == 0:', '        print("Fizz")', '    elif n % 5 == 0:',
                      '        print("Buzz")', '    else:', '        print(n)'),
                ["n % 15 == 0 means it divides by both 3 and 5.",
                 "Use [[if]], two [[elif]]s and an [[else]] inside the loop."],
                cases=[_says("1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz",
                             "11", "Fizz", "13", "14", "FizzBuzz")],
                need=["for", "if"]),
         _level("quest-2", "Secret number",
                "Keep asking until the guess is right. [[break]] leaves the loop.",
                "Say  Too small,  Too big  or  You got it  after each guess.",
                _code('secret = 7', 'guess = int(input("Guess: "))', 'print("You got it")'),
                _code('secret = 7', 'while True:', '    guess = int(input("Guess: "))',
                      '    if guess < secret:', '        print("Too small")',
                      '    elif guess > secret:', '        print("Too big")', '    else:',
                      '        print("You got it")', '        break'),
                ["Put the question inside a [[while]] [[True]] loop.",
                 "[[break]] when the guess is right."],
                cases=[_says("Too small", "Too big", "You got it", inputs=["3", "9", "7"],
                             exact=False)],
                need=["while", "if"]),
         _level("quest-3", "Backwards word",
                "word[::-1] reads a word from the end to the start.",
                "Ask for a word and show it backwards.",
                _code('word = input("Type a word: ")', 'print(word)'),
                _code('word = input("Type a word: ")', 'print(word[::-1])'),
                ["Add [::-1] right after the box name."],
                cases=[_says("torrap", inputs=["parrot"], exact=False),
                       _says("edoc", inputs=["code"], exact=False)],
                need=["call:input"]),
         _level("quest-4", "Rainbow spiral",
                "If every side is a little longer than the one before, a square becomes a spiral.",
                "Draw a spiral with at least 20 lines and 3 colours.",
                _code('for i in range(4):', '    forward(60)', '    turn_right(90)'),
                _code('colors = ["tomato", "orange", "seagreen", "royalblue"]',
                      'for i in range(32):', '    pen_color(colors[i % 4])',
                      '    forward(i * 6 + 6)', '    turn_right(90)'),
                ["Make the distance depend on i.",
                 "Keep colours in a list and pick one with i % 4."],
                need=["for", "call:pen_color"], draw={"lines": 20, "colors": 3}),
     ]},
]

LESSONS: dict[str, dict] = {}
ORDER: list[str] = []
for _topic in TOPICS:
    for _number, _item in enumerate(_topic["levels"], 1):
        _item["topic"] = _topic["id"]
        _item["number"] = _number
        LESSONS[_item["id"]] = _item
        ORDER.append(_item["id"])


def topics_payload(lang: str | None = None) -> list[dict]:
    """The map of the course (no answers), in ``lang`` where a translation exists."""
    return [{"id": t["id"], "title": i18n.topic(lang, t["id"], "title", t["title"]),
             "blurb": i18n.topic(lang, t["id"], "blurb", t["blurb"]), "color": t["color"],
             "icon": t["icon"],
             "levels": [{"id": x["id"], "title": i18n.level(lang, x["id"]).get("title") or x["title"]}
                        for x in t["levels"]]}
            for t in TOPICS]


# ---------------------------------------------------------------------------
# showing a lesson in the learner's words
# ---------------------------------------------------------------------------

def words_in(text: str, profile: Profile) -> str:
    return re.sub(r"\[\[(\w+)\]\]", lambda m: profile.reverse.get(m.group(1), m.group(1)), text)


def in_words(python: str, profile: Profile) -> str:
    """Python source rewritten with the learner's vocabulary."""
    # A comment-only program has no statements to convert; it is still fine as it is.
    try:
        return from_python(python, profile)
    except TranslationError:
        return python


_NEED_LABEL = {
    "if": "Use [[if]]", "elif": "Use [[elif]]", "else": "Use [[else]]",
    "for": "Use a [[for]] loop", "while": "Use a [[while]] loop",
    "def": "Teach a command with [[def]]", "return": "Hand back an answer with [[return]]",
    "var": "Store something in a box with  =", "list": "Use a list [ ]",
    "math": "Let the computer calculate",
}


def _need_label(need: str, profile: Profile, lang: str | None = None) -> str:
    if need.startswith("call:"):
        name = need[5:]
        return words_in(i18n.goal(lang, "call", f"Use [[{name}]]", name=name), profile)
    return words_in(i18n.goal(lang, need, _NEED_LABEL.get(need, need)), profile)


def _goal_labels(lesson: dict, profile: Profile, lang: str | None = None) -> list[str]:
    g = i18n.goal
    labels = []
    if lesson["cases"]:
        labels.append(g(lang, "words", "Show the right words"))
    draw = lesson["draw"] or {}
    if "lines" in draw:
        n = draw["lines"]
        labels.append(g(lang, "lines", f"Draw at least {n} line{'s' if n > 1 else ''}", n=n))
    if "corner" in draw:
        n = draw["corner"]
        labels.append(g(lang, "corner", f"Turn {n} at each corner", n=n))
    if draw.get("closed"):
        labels.append(g(lang, "closed", "End where you started"))
    if "circles" in draw:
        n = draw["circles"]
        labels.append(g(lang, "circles", f"Draw at least {n} circles", n=n))
    if "colors" in draw:
        n = draw["colors"]
        labels.append(g(lang, "colors", f"Use at least {n} colours", n=n))
    labels.extend(_need_label(n, profile, lang) for n in lesson["need"])
    return labels


def present(lesson: dict, profile: Profile, lang: str | None = None) -> dict:
    topic = next(t for t in TOPICS if t["id"] == lesson["topic"])
    index = ORDER.index(lesson["id"])
    tr = i18n.level(lang, lesson["id"])
    block_tip = ""
    if any(n in lesson["need"] for n in ("if", "for", "while", "def")):
        if profile.delimited:
            block_tip = i18n.block_tip(
                lang, "delimited",
                f"Put the lines that belong together between  "
                f"{profile.options['block_open']}  and  {profile.options['block_close']}",
                open=profile.options["block_open"], close=profile.options["block_close"])
        else:
            block_tip = i18n.block_tip(
                lang, "indented",
                "End the first line with  :  and push the lines inside to the right (Tab).")
    return {
        "id": lesson["id"], "title": tr.get("title") or lesson["title"], "number": lesson["number"],
        "of": len(topic["levels"]),
        "topic": {"id": topic["id"], "title": i18n.topic(lang, topic["id"], "title", topic["title"]),
                  "color": topic["color"]},
        "story": words_in(tr.get("story") or lesson["story"], profile),
        "task": words_in(tr.get("task") or lesson["task"], profile),
        "hints": [words_in(h, profile) for h in (tr.get("hints") or lesson["hints"])],
        "block_tip": block_tip,
        "starter": i18n.comments(lang, in_words(lesson["starter"], profile)),
        "solution": in_words(lesson["solution"], profile),
        "goals": _goal_labels(lesson, profile, lang),
        "draws": lesson["draw"] is not None,
        "next": ORDER[index + 1] if index + 1 < len(ORDER) else None,
    }


# ---------------------------------------------------------------------------
# grading
# ---------------------------------------------------------------------------

def _uses(tree: ast.AST, need: str) -> bool:
    nodes = list(ast.walk(tree))
    if need.startswith("call:"):
        name = need[5:]
        return any(isinstance(n, ast.Call) and
                   (getattr(n.func, "id", None) == name or getattr(n.func, "attr", None) == name)
                   for n in nodes)
    if need == "elif":
        return any(isinstance(n, ast.If) and len(n.orelse) == 1 and isinstance(n.orelse[0], ast.If)
                   for n in nodes)
    if need == "else":
        return any(isinstance(n, ast.If) and n.orelse and
                   not (len(n.orelse) == 1 and isinstance(n.orelse[0], ast.If)) for n in nodes)
    kinds = {
        "if": ast.If, "for": ast.For, "while": ast.While, "def": ast.FunctionDef,
        "var": (ast.Assign, ast.AugAssign), "list": ast.List, "math": (ast.BinOp, ast.AugAssign),
    }
    if need == "return":
        return any(isinstance(n, ast.Return) and n.value is not None for n in nodes)
    return any(isinstance(n, kinds[need]) for n in nodes)


def _normal(line: str) -> str:
    return " ".join(line.split()).casefold().rstrip(" .!?।。！？")


def output_matches(output: str, case: dict) -> bool:
    lines = [_normal(x) for x in output.split("\n") if x.strip()]
    wanted = [_normal(x) for x in case["expect"]]
    for word in case["never"]:
        if _find(_normal(word), "\n".join(lines), 0) is not None:
            return False
    if case["exact"]:
        return lines == wanted
    text, position = "\n".join(lines), 0
    for item in wanted:
        position = _find(item, text, position)
        if position is None:
            return False
    return True


def _find(needle: str, text: str, start: int):
    """Index just past ``needle`` as a whole word at or after ``start``."""
    match = re.compile(rf"(?<!\w){re.escape(needle)}(?!\w)").search(text, start)
    return match.end() if match else None


def _sides(strokes: list[dict]) -> list[tuple]:
    """Lines drawn, with straight continuations merged into one side."""
    sides: list[list] = []
    for s in strokes:
        start, end = (s["x1"], s["y1"]), (s["x2"], s["y2"])
        if math.dist(start, end) < 0.5:
            continue
        heading = math.degrees(math.atan2(end[1] - start[1], end[0] - start[0]))
        if sides and math.dist(sides[-1][1], start) < 1 and _angle(sides[-1][2], heading) < 1:
            sides[-1][1] = end
        else:
            sides.append([start, end, heading])
    return [tuple(s) for s in sides]


def _angle(a: float, b: float) -> float:
    return abs((a - b + 180) % 360 - 180)


def draw_goals(strokes: list[dict], want: dict, lang: str | None = None) -> list[tuple[bool, str]]:
    """(met?, what to try) for each picture goal, in the order of the labels."""
    sides = _sides([s for s in strokes if s["op"] == "line"])
    out = []
    if "lines" in want:
        out.append((len(sides) >= want["lines"],
                    i18n.note(lang, "lines_n", f"I counted {len(sides)} line{'' if len(sides) == 1 else 's'}.",
                              n=len(sides))))
    if "corner" in want:
        turns = [_angle(a[2], b[2]) for a, b in zip(sides, sides[1:])]
        ok = bool(turns) and all(abs(t - want["corner"]) < 2 for t in turns)
        wrong = next((t for t in turns if abs(t - want["corner"]) >= 2), None)
        note = (i18n.note(lang, "corner_wrong", f"One corner turns {round(wrong)}.", n=round(wrong))
                if wrong is not None else i18n.note(lang, "add_turn", "Add a turn."))
        out.append((ok, note))
    if want.get("closed"):
        ok = bool(sides) and math.dist(sides[0][0], sides[-1][1]) < 2
        out.append((ok, i18n.note(lang, "not_closed", "The pen did not get back to where it began.")))
    if "circles" in want:
        spots = {(round(s["x"]), round(s["y"]), round(s["r"])) for s in strokes
                 if s["op"] == "circle"}
        out.append((len(spots) >= want["circles"],
                    i18n.note(lang, "circles_n", f"I counted {len(spots)} circle"
                              f"{'' if len(spots) == 1 else 's'} in different places.", n=len(spots))))
    if "colors" in want:
        colours = {s.get("c", "").lower() for s in strokes if s["op"] in ("line", "circle", "dot")}
        out.append((len(colours) >= want["colors"],
                    i18n.note(lang, "colors_n", f"I counted {len(colours)} colour"
                              f"{'' if len(colours) == 1 else 's'}.", n=len(colours))))
    return out


def run_with_answers(sandbox, python: str, answers: list[str], map_error, seconds: float = 30):
    """Run a program to the end, typing ``answers`` whenever it asks."""
    run = sandbox.start(python, map_error)
    waiting = list(answers)
    seen = 0
    deadline = time.monotonic() + seconds
    while True:
        with run.cond:
            if len(run.events) <= seen:
                run.cond.wait(0.2)
            batch = run.events[seen:]
        seen += len(batch)
        for event in batch:
            if event["type"] == "input":
                if waiting:
                    run.send_input(waiting.pop(0))
                else:
                    run.stop()  # it asked more often than the lesson expects
            elif event["type"] == "exit":
                return run
        if time.monotonic() > deadline:
            run.stop()


def grade(lesson: dict, result, profile: Profile, source: str, sandbox,
          lang: str | None = None) -> dict:
    tree = ast.parse(result.python)
    cases = lesson["cases"] or [_says()]
    strokes: list[dict] = []
    output = ""
    error = None
    words_ok, words_note = True, ""
    for case in cases:
        run = run_with_answers(sandbox, result.python, case["inputs"],
                               lambda raw: friendly(raw, result, profile, source))
        said = "".join(e["text"] for e in run.events if e["type"] == "stdout")
        if not output:
            output = said
            strokes = [e["cmd"] for e in run.events if e["type"] == "draw"]
        if run.status != "ok":
            error = run.error()
            if run.status == "stopped":
                words_ok, words_note = False, i18n.note(
                    lang, "asked_more", "The program asked more questions than expected.")
            else:
                words_ok, words_note = False, i18n.note(
                    lang, "not_finished", "The program did not finish.")
            break
        if lesson["cases"] and not output_matches(said, case):
            words_ok = False
            typed = ", ".join(case["inputs"])
            words_note = (i18n.note(lang, "typed", f"When I typed  {typed}  it did not match.",
                                    typed=typed) if typed else "")
            if case["expect"]:
                words_note += " " + i18n.note(lang, "expected", "Expected:") + " " + " / ".join(case["expect"][:6])
                words_note += " …" if len(case["expect"]) > 6 else ""
            output = said
            break

    results: list[tuple[bool, str]] = []
    if lesson["cases"]:
        results.append((words_ok, words_note.strip()))
    if lesson["draw"]:
        results.extend(draw_goals(strokes, lesson["draw"], lang))
    results.extend((_uses(tree, need), "") for need in lesson["need"])
    checks = [{"label": label, "ok": ok, "note": "" if ok else note}
              for label, (ok, note) in zip(_goal_labels(lesson, profile, lang), results)]
    return {
        "passed": error is None and all(c["ok"] for c in checks),
        "checks": checks, "error": error, "output": output[:4000],
        "strokes": strokes[:3000],
    }
