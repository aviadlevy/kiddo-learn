import { motion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import ActiveListBanner from "@/components/ActiveListBanner";
import ListPicker from "@/components/ListPicker";
import CardGrid from "@/components/CardGrid";
import { PAGE_TITLES } from "@/data/pageTitles";
import StickerAlbum from "@/stickers/StickerAlbum";
import StickerReveal from "@/stickers/StickerReveal";
import Emoji from "@/components/Emoji";

const learningItems = [
  {
    to: "/letters",
    ...PAGE_TITLES.letters,
    description: "למדו את האותיות באנגלית",
    color: "bg-fun-pink",
  },
  {
    to: "/vocabulary",
    ...PAGE_TITLES.vocabulary,
    description: "למדו מילים חדשות באנגלית",
    color: "bg-fun-blue",
  },
  {
    to: "/reading",
    ...PAGE_TITLES.reading,
    description: "תרגלו קריאה באנגלית",
    color: "bg-fun-green",
  },
];

const gameItems = [
  {
    to: "/memory",
    ...PAGE_TITLES.memory,
    description: "התאימו מילה באנגלית לתרגום שלה",
    color: "bg-fun-orange",
  },
  {
    to: "/match",
    ...PAGE_TITLES.match,
    description: "התאימו מילה באנגלית לתרגום בעברית",
    color: "bg-primary",
  },
  {
    to: "/spelling",
    ...PAGE_TITLES.spelling,
    description: "אייתו את המילה לפי התמונה",
    color: "bg-fun-blue",
  },
];

const mockTestItem = {
  to: "/mock-test",
  ...PAGE_TITLES.mockTest,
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
          <Emoji char="🌟" />
        </motion.div>
        <h1 className="font-display text-5xl font-bold text-foreground sm:text-6xl" dir="ltr">
          Kiddo Learn!
        </h1>
        <p className="mt-2 font-display text-2xl text-primary" dir="rtl">לומדים בכיף</p>
        <p className="mt-4 font-body text-xl text-muted-foreground" dir="rtl">
          {greeted && <><Emoji char="👋" /> שלום {greeted.nickname} <Emoji char={greeted.emoji} />! </>}בואו ללמוד אנגלית בכיף! <Emoji char="🎉" />
        </p>
      </motion.div>

      <ActiveListBanner />
      <ListPicker />
      <StickerAlbum />
      {/* A Sticker earned in a round the Child left shows here. */}
      <StickerReveal />

      {/* Learning section */}
      <div className="mb-10">
        <h2 className="mb-6 text-center font-display text-3xl font-bold text-foreground" dir="rtl">
          <Emoji char="📘" /> למידה
        </h2>
        <CardGrid items={learningItems} startDelay={0} />
      </div>

      {/* Games section */}
      <div>
        <h2 className="mb-6 text-center font-display text-3xl font-bold text-foreground" dir="rtl">
          <Emoji char="🎮" /> משחקים
        </h2>
        <CardGrid items={activeList ? [...gameItems, mockTestItem] : gameItems} startDelay={0.4} />
      </div>
    </div>
  );
}
