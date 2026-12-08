import type { Level } from "@/family/rules";

export interface Letter {
  upper: string;
  lower: string;
  word: string;
  emoji: string;
}

export const letters: Letter[] = [
  { upper: "A", lower: "a", word: "Apple", emoji: "🍎" },
  { upper: "B", lower: "b", word: "Ball", emoji: "⚽" },
  { upper: "C", lower: "c", word: "Cat", emoji: "🐱" },
  { upper: "D", lower: "d", word: "Dog", emoji: "🐕" },
  { upper: "E", lower: "e", word: "Elephant", emoji: "🐘" },
  { upper: "F", lower: "f", word: "Fish", emoji: "🐟" },
  { upper: "G", lower: "g", word: "Grapes", emoji: "🍇" },
  { upper: "H", lower: "h", word: "House", emoji: "🏠" },
  { upper: "I", lower: "i", word: "Ice cream", emoji: "🍦" },
  { upper: "J", lower: "j", word: "Juice", emoji: "🧃" },
  { upper: "K", lower: "k", word: "Kite", emoji: "🪁" },
  { upper: "L", lower: "l", word: "Lion", emoji: "🦁" },
  { upper: "M", lower: "m", word: "Moon", emoji: "🌙" },
  { upper: "N", lower: "n", word: "Nest", emoji: "🪺" },
  { upper: "O", lower: "o", word: "Orange", emoji: "🍊" },
  { upper: "P", lower: "p", word: "Penguin", emoji: "🐧" },
  { upper: "Q", lower: "q", word: "Queen", emoji: "👑" },
  { upper: "R", lower: "r", word: "Rainbow", emoji: "🌈" },
  { upper: "S", lower: "s", word: "Sun", emoji: "☀️" },
  { upper: "T", lower: "t", word: "Tree", emoji: "🌳" },
  { upper: "U", lower: "u", word: "Umbrella", emoji: "☂️" },
  { upper: "V", lower: "v", word: "Violin", emoji: "🎻" },
  { upper: "W", lower: "w", word: "Water", emoji: "💧" },
  { upper: "X", lower: "x", word: "Xylophone", emoji: "🎵" },
  { upper: "Y", lower: "y", word: "Yellow", emoji: "💛" },
  { upper: "Z", lower: "z", word: "Zebra", emoji: "🦓" },
];

export interface VocabWord {
  english: string;
  hebrew: string;
  emoji: string;
  category: string;
  difficulty?: Level;
}

