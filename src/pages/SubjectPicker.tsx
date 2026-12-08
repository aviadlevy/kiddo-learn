import { motion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import CardGrid, { type Card } from "@/components/CardGrid";
import { NotYou } from "@/components/WhosPlaying";
import StickerAlbum from "@/stickers/StickerAlbum";
import StickerReveal from "@/stickers/StickerReveal";
import Emoji from "@/components/Emoji";

const subjects: Card[] = [
  { to: "/english", emoji: "🔤", title: "אנגלית", titleEn: "English", description: "אותיות, מילים ומשחקים", color: "bg-fun-blue" },
  { to: "/math", emoji: "🔢", title: "חשבון", titleEn: "Math", description: "תרגול חשבון לפי הכיתה", color: "bg-fun-orange" },
];

/** Where the app opens: the greeting to the Playing Child, then a card per Subject. */
export default function SubjectPicker() {
  const { playingChild } = useFamily();
  return (
    <div className="container mx-auto px-4 py-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-12 text-center">
        {/* inline-block: the pulse scales only the star, not a full-width row that would push the page sideways. */}
        <motion.div className="mb-4 inline-block text-7xl" animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 2 }}>
          <Emoji char="🌟" />
        </motion.div>
        <h1 className="font-display text-5xl font-bold text-foreground sm:text-6xl" dir="ltr">Kiddo Learn!</h1>
        <p className="mt-4 font-body text-xl text-muted-foreground" dir="rtl">
          {playingChild && <><Emoji char="👋" /> שלום {playingChild.nickname} <Emoji char={playingChild.emoji} />! </>}מה לומדים היום?
        </p>
        <NotYou />
      </motion.div>
      <CardGrid items={subjects} cols="sm:grid-cols-2" />
      <div className="mt-10">
        <StickerAlbum />
      </div>
      {/* A Sticker earned in a round the Child left shows here too. */}
      <StickerReveal />
    </div>
  );
}
