/** Each English-subject page's title: emoji, Hebrew name, and the English name shown smaller under it. Home's cards use the same. */
export const PAGE_TITLES = {
  letters: { emoji: "🔤", title: "אותיות ABC", titleEn: "Letters" },
  vocabulary: { emoji: "📚", title: "אוצר מילים", titleEn: "Vocabulary" },
  reading: { emoji: "📖", title: "תרגול קריאה", titleEn: "Reading" },
  memory: { emoji: "🧠", title: "משחק זיכרון", titleEn: "Memory Game" },
  match: { emoji: "🔗", title: "משחק התאמה", titleEn: "Match Game" },
  spelling: { emoji: "✏️", title: "משחק איות", titleEn: "Spelling Game" },
  mockTest: { emoji: "📝", title: "מבחן תרגול", titleEn: "Mock Test" },
  settings: { emoji: "⚙️", title: "הגדרות", titleEn: "Settings" },
} as const;

export type PageTitleInfo = (typeof PAGE_TITLES)[keyof typeof PAGE_TITLES];
