"""Built-in language packs and example programs."""

from __future__ import annotations

import json
import os

from .profile import Profile

PRESET_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presets")
PRESET_ORDER = ["python", "kids", "hinglish", "hindi", "spanish", "french",
                "chinese", "arabic", "russian", "emoji"]


def load_presets() -> dict[str, Profile]:
    """Every *.json file in presets/ is a language pack. Drop a file in to add one."""
    found = {}
    for filename in sorted(os.listdir(PRESET_DIR)):
        if not filename.endswith(".json"):
            continue
        with open(os.path.join(PRESET_DIR, filename), encoding="utf-8") as fh:
            profile = Profile.from_dict(json.load(fh), builtin=True)
        if profile.id:
            found[profile.id] = profile
    ordered = {pid: found.pop(pid) for pid in PRESET_ORDER if pid in found}
    ordered.update(found)
    return ordered


# Examples are written once in Python and shown in whatever language is active.
EXAMPLES = [
    {"id": "hello", "title": "Hello", "code": '''\
# Say hello, then ask a question
print("Hello, world!")
name = input("What is your name? ")
print("Nice to meet you,", name)
'''},
    {"id": "maths", "title": "Numbers", "code": '''\
# Variables remember things
apples = 7
friends = 3
print("Apples:", apples)
print("Each friend gets", apples // friends)
print("Left over:", apples % friends)
print("Biggest:", max(apples, friends), " Smallest:", min(apples, friends))
'''},
    {"id": "decide", "title": "Decisions", "code": '''\
# Choose what to do
age = int(input("How old are you? "))
if age < 13:
    print("You are a kid")
elif age < 20:
    print("You are a teenager")
else:
    print("You are a grown-up")

if age >= 18 and age < 100:
    print("You can vote")
'''},
    {"id": "loops", "title": "Loops", "code": '''\
# Repeat things
for i in range(1, 6):
    print("Round", i)

count = 3
while count > 0:
    print(count, "...")
    count = count - 1
print("Lift off!")
'''},
    {"id": "functions", "title": "Functions", "code": '''\
# Teach the computer a new trick
def add(a, b):
    return a + b

def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

print("2 + 3 =", add(2, 3))
for n in range(1, 7):
    print(n, "! =", factorial(n))
'''},
    {"id": "lists", "title": "Lists", "code": '''\
# A list keeps many things in order
fruits = ["mango", "apple", "banana"]
fruits.append("grape")
fruits.sort()
print("I have", len(fruits), "fruits")
for fruit in fruits:
    print("-", fruit.upper())

marks = [72, 88, 95, 61]
print("Total:", sum(marks), " Best:", max(marks))
'''},
    {"id": "fizzbuzz", "title": "FizzBuzz", "code": '''\
# A classic puzzle
for n in range(1, 16):
    if n % 15 == 0:
        print("FizzBuzz")
    elif n % 3 == 0:
        print("Fizz")
    elif n % 5 == 0:
        print("Buzz")
    else:
        print(n)
'''},
    {"id": "guess", "title": "Guessing game", "code": '''\
# Guess the secret number
import random

secret = random.randint(1, 20)
tries = 0
while True:
    guess = int(input("Guess a number from 1 to 20: "))
    tries = tries + 1
    if guess < secret:
        print("Too small")
    elif guess > secret:
        print("Too big")
    else:
        print("You got it in", tries, "tries!")
        break
'''},
    {"id": "table", "title": "Times table", "code": '''\
# Print a multiplication table
number = 7
for i in range(1, 11):
    print(f"{number} x {i} = {number * i}")
'''},
    {"id": "safe", "title": "Catching errors", "code": '''\
# Programs can recover from mistakes
def divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        print("Cannot divide by zero!")
        return None

print(divide(10, 2))
print(divide(5, 0))
'''},
    {"id": "pets", "title": "Classes", "code": '''\
# Make your own kind of thing
class Pet:
    def __init__(self, name, sound):
        self.name = name
        self.sound = sound

    def speak(self):
        print(self.name, "says", self.sound)

pets = [Pet("Tommy", "Woof"), Pet("Kitty", "Meow")]
for pet in pets:
    pet.speak()
'''},
    {"id": "square", "group": "Drawing", "title": "Square", "code": '''\
# Four sides, four turns
for side in range(4):
    forward(100)
    turn_right(90)
'''},
    {"id": "star", "group": "Drawing", "title": "Gold star", "code": '''\
# A star turns 144 at every point
pen_color("orange")
pen_width(6)
pen_up()
jump_to(-90, 30)
turn_right(90)
pen_down()
for side in range(5):
    forward(180)
    turn_right(144)
'''},
    {"id": "flower", "group": "Drawing", "title": "Flower", "code": '''\
# Circles around the middle make petals
pen_color("hotpink")
for petal in range(8):
    pen_up()
    forward(55)
    pen_down()
    circle(35)
    pen_up()
    backward(55)
    turn_right(45)
pen_color("gold")
dot(60)
'''},
    {"id": "spiral", "group": "Drawing", "title": "Rainbow spiral", "code": '''\
# Each side is a little longer
colors = ["tomato", "orange", "gold", "seagreen", "royalblue", "purple"]
for i in range(60):
    pen_color(colors[i % 6])
    forward(i * 3)
    turn_right(59)
'''},
    {"id": "house", "group": "Drawing", "title": "A little house", "code": '''\
# Walls first, then the roof
def wall():
    for side in range(4):
        forward(100)
        turn_right(90)

pen_up()
jump_to(-50, -80)
pen_down()
pen_color("brown")
wall()
forward(100)
turn_right(30)
pen_color("tomato")
for side in range(3):
    forward(100)
    turn_right(120)
'''},
    {"id": "quiz", "group": "Games", "title": "Mini quiz", "code": '''\
# Score a point for each right answer
score = 0

answer = input("What is 6 + 7? ")
if answer == "13":
    print("Yes!")
    score = score + 1
else:
    print("It is 13")

answer = input("How many legs does a spider have? ")
if answer == "8":
    print("Yes!")
    score = score + 1
else:
    print("It has 8")

print("You scored", score, "out of 2")
'''},
    {"id": "rps", "group": "Games", "title": "Rock paper scissors", "code": '''\
# Play against the computer
import random

moves = ["rock", "paper", "scissors"]
you = input("rock, paper or scissors? ")
computer = random.choice(moves)
print("I chose", computer)

if you == computer:
    print("A draw!")
elif you == "rock" and computer == "scissors":
    print("You win!")
elif you == "paper" and computer == "rock":
    print("You win!")
elif you == "scissors" and computer == "paper":
    print("You win!")
else:
    print("I win!")
'''},
    {"id": "dice", "group": "Games", "title": "Roll the dice", "code": '''\
# Two dice, three rolls
import random

for turn in range(3):
    first = random.randint(1, 6)
    second = random.randint(1, 6)
    print("You rolled", first, "and", second)
    if first == second:
        print("Double!")
'''},
]

