/* Chapters: topics are [title, explanation, commented example]. A challenge has steps [text, python check, hint] and solution lines for Logic Blocks. */
const CHAPTERS = [
{ title: 'Variables & Data Types', sub: 'Storing information', topics: [
  ['Variables', 'A variable is a name that remembers a value. You create one with =. You can change it later.', `# Store a value in a variable
level = 1
# Use the old value to make a new one
level = level + 1
print(level)  # shows 2`],
  ['Data types', 'Every value has a type. Common ones are int, float, str and bool. type() tells you which one you have.', `age = 20          # int: whole number
price = 9.5       # float: decimal number
name = "Asha"     # str: text
is_student = True # bool: True or False
print(type(age), type(price))
print(type(name), type(is_student))`],
  ['User input', 'input() asks the person a question. It always gives back text. Store the answer in a variable.', `# Ask a question and keep the answer
name = input("What is your name? ")
print("Hello,", name)`],
  ['Type conversion', 'int() and float() turn text into numbers. str() turns numbers into text. Convert input before doing maths.', `# input() gives text, so convert it
age = int(input("Your age: "))
print("Next year you will be", age + 1)`]],
  challenge: { name: 'Simple XP Calculator', steps: [
    ['Create a variable named `score` set to 50', `_seen("score", 50)`, 'A variable is a labelled box. What name goes on the label, and what goes inside?'],
    ['Make `bonus` equal 25 and add it to `score`', `bonus == 25 and score == 75`, 'What could the right side of the line look like if score should grow by bonus?'],
    ['Print `Total XP:` followed by `score`', `"Total XP: 75" in _out and "score" in _src`, 'You want words and then a number. How could you give print two separate things?']],
    lines: ['score = 50', 'bonus = 25', 'score = score + bonus', 'print("Total XP:", score)'] } },
{ title: 'Operators & Conditions', sub: 'Calculations and decision making', topics: [
  ['Arithmetic', 'Python can add, subtract, multiply and divide. // divides and drops the remainder. % gives the remainder.', `print(7 + 2, 7 - 2, 7 * 2)
print(7 / 2)   # 3.5
print(7 // 2)  # 3, whole part only
print(7 % 2)   # 1, the remainder
print(7 ** 2)  # 49, power`],
  ['Comparisons', 'Comparisons ask a yes or no question. The answer is True or False. Use == to compare and = to store.', `marks = 72
print(marks > 50)    # True
print(marks == 100)  # False
print(marks != 0)    # True`],
  ['if, elif, else', 'An if block runs only when its test is True. elif tries another test. else catches everything left over.', `temp = 31
if temp > 30:
    print("Hot")     # indented lines belong to the if
elif temp > 20:
    print("Pleasant")
else:
    print("Cold")`],
  ['Logical operators', 'and needs both tests to be True. or needs at least one. not flips the answer.', `age = 19
has_id = True
if age >= 18 and has_id:
    print("Entry allowed")
print(not has_id)  # False`]],
  challenge: { name: 'Grade checker', steps: [
    ['Create `marks` set to 72', `marks == 72`, 'Which line stores a number under a name?'],
    ['Set `grade` to "Pass" if marks is at least 40, else "Fail"', `grade == "Pass" and "if " in _src and "else" in _src`, 'What two roads can the program take, and what goes in the test?'],
    ['Print `grade`', `"Pass" in _out`, 'How do you show a variable on screen?']],
    lines: ['marks = 72', 'if marks >= 40:', '    grade = "Pass"', 'else:', '    grade = "Fail"', 'print(grade)'] } },
{ title: 'Loops', sub: 'Repeating tasks', topics: [
  ['for loops', 'A for loop repeats once for each item. The indented block is what repeats.', `# Visit each letter in a word
for letter in "code":
    print(letter)`],
  ['range()', 'range() makes a run of numbers. It stops just before the end number.', `for i in range(3):        # 0, 1, 2
    print(i)
for i in range(2, 11, 2): # 2, 4, 6, 8, 10
    print(i)`],
  ['while loops', 'A while loop repeats as long as its test is True. Change something inside so it can stop.', `count = 3
while count > 0:
    print(count)
    count = count - 1  # moves towards stopping
print("Go!")`],
  ['break and continue', 'break leaves the loop early. continue skips to the next round.', `for n in range(1, 10):
    if n == 3:
        continue  # skip 3
    if n == 6:
        break     # stop at 6
    print(n)`]],
  challenge: { name: 'Add 1 to 10', steps: [
    ['Start `total` at 0', `_seen("total", 0)`, 'Where should a running total begin?'],
    ['Use a `for` loop to add 1 to 10 into `total`', `total == 55 and "for " in _src`, 'Which range includes 10? Remember where range stops.'],
    ['Print `total`', `"55" in _out`, 'Should the print be inside the loop or after it?']],
    lines: ['total = 0', 'for i in range(1, 11):', '    total = total + i', 'print(total)'] } },
{ title: 'Data Structures', sub: 'Lists, tuples, sets, dictionaries', topics: [
  ['Lists', 'A list holds items in order. You can add, change and remove them. Counting starts at 0.', `colors = ["red", "green"]
colors.append("blue")  # add to the end
print(colors[0])       # first item
print(len(colors))     # how many`],
  ['Tuples', 'A tuple is like a list that cannot change. Use it for values that belong together.', `point = (4, 7)
x, y = point  # unpack into two names
print(x, y)`],
  ['Sets', 'A set keeps only unique items. It has no order.', `ids = {1, 2, 2, 3}
print(ids)       # {1, 2, 3}
ids.add(4)
print(2 in ids)  # True`],
  ['Dictionaries', 'A dictionary stores pairs of key and value. You look things up by key.', `ages = {"Ravi": 21, "Meena": 22}
ages["Asha"] = 20  # add a pair
for name, age in ages.items():
    print(name, age)`]],
  challenge: { name: 'Fruit basket', steps: [
    ['Make a list `fruits` with "apple" and "mango"', `"apple" in fruits and "mango" in fruits and isinstance(fruits, list)`, 'Which brackets make a list?'],
    ['Append "banana" to it', `"banana" in fruits and "append" in _src`, 'Which list method adds to the end?'],
    ['Print how many fruits there are', `str(len(fruits)) in _out and "len" in _src`, 'Which built-in function counts items?']],
    lines: ['fruits = ["apple", "mango"]', 'fruits.append("banana")', 'print(len(fruits))'] } },
{ title: 'Functions', sub: 'Reusable code and logic', topics: [
  ['Defining a function', 'A function is a named block of code. def creates it. It runs only when you call it.', `def greet():
    print("Namaste!")

greet()  # call it
greet()  # and again`],
  ['Parameters and return', 'Parameters are the inputs of a function. return sends a result back.', `def add(a, b):
    return a + b

result = add(2, 3)
print(result)  # 5`],
  ['Default values', 'A parameter can have a default. It is used when you give nothing.', `def welcome(name="friend"):
    print("Welcome,", name)

welcome()
welcome("Lucky")`],
  ['Scope and lambda', 'Names made inside a function stay inside it. lambda writes a tiny function in one line.', `def f():
    x = 10       # local to f
    return x

square = lambda n: n * n
print(f(), square(5))`]],
  challenge: { name: 'Area function', steps: [
    ['Define `area(width, height)`', `callable(area)`, 'What keyword starts a function?'],
    ['Return width times height', `area(3, 4) == 12 and area(5, 5) == 25`, 'What is the difference between showing a value and handing it back?'],
    ['Print `area(3, 4)`', `"12" in _out`, 'How do you call a function and show the result?']],
    lines: ['def area(width, height):', '    return width * height', 'print(area(3, 4))'] } },
{ title: 'Strings & File Handling', sub: 'Working with text and files', topics: [
  ['String methods', 'Strings have built-in tools. They give back a new string and leave the old one alone.', `text = "  python is fun  "
clean = text.strip()        # remove outer spaces
print(clean.upper())
print(clean.replace("fun", "great"))
print(clean.split())        # list of words`],
  ['Slicing', 'A slice takes part of a string. The end position is not included.', `word = "CodeStep"
print(word[0:4])   # Code
print(word[4:])    # Step
print(word[::-1])  # reversed`],
  ['Writing files', 'open() with "w" creates a file for writing. with closes it for you. Files here are temporary and reset on each run.', `with open("hello.txt", "w") as f:
    f.write("First line\\n")
    f.write("Second line\\n")
print("Saved")`],
  ['Reading files', 'open() reads a file by default. You can loop over it line by line.', `with open("pets.txt", "w") as f:
    f.write("cat\\ndog\\n")

with open("pets.txt") as f:
    for line in f:
        print(line.strip())`]],
  challenge: { name: 'Shout a note', steps: [
    ['Write "learn daily" into `note.txt`', `open("note.txt").read().strip() == "learn daily"`, 'Which mode lets you write to a file?'],
    ['Read it back into `text`', `text.strip() == "learn daily"`, 'Which method gives the whole file as one string?'],
    ['Print `text` in capitals', `"LEARN DAILY" in _out and "upper" in _src`, 'Which string method changes the case?']],
    lines: ['with open("note.txt", "w") as f:', '    f.write("learn daily")', 'with open("note.txt") as f:', '    text = f.read()', 'print(text.upper())'] } },
{ title: 'Object-Oriented Programming', sub: 'Classes and objects', topics: [
  ['Classes and objects', 'A class is a blueprint. An object is one thing built from it.', `class Dog:
    pass              # empty for now

tommy = Dog()         # make an object
tommy.name = "Tommy"
print(tommy.name)`],
  ['__init__', '__init__ runs when an object is created. self means this particular object.', `class Student:
    def __init__(self, name, course):
        self.name = name
        self.course = course

s = Student("Lucky", "Python")
print(s.name, s.course)`],
  ['Methods', 'A method is a function that belongs to a class. It can read and change the object.', `class Counter:
    def __init__(self):
        self.n = 0
    def tick(self):
        self.n += 1

c = Counter()
c.tick()
c.tick()
print(c.n)  # 2`],
  ['Inheritance', 'A child class gets everything the parent has. It can replace parts of it.', `class Animal:
    def speak(self):
        print("...")

class Cat(Animal):
    def speak(self):  # replaces the parent method
        print("Meow")

Cat().speak()`]],
  challenge: { name: 'Player class', steps: [
    ['Create a class `Player` that starts with `xp` 0', `Player().xp == 0`, 'Which special method sets starting values?'],
    ['Add a method `add_xp(points)`', `(lambda p: (p.add_xp(10), p.add_xp(5), p.xp == 15)[-1])(Player())`, 'Which value should the method change, and how do you reach it?'],
    ['Make a player, add 40 XP and print it', `"40" in _out`, 'What are the three actions, in order?']],
    lines: ['class Player:', '    def __init__(self):', '        self.xp = 0', '    def add_xp(self, points):', '        self.xp += points', 'p = Player()', 'p.add_xp(40)', 'print(p.xp)'] } },
{ title: 'Advanced Python', sub: 'Decorators, generators, modules', topics: [
  ['Comprehensions', 'A comprehension builds a list in one line. You can add a condition to filter.', `squares = [n * n for n in range(6)]
evens = [n for n in range(10) if n % 2 == 0]
print(squares)
print(evens)`],
  ['Decorators', 'A decorator wraps a function to add behaviour. Put @name above the function.', `def loud(func):
    def wrapper():
        print("Before")
        func()
        print("After")
    return wrapper

@loud
def hello():
    print("Hello")

hello()`],
  ['Generators', 'A generator gives values one at a time. yield pauses the function until the next value is asked for.', `def countdown(n):
    while n > 0:
        yield n   # hand out one value
        n -= 1

for x in countdown(3):
    print(x)`],
  ['Modules', 'A module is code you can import. Your own tabs are modules too: import tools loads tools.py.', `import math
from random import randint

print(math.sqrt(49))
print(randint(1, 6))  # dice roll`]],
  challenge: { name: 'Even generator', steps: [
    ['Write a generator `evens(limit)` using `yield`', `"yield" in _src and hasattr(evens(4), "__next__")`, 'Which keyword hands out one value and pauses?'],
    ['It gives 2, 4, 6 up to the limit', `list(evens(8)) == [2, 4, 6, 8]`, 'What range step gives only even numbers?'],
    ['Print `list(evens(10))`', `"[2, 4, 6, 8, 10]" in _out`, 'How do you collect all values of a generator?']],
    lines: ['def evens(limit):', '    for n in range(2, limit + 1, 2):', '        yield n', 'print(list(evens(10)))'] } }
];
