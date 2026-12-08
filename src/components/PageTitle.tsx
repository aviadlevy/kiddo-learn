import type { PageTitleInfo } from "@/data/pageTitles";
import Emoji from "@/components/Emoji";

/** A page's h1 in Hebrew, its emoji leading on the right, with the English name smaller underneath. */
export default function PageTitle({ emoji, title, titleEn, className = "mb-2 compact:mb-0" }: PageTitleInfo & { className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <h1 dir="rtl" className="font-display text-4xl font-bold leading-tight text-foreground compact:text-3xl">
        <Emoji char={emoji} /> {title}
      </h1>
      <p dir="ltr" className="font-body text-sm font-semibold leading-tight text-muted-foreground compact:text-xs">{titleEn}</p>
    </div>
  );
}