# Small pieces a learner can click into the editor.
BLOCKS = [
    {"id": "say", "group": "Talk", "title": "Say something", "code": 'print("Hello!")'},
    {"id": "ask", "group": "Talk", "title": "Ask a question",
     "code": 'answer = input("What is your name? ")\nprint("Hi", answer)'},
    {"id": "box", "group": "Remember", "title": "Make a box", "code": 'score = 10'},
    {"id": "bump", "group": "Remember", "title": "Add one to a box", "code": 'score = score + 1'},
    {"id": "number", "group": "Remember", "title": "Ask for a number",
     "code": 'age = int(input("How old are you? "))'},
    {"id": "if", "group": "Decide", "title": "Only if…",
     "code": 'if score > 5:\n    print("Big!")'},
    {"id": "ifelse", "group": "Decide", "title": "This or that",
     "code": 'if score > 5:\n    print("Big!")\nelse:\n    print("Small!")'},
    {"id": "repeat", "group": "Repeat", "title": "Do it 5 times",
     "code": 'for i in range(5):\n    print("Again!")'},
    {"id": "while", "group": "Repeat", "title": "Keep going while…",
     "code": 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1'},
    {"id": "forward", "group": "Draw", "title": "Move forward", "code": 'forward(60)'},
    {"id": "right", "group": "Draw", "title": "Turn right", "code": 'turn_right(90)'},
    {"id": "left", "group": "Draw", "title": "Turn left", "code": 'turn_left(90)'},
    {"id": "color", "group": "Draw", "title": "Pen colour", "code": 'pen_color("tomato")'},
    {"id": "circle", "group": "Draw", "title": "Circle", "code": 'circle(40)'},
    {"id": "squareloop", "group": "Draw", "title": "A square",
     "code": 'for side in range(4):\n    forward(80)\n    turn_right(90)'},
    {"id": "list", "group": "Lists", "title": "Make a list",
     "code": 'fruits = ["mango", "apple"]'},
    {"id": "append", "group": "Lists", "title": "Add to the list",
     "code": 'fruits.append("banana")'},
    {"id": "each", "group": "Lists", "title": "For each thing",
     "code": 'for fruit in fruits:\n    print(fruit)'},
    {"id": "def", "group": "Tricks", "title": "Teach a command",
     "code": 'def cheer():\n    print("Hooray!")\n\ncheer()'},
    {"id": "random", "group": "Surprise", "title": "Lucky number",
     "code": 'import random\nluck = random.randint(1, 6)\nprint(luck)'},
    {"id": "wait", "group": "Surprise", "title": "Wait a second",
     "code": 'import time\ntime.sleep(1)'},
]
