import { useFamily } from "@/family/FamilyStore";
import { playableLists } from "@/family/wordLists";
import { emojify } from "@/components/Emoji";

/** Lets a Play Device pick its Active List: All Words or any Word List with enough Words. Hidden while the Active List is locked. */
export default function ListPicker() {
  const { canPickList, wordLists, activeList, pickList } = useFamily();
  const lists = playableLists(wordLists);
  if (!canPickList || lists.length === 0) return null;

  return (
    <div role="group" aria-label="בחירת רשימה" className="mx-auto mb-4 flex max-w-md flex-wrap justify-center gap-2">
      {[{ id: null, name: "🌍 כל המילים" }, ...lists].map(({ id, name }) => {
        const picked = (activeList?.id ?? null) === id;
        return (
          <button key={id ?? ""} onClick={() => pickList(id)} aria-pressed={picked}
            className={`min-h-11 rounded-full px-4 py-2 font-display font-bold shadow-sm ${picked ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}>
            {id ? name : emojify(name)}
          </button>
        );
      })}
    </div>
  );
}
