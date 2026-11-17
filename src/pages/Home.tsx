import { motion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import ActiveListBanner from "@/components/ActiveListBanner";
import ListPicker from "@/components/ListPicker";
import CardGrid from "@/components/CardGrid";

const learningItems = [
  {
    to: "/letters",
    emoji: "🔤",
    title: "אותיות ABC",
    titleEn: "Letters",
    description: "למדו את האותיות באנגלית",
    color: "bg-fun-pink",
  },
  {
    to: "/vocabulary",
    emoji: "📚",
    title: "אוצר מילים",
    titleEn: "Vocabulary",
    description: "למדו מילים חדשות באנגלית",
    color: "bg-fun-blue",
  },
  {
    to: "/reading",
    emoji: "📖",
    title: "תרגול קריאה",
    titleEn: "Reading",
    description: "תרגלו קריאה באנגלית",
    color: "bg-fun-green",
  },
];

const gameItems = [
  {
    to: "/memory",
    emoji: "🧠",
    title: "משחק זיכרון",
    titleEn: "Memory Game",
    description: "התאימו מילה באנגלית לתרגום שלה",
    color: "bg-fun-orange",
  },
  {
    to: "/match",
    emoji: "🔗",
    title: "משחק התאמה",
    titleEn: "Match Game",
    description: "התאימו מילה באנגלית לתרגום בעברית",
    color: "bg-primary",
  },
  {
    to: "/spelling",
    emoji: "✏️",
    title: "משחק איות",
    titleEn: "Spelling Game",
    description: "אייתו את המילה לפי התמונה",
    color: "bg-fun-blue",
  },
];

const mockTestItem = {
  to: "/mock-test",
  emoji: "📝",
  title: "מבחן תרגול",
  titleEn: "Mock Test",
  description: "כל המילים של הרשימה, בלי עזרה",
  color: "bg-fun-pink",
};

export default function Home() {
  const { activeList, playingChild: greeted } = useFamily();
  return (
    <div className="container mx-auto px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-12 text-center"
      >
        {/* inline-block: the pulse scales only the star, not a full-width row that would push the page sideways. */}
        <motion.div
          className="mb-4 inline-block text-7xl"
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          🌟
        </motion.div>
        <h1 className="font-display text-5xl font-bold text-foreground sm:text-6xl" dir="ltr">
          Kiddo Learn!
        </h1>
        <p className="mt-2 font-display text-2xl text-primary" dir="rtl">לומדים בכיף</p>
        <p className="mt-4 font-body text-xl text-muted-foreground" dir="rtl">
          {greeted && <>👋 שלום {greeted.nickname} {greeted.emoji}! </>}בואו ללמוד אנגלית בכיף! 🎉
        </p>
      </motion.div>

      <ActiveListBanner />
      <ListPicker />

      {/* Learning section */}
      <div className="mb-10">
        <h2 className="mb-6 text-center font-display text-3xl font-bold text-foreground" dir="rtl">
          📘 למידה
        </h2>
        <CardGrid items={learningItems} startDelay={0} />
      </div>

      {/* Games section */}
      <div>
        <h2 className="mb-6 text-center font-display text-3xl font-bold text-foreground" dir="rtl">
          🎮 משחקים
        </h2>
        <CardGrid items={activeList ? [...gameItems, mockTestItem] : gameItems} startDelay={0.4} />
      </div>
    </div>
  );
}
