import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Emoji from "@/components/Emoji";

/** A big colourful card on a hub: where it leads, its emoji, Hebrew and English titles, a line about it and its colour. */
export interface Card {
  to: string;
  emoji: string;
  title: string;
  titleEn: string;
  description: string;
  color: string;
}

export default function CardGrid({ items, startDelay = 0, cols = "sm:grid-cols-3" }: { items: Card[]; startDelay?: number; cols?: string }) {
  return (
    <div className={`mx-auto grid max-w-3xl gap-6 ${cols}`}>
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
              <Emoji char={item.emoji} />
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