export const vocabularyWords: VocabWord[] = [
  // Animals (14)
  { english: "Dog", hebrew: "כלב", emoji: "🐕", category: "Animals", difficulty: "easy" },
  { english: "Cat", hebrew: "חתול", emoji: "🐱", category: "Animals", difficulty: "easy" },
  { english: "Bird", hebrew: "ציפור", emoji: "🐦", category: "Animals", difficulty: "easy" },
  { english: "Fish", hebrew: "דג", emoji: "🐟", category: "Animals", difficulty: "easy" },
  { english: "Duck", hebrew: "ברווז", emoji: "🦆", category: "Animals", difficulty: "easy" },
  { english: "Horse", hebrew: "סוס", emoji: "🐴", category: "Animals", difficulty: "medium" },
  { english: "Rabbit", hebrew: "ארנב", emoji: "🐰", category: "Animals", difficulty: "medium" },
  { english: "Lion", hebrew: "אריה", emoji: "🦁", category: "Animals", difficulty: "medium" },
  { english: "Bear", hebrew: "דוב", emoji: "🐻", category: "Animals", difficulty: "medium" },
  { english: "Cow", hebrew: "פרה", emoji: "🐄", category: "Animals", difficulty: "medium" },
  { english: "Elephant", hebrew: "פיל", emoji: "🐘", category: "Animals", difficulty: "hard" },
  { english: "Monkey", hebrew: "קוף", emoji: "🐒", category: "Animals", difficulty: "hard" },
  { english: "Butterfly", hebrew: "פרפר", emoji: "🦋", category: "Animals", difficulty: "hard" },
  { english: "Turtle", hebrew: "צב", emoji: "🐢", category: "Animals", difficulty: "expert" },
  { english: "Sheep", hebrew: "כבשה", emoji: "🐑", category: "Animals", difficulty: "medium" },
  { english: "Pig", hebrew: "חזיר", emoji: "🐷", category: "Animals", difficulty: "easy" },
  { english: "Frog", hebrew: "צפרדע", emoji: "🐸", category: "Animals", difficulty: "hard" },
  { english: "Snake", hebrew: "נחש", emoji: "🐍", category: "Animals", difficulty: "hard" },
  // Food (12)
  { english: "Apple", hebrew: "תפוח", emoji: "🍎", category: "Food", difficulty: "easy" },
  { english: "Banana", hebrew: "בננה", emoji: "🍌", category: "Food", difficulty: "easy" },
  { english: "Milk", hebrew: "חלב", emoji: "🥛", category: "Food", difficulty: "easy" },
  { english: "Water", hebrew: "מים", emoji: "💧", category: "Food", difficulty: "easy" },
  { english: "Pizza", hebrew: "פיצה", emoji: "🍕", category: "Food", difficulty: "easy" },
  { english: "Bread", hebrew: "לחם", emoji: "🍞", category: "Food", difficulty: "medium" },
  { english: "Egg", hebrew: "ביצה", emoji: "🥚", category: "Food", difficulty: "medium" },
  { english: "Rice", hebrew: "אורז", emoji: "🍚", category: "Food", difficulty: "medium" },
  { english: "Cake", hebrew: "עוגה", emoji: "🎂", category: "Food", difficulty: "medium" },
  { english: "Cheese", hebrew: "גבינה", emoji: "🧀", category: "Food", difficulty: "hard" },
  { english: "Chicken", hebrew: "עוף", emoji: "🍗", category: "Food", difficulty: "hard" },
  { english: "Ice cream", hebrew: "גלידה", emoji: "🍦", category: "Food", difficulty: "easy" },
  { english: "Candy", hebrew: "סוכריה", emoji: "🍬", category: "Food", difficulty: "medium" },
  { english: "Juice", hebrew: "מיץ", emoji: "🧃", category: "Food", difficulty: "easy" },
  { english: "Soup", hebrew: "מרק", emoji: "🍲", category: "Food", difficulty: "hard" },
  { english: "Salad", hebrew: "סלט", emoji: "🥗", category: "Food", difficulty: "hard" },
  { english: "Cookie", hebrew: "עוגיה", emoji: "🍪", category: "Food", difficulty: "medium" },
  // Colors (10)
  { english: "Red", hebrew: "אדום", emoji: "🔴", category: "Colors", difficulty: "easy" },
  { english: "Blue", hebrew: "כחול", emoji: "🔵", category: "Colors", difficulty: "easy" },
  { english: "White", hebrew: "לבן", emoji: "⬜", category: "Colors", difficulty: "easy" },
  { english: "Black", hebrew: "שחור", emoji: "⬛", category: "Colors", difficulty: "easy" },
  { english: "Green", hebrew: "ירוק", emoji: "🟢", category: "Colors", difficulty: "medium" },
  { english: "Yellow", hebrew: "צהוב", emoji: "🟡", category: "Colors", difficulty: "medium" },
  { english: "Orange", hebrew: "כתום", emoji: "🟠", category: "Colors", difficulty: "medium" },
  { english: "Pink", hebrew: "ורוד", emoji: "💗", category: "Colors", difficulty: "hard" },
  { english: "Purple", hebrew: "סגול", emoji: "🟣", category: "Colors", difficulty: "hard" },
  { english: "Brown", hebrew: "חום", emoji: "🟤", category: "Colors", difficulty: "expert" },
  // Family (8)
  { english: "Mother", hebrew: "אמא", emoji: "👩", category: "Family", difficulty: "easy" },
  { english: "Father", hebrew: "אבא", emoji: "👨", category: "Family", difficulty: "easy" },
  { english: "Baby", hebrew: "תינוק", emoji: "👶", category: "Family", difficulty: "easy" },
  { english: "Brother", hebrew: "אח", emoji: "👦", category: "Family", difficulty: "medium" },
  { english: "Sister", hebrew: "אחות", emoji: "👧", category: "Family", difficulty: "medium" },
  { english: "Family", hebrew: "משפחה", emoji: "👨‍👩‍👧‍👦", category: "Family", difficulty: "hard" },
  { english: "Friend", hebrew: "חבר", emoji: "🤝", category: "Family", difficulty: "hard" },
  { english: "Grandma", hebrew: "סבתא", emoji: "👵", category: "Family", difficulty: "expert" },
  { english: "Grandpa", hebrew: "סבא", emoji: "👴", category: "Family", difficulty: "expert" },
  { english: "Boy", hebrew: "ילד", emoji: "👦", category: "Family", difficulty: "easy" },
  { english: "Girl", hebrew: "ילדה", emoji: "👧", category: "Family", difficulty: "easy" },
  // Body (10)
  { english: "Head", hebrew: "ראש", emoji: "🗣️", category: "Body", difficulty: "easy" },
  { english: "Hand", hebrew: "יד", emoji: "✋", category: "Body", difficulty: "easy" },
  { english: "Nose", hebrew: "אף", emoji: "👃", category: "Body", difficulty: "medium" },
  { english: "Eye", hebrew: "עין", emoji: "👁️", category: "Body", difficulty: "medium" },
  { english: "Ear", hebrew: "אוזן", emoji: "👂", category: "Body", difficulty: "medium" },
  { english: "Mouth", hebrew: "פה", emoji: "👄", category: "Body", difficulty: "hard" },
  { english: "Foot", hebrew: "רגל", emoji: "🦶", category: "Body", difficulty: "hard" },
  { english: "Hair", hebrew: "שיער", emoji: "💇", category: "Body", difficulty: "hard" },
  { english: "Finger", hebrew: "אצבע", emoji: "☝️", category: "Body", difficulty: "expert" },
  { english: "Teeth", hebrew: "שיניים", emoji: "🦷", category: "Body", difficulty: "expert" },
  // School (10)
  { english: "Book", hebrew: "ספר", emoji: "📖", category: "School", difficulty: "easy" },
  { english: "Pen", hebrew: "עט", emoji: "🖊️", category: "School", difficulty: "easy" },
  { english: "Bag", hebrew: "תיק", emoji: "🎒", category: "School", difficulty: "easy" },
  { english: "Teacher", hebrew: "מורה", emoji: "👩‍🏫", category: "School", difficulty: "medium" },
  { english: "School", hebrew: "בית ספר", emoji: "🏫", category: "School", difficulty: "medium" },
  { english: "Pencil", hebrew: "עיפרון", emoji: "✏️", category: "School", difficulty: "medium" },
  { english: "Chair", hebrew: "כיסא", emoji: "🪑", category: "School", difficulty: "hard" },
  { english: "Table", hebrew: "שולחן", emoji: "", category: "School", difficulty: "hard" },
  { english: "Clock", hebrew: "שעון", emoji: "🕐", category: "School", difficulty: "hard" },
  { english: "Computer", hebrew: "מחשב", emoji: "💻", category: "School", difficulty: "expert" },
  { english: "Eraser", hebrew: "מחק", emoji: "", category: "School", difficulty: "hard" },
  { english: "Paper", hebrew: "נייר", emoji: "📄", category: "School", difficulty: "medium" },
  { english: "Student", hebrew: "תלמיד", emoji: "🧑‍🎓", category: "School", difficulty: "hard" },
  // Nature (10)
  { english: "Sun", hebrew: "שמש", emoji: "☀️", category: "Nature", difficulty: "easy" },
  { english: "Moon", hebrew: "ירח", emoji: "🌙", category: "Nature", difficulty: "easy" },
  { english: "Tree", hebrew: "עץ", emoji: "🌳", category: "Nature", difficulty: "easy" },
  { english: "Star", hebrew: "כוכב", emoji: "⭐", category: "Nature", difficulty: "medium" },
  { english: "Flower", hebrew: "פרח", emoji: "🌸", category: "Nature", difficulty: "medium" },
  { english: "Sea", hebrew: "ים", emoji: "🌊", category: "Nature", difficulty: "medium" },
  { english: "Rain", hebrew: "גשם", emoji: "🌧️", category: "Nature", difficulty: "hard" },
  { english: "Snow", hebrew: "שלג", emoji: "❄️", category: "Nature", difficulty: "hard" },
  { english: "Cloud", hebrew: "ענן", emoji: "☁️", category: "Nature", difficulty: "hard" },
  { english: "Mountain", hebrew: "הר", emoji: "⛰️", category: "Nature", difficulty: "expert" },
  { english: "River", hebrew: "נהר", emoji: "🏞️", category: "Nature", difficulty: "hard" },
  { english: "Wind", hebrew: "רוח", emoji: "💨", category: "Nature", difficulty: "medium" },
  { english: "Fire", hebrew: "אש", emoji: "🔥", category: "Nature", difficulty: "medium" },
  { english: "Sand", hebrew: "חול", emoji: "🏖️", category: "Nature", difficulty: "hard" },
  // Home (10)
  { english: "House", hebrew: "בית", emoji: "🏠", category: "Home", difficulty: "easy" },
  { english: "Ball", hebrew: "כדור", emoji: "⚽", category: "Home", difficulty: "easy" },
  { english: "Car", hebrew: "מכונית", emoji: "🚗", category: "Home", difficulty: "easy" },
  { english: "Door", hebrew: "דלת", emoji: "🚪", category: "Home", difficulty: "medium" },
  { english: "Bed", hebrew: "מיטה", emoji: "🛏️", category: "Home", difficulty: "medium" },
  { english: "Key", hebrew: "מפתח", emoji: "🔑", category: "Home", difficulty: "medium" },
  { english: "Window", hebrew: "חלון", emoji: "🪟", category: "Home", difficulty: "hard" },
  { english: "Phone", hebrew: "טלפון", emoji: "📱", category: "Home", difficulty: "hard" },
  { english: "Lamp", hebrew: "מנורה", emoji: "💡", category: "Home", difficulty: "hard" },
  { english: "Garden", hebrew: "גינה", emoji: "🌻", category: "Home", difficulty: "expert" },
  // Numbers (8)
  { english: "One", hebrew: "אחד", emoji: "1️⃣", category: "Numbers", difficulty: "easy" },
  { english: "Two", hebrew: "שניים", emoji: "2️⃣", category: "Numbers", difficulty: "easy" },
  { english: "Three", hebrew: "שלוש", emoji: "3️⃣", category: "Numbers", difficulty: "easy" },
  { english: "Four", hebrew: "ארבע", emoji: "4️⃣", category: "Numbers", difficulty: "medium" },
  { english: "Five", hebrew: "חמש", emoji: "5️⃣", category: "Numbers", difficulty: "medium" },
  { english: "Six", hebrew: "שש", emoji: "6️⃣", category: "Numbers", difficulty: "medium" },
  { english: "Seven", hebrew: "שבע", emoji: "7️⃣", category: "Numbers", difficulty: "hard" },
  { english: "Eight", hebrew: "שמונה", emoji: "8️⃣", category: "Numbers", difficulty: "hard" },
  { english: "Nine", hebrew: "תשע", emoji: "9️⃣", category: "Numbers", difficulty: "hard" },
  { english: "Ten", hebrew: "עשר", emoji: "🔟", category: "Numbers", difficulty: "hard" },
  // Actions (8)
  { english: "Run", hebrew: "לרוץ", emoji: "🏃", category: "Actions", difficulty: "easy" },
  { english: "Eat", hebrew: "לאכול", emoji: "🍽️", category: "Actions", difficulty: "easy" },
  { english: "Drink", hebrew: "לשתות", emoji: "🥤", category: "Actions", difficulty: "easy" },
  { english: "Sleep", hebrew: "לישון", emoji: "😴", category: "Actions", difficulty: "medium" },
  { english: "Play", hebrew: "לשחק", emoji: "🎮", category: "Actions", difficulty: "medium" },
  { english: "Read", hebrew: "לקרוא", emoji: "📚", category: "Actions", difficulty: "medium" },
  { english: "Write", hebrew: "לכתוב", emoji: "✍️", category: "Actions", difficulty: "hard" },
  { english: "Sing", hebrew: "לשיר", emoji: "🎤", category: "Actions", difficulty: "hard" },
  { english: "Jump", hebrew: "לקפוץ", emoji: "🤸", category: "Actions", difficulty: "medium" },
  { english: "Walk", hebrew: "ללכת", emoji: "🚶", category: "Actions", difficulty: "easy" },
  { english: "Swim", hebrew: "לשחות", emoji: "🏊", category: "Actions", difficulty: "hard" },
  { english: "Dance", hebrew: "לרקוד", emoji: "💃", category: "Actions", difficulty: "hard" },
  { english: "Cook", hebrew: "לבשל", emoji: "👨‍🍳", category: "Actions", difficulty: "hard" },
  { english: "Draw", hebrew: "לצייר", emoji: "🎨", category: "Actions", difficulty: "medium" },
  // Clothes (12)
  { english: "Pants", hebrew: "מכנסיים", emoji: "👖", category: "Clothes", difficulty: "medium" },
  { english: "Socks", hebrew: "גרביים", emoji: "🧦", category: "Clothes", difficulty: "hard" },
  { english: "Coat", hebrew: "מעיל", emoji: "🧥", category: "Clothes", difficulty: "hard" },
  { english: "Glasses", hebrew: "משקפיים", emoji: "👓", category: "Clothes", difficulty: "expert" },
  { english: "Watch", hebrew: "שעון יד", emoji: "⌚", category: "Clothes", difficulty: "hard" },
  { english: "Scarf", hebrew: "צעיף", emoji: "🧣", category: "Clothes", difficulty: "expert" },
  { english: "Boots", hebrew: "מגפיים", emoji: "🥾", category: "Clothes", difficulty: "expert" },
  { english: "Cap", hebrew: "כובע מצחייה", emoji: "🧢", category: "Clothes", difficulty: "medium" },
  { english: "Shoe", hebrew: "נעל", emoji: "👟", category: "Clothes", difficulty: "medium" },
  { english: "Hat", hebrew: "כובע", emoji: "🎩", category: "Clothes", difficulty: "medium" },
  { english: "Shirt", hebrew: "חולצה", emoji: "👕", category: "Clothes", difficulty: "hard" },
  { english: "Dress", hebrew: "שמלה", emoji: "👗", category: "Clothes", difficulty: "hard" },
  // Weather (6)
  { english: "Hot", hebrew: "חם", emoji: "🥵", category: "Weather", difficulty: "easy" },
  { english: "Cold", hebrew: "קר", emoji: "🥶", category: "Weather", difficulty: "easy" },
  { english: "Sunny", hebrew: "שמשי", emoji: "🌞", category: "Weather", difficulty: "medium" },
  { english: "Rainy", hebrew: "גשום", emoji: "🌧️", category: "Weather", difficulty: "hard" },
  { english: "Windy", hebrew: "סוער", emoji: "🌬️", category: "Weather", difficulty: "hard" },
  { english: "Snowy", hebrew: "מושלג", emoji: "🌨️", category: "Weather", difficulty: "expert" },
];

