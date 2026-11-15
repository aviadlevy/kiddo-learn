import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import ActiveListBanner from "@/components/ActiveListBanner";
import ListPicker from "@/components/ListPicker";

const learningItems = [
  {
    to: "/letters",
    emoji: "🔤",
    title: "אותיות ABC",
    titleEn: "Letters",
    description: "לימדו את האותיות באנגלית",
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

function CardGrid({ items, startDelay = 0 }: { items: typeof learningItems; startDelay?: number }) {
  return (
    <div className="mx-auto grid max-w-3xl gap-6 sm:grid-cols-3">
      {items.map((item, i) => (
        <motion.div
          key={item.to}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: startDelay + i * 0.12 }}
        >
          <Link
            to={item.to}
            className={`group flex flex-col items-center gap-4 rounded-2xl ${item.color} p-8 shadow-lg transition-transform hover:scale-105`}
          >
            <span className="text-6xl group-hover:animate-wiggle">
              {item.emoji}
            </span>
            <div className="text-center">
              <h2 className="font-display text-2xl font-bold text-card" dir="rtl">
                {item.title}
              </h2>
              <p className="font-body text-lg font-semibold text-card/80">
                {item.titleEn}
              </p>
              <p className="mt-1 font-body text-sm text-card/70" dir="rtl">
                {item.description}
              </p>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

export default function Home() {
  const { family, activeList, playingChild, children } = useFamily();
  // shortcut: a Parent Device greets the first Child until it can play as one (#39).
  const greeted = playingChild ?? children[0];
  return (
    <div className="container mx-auto px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-12 text-center"
      >
        <motion.div
          className="mb-4 text-7xl"
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          🌟
        </motion.div>
        <h1 className="font-display text-5xl font-bold text-foreground sm:text-6xl">
          !Kiddo Learn
        </h1>
        <p className="mt-2 font-display text-2xl text-primary" dir="rtl">לומדים בכיף</p>
        <p className="mt-4 font-body text-xl text-muted-foreground" dir="rtl">
          {family.role !== "guest" && <>👋 שלום {greeted.nickname} {greeted.emoji}! </>}בואו ללמוד אנגלית בכיף! 🎉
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
