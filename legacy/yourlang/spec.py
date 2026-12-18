"""The canonical Python vocabulary that a profile can rename.

Every entry is (python_word, category, plain-language meaning). A profile maps
any of these to one or more words of the user's choosing; anything a profile
leaves out simply keeps its Python spelling.
"""

from __future__ import annotations

CATEGORIES = [
    ("keyword", "Keywords", "The grammar of the language"),
    ("constant", "Values", "Built-in values"),
    ("builtin", "Built-in tools", "Functions that are always available"),
    ("method", "Actions on things", "Used after a dot, like  mylist.append(3)"),
    ("exception", "Error names", "Kinds of errors you can catch"),
    ("module", "Toolboxes", "Modules you can import"),
    ("drawing", "Drawing", "Move a pen around to make pictures"),
]

SPEC = [
    # --- keywords -------------------------------------------------------
    ("if", "keyword", "do something only when a condition is true"),
    ("elif", "keyword", "otherwise, check another condition"),
    ("else", "keyword", "otherwise, do this instead"),
    ("for", "keyword", "repeat once for each item"),
    ("while", "keyword", "keep repeating as long as a condition is true"),
    ("break", "keyword", "leave the loop right now"),
    ("continue", "keyword", "skip to the next round of the loop"),
    ("pass", "keyword", "do nothing (a placeholder)"),
    ("def", "keyword", "create a function"),
    ("return", "keyword", "send a result back from a function"),
    ("lambda", "keyword", "a tiny one-line function"),
    ("class", "keyword", "create a new kind of object"),
    ("import", "keyword", "bring in a toolbox"),
    ("from", "keyword", "pick something out of a toolbox"),
    ("as", "keyword", "give something a nickname"),
    ("try", "keyword", "attempt something that might fail"),
    ("except", "keyword", "what to do if it failed"),
    ("finally", "keyword", "always do this at the end"),
    ("raise", "keyword", "cause an error on purpose"),
    ("with", "keyword", "use something and clean up afterwards"),
    ("and", "keyword", "both must be true"),
    ("or", "keyword", "at least one must be true"),
    ("not", "keyword", "the opposite"),
    ("in", "keyword", "is inside / goes through"),
    ("is", "keyword", "is the very same thing"),
    ("global", "keyword", "use a variable from outside the function"),
    ("nonlocal", "keyword", "use a variable from the enclosing function"),
    ("del", "keyword", "delete something"),
    ("assert", "keyword", "check that something is true"),
    ("yield", "keyword", "hand out one value at a time"),
    ("async", "keyword", "a function that can wait"),
    ("await", "keyword", "wait for a result"),
    ("match", "keyword", "compare a value against patterns"),
    ("case", "keyword", "one pattern inside match"),
    # --- constants ------------------------------------------------------
    ("True", "constant", "yes / correct"),
    ("False", "constant", "no / wrong"),
    ("None", "constant", "nothing at all"),
    # --- builtins -------------------------------------------------------
    ("print", "builtin", "show something on the screen"),
    ("input", "builtin", "ask the user to type something"),
    ("len", "builtin", "how many items / how long"),
    ("range", "builtin", "a run of numbers to count through"),
    ("int", "builtin", "a whole number"),
    ("float", "builtin", "a number with a decimal point"),
    ("str", "builtin", "text"),
    ("bool", "builtin", "true or false"),
    ("list", "builtin", "an ordered collection"),
    ("dict", "builtin", "a collection of name -> value pairs"),
    ("set", "builtin", "a collection with no repeats"),
    ("tuple", "builtin", "a fixed group of values"),
    ("type", "builtin", "what kind of thing is this"),
    ("abs", "builtin", "distance from zero"),
    ("min", "builtin", "the smallest"),
    ("max", "builtin", "the biggest"),
    ("sum", "builtin", "add everything up"),
    ("round", "builtin", "round a number"),
    ("sorted", "builtin", "a sorted copy"),
    ("reversed", "builtin", "the items back to front"),
    ("enumerate", "builtin", "items together with their position"),
    ("zip", "builtin", "pair up items from several lists"),
    ("map", "builtin", "apply a function to every item"),
    ("filter", "builtin", "keep only the items that pass a test"),
    ("any", "builtin", "is at least one true"),
    ("all", "builtin", "are all of them true"),
    ("isinstance", "builtin", "is this thing of that kind"),
    ("chr", "builtin", "number -> character"),
    ("ord", "builtin", "character -> number"),
    ("pow", "builtin", "raise to a power"),
    ("super", "builtin", "the parent class"),
    ("self", "builtin", "the object itself (inside a class)"),
    # --- methods (after a dot) -------------------------------------------
    ("append", "method", "add an item to the end of a list"),
    ("extend", "method", "add many items to a list"),
    ("insert", "method", "put an item at a position"),
    ("remove", "method", "take out an item by value"),
    ("pop", "method", "take out and give back an item"),
    ("clear", "method", "empty it"),
    ("sort", "method", "put the list in order"),
    ("reverse", "method", "flip the order of the list"),
    ("index", "method", "position of an item"),
    ("count", "method", "how many times it appears"),
    ("copy", "method", "make a copy"),
    ("keys", "method", "the names in a dict"),
    ("values", "method", "the values in a dict"),
    ("items", "method", "name/value pairs in a dict"),
    ("get", "method", "look up a name in a dict safely"),
    ("update", "method", "merge another dict in"),
    ("add", "method", "put an item in a set"),
    ("upper", "method", "TEXT IN CAPITALS"),
    ("lower", "method", "text in small letters"),
    ("title", "method", "Capitalise Each Word"),
    ("strip", "method", "trim spaces from the ends"),
    ("split", "method", "cut text into a list"),
    ("join", "method", "glue a list into text"),
    ("replace", "method", "swap one piece of text for another"),
    ("find", "method", "where a piece of text starts"),
    ("startswith", "method", "does the text begin with"),
    ("endswith", "method", "does the text end with"),
    ("isdigit", "method", "is the text only digits"),
    ("format", "method", "fill values into text"),
    ("sqrt", "method", "square root (math)"),
    ("randint", "method", "random whole number (random)"),
    ("choice", "method", "pick one at random (random)"),
    ("shuffle", "method", "mix up a list (random)"),
    ("sleep", "method", "wait some seconds (time)"),
    # --- exceptions -----------------------------------------------------
    ("Exception", "exception", "any error"),
    ("ValueError", "exception", "right kind of thing, wrong value"),
    ("TypeError", "exception", "wrong kind of thing"),
    ("ZeroDivisionError", "exception", "divided by zero"),
    ("IndexError", "exception", "position is outside the list"),
    ("KeyError", "exception", "name is not in the dict"),
    ("NameError", "exception", "unknown name"),
    # --- modules --------------------------------------------------------
    ("math", "module", "maths tools"),
    ("random", "module", "random numbers"),
    ("time", "module", "time and waiting"),
    # --- drawing (built into the playground) -----------------------------
    ("forward", "drawing", "move the pen ahead"),
    ("backward", "drawing", "move the pen back"),
    ("turn_right", "drawing", "turn clockwise (in degrees)"),
    ("turn_left", "drawing", "turn the other way (in degrees)"),
    ("pen_color", "drawing", "choose the colour of the pen"),
    ("pen_width", "drawing", "choose how thick the line is"),
    ("pen_up", "drawing", "lift the pen: move without drawing"),
    ("pen_down", "drawing", "put the pen back on the paper"),
    ("circle", "drawing", "draw a circle around the pen"),
    ("dot", "drawing", "stamp a filled dot"),
    ("jump_to", "drawing", "jump to a spot (x, y)"),
    ("go_home", "drawing", "jump back to the middle, facing up"),
]

SPEC_INDEX = {word: (cat, desc) for word, cat, desc in SPEC}
SPEC_WORDS = frozenset(SPEC_INDEX)

# Words that can never follow a dot in Python.
KEYWORD_LIKE = frozenset(w for w, c, _ in SPEC if c in ("keyword", "constant"))

# Statement-starting words that own a block.
BLOCK_KEYWORDS = frozenset(
    "if elif else for while def class try except finally with match case async".split()
)
# Block keywords that may be followed directly by the block (no expression).
BARE_BLOCK_KEYWORDS = frozenset(("else", "try", "finally", "except"))


def spec_payload() -> dict:
    """JSON-friendly description of the vocabulary for the frontend."""
    return {
        "categories": [{"id": c, "label": l, "help": h} for c, l, h in CATEGORIES],
        "words": [{"py": w, "cat": c, "desc": d} for w, c, d in SPEC],
    }