export const categoryLabels: Record<string, string> = {
  Animals: "חיות",
  Food: "אוכל",
  Colors: "צבעים",
  Family: "משפחה",
  Body: "גוף",
  School: "בית ספר",
  Nature: "טבע",
  Home: "בית",
  Numbers: "מספרים",
  Actions: "פעולות",
  Clothes: "בגדים",
  Weather: "מזג אוויר",
  Custom: "מותאם אישית",
  All: "הכל",
};

export function getCategoryLabel(cat: string): string {
  return categoryLabels[cat] ? `${cat} - ${categoryLabels[cat]}` : cat;
}

export interface ReadingSentence {
  sentence: string;
  hebrew: string;
  missingWord: string;
  options: string[];
}

// Each option set is the answer plus 5 distractors that never complete the sentence; Reading offers only these.
export const readingSentences: ReadingSentence[] = [
  { sentence: "The ___ is red.", hebrew: "ה___ אדום/אדומה.", missingWord: "apple", options: ["apple", "run", "eat", "read", "sing", "swim"] },
  { sentence: "I have a big ___.", hebrew: "יש לי ___ גדול.", missingWord: "dog", options: ["dog", "run", "eat", "is", "sing", "slowly"] },
  { sentence: "The cat is on the ___.", hebrew: "החתול על ה___.", missingWord: "table", options: ["table", "happy", "eat", "sing", "read", "slowly"] },
  { sentence: "She can ___ very fast.", hebrew: "היא יכולה ___ מהר מאוד.", missingWord: "run", options: ["run", "apple", "table", "red", "book", "happy"] },
  { sentence: "We go to ___ every day.", hebrew: "אנחנו הולכים ל___ כל יום.", missingWord: "school", options: ["school", "red", "cat", "apple", "happy", "milk"] },
  { sentence: "The ___ is shining.", hebrew: "ה___ זורחת.", missingWord: "sun", options: ["sun", "run", "eat", "read", "sing", "swim"] },
  { sentence: "I like to ___ books.", hebrew: "אני אוהב/ת ___ ספרים.", missingWord: "read", options: ["read", "sun", "big", "cat", "red", "table"] },
  { sentence: "My ___ is very nice.", hebrew: "ה___ שלי מאוד נחמד/ה.", missingWord: "friend", options: ["friend", "is", "eat", "happy", "sing", "slowly"] },
  { sentence: "The bird can ___.", hebrew: "הציפור יכולה ___.", missingWord: "fly", options: ["fly", "red", "big", "table", "apple", "book"] },
  { sentence: "I ___ milk every morning.", hebrew: "אני ___ חלב כל בוקר.", missingWord: "drink", options: ["drink", "sun", "dog", "table", "red", "book"] },
];
