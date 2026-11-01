import { useFamily } from "@/family/FamilyStore";

/** Tells the Child which Word List the Word Games are playing; hidden for All Words. */
export default function ActiveListBanner() {
  const { activeList, activeWords } = useFamily();
  if (!activeList) return null;
  return (
    <p role="status" aria-label="Active List" className="mx-auto mb-4 max-w-md rounded-2xl bg-primary/15 px-4 py-3 text-center font-display font-bold text-foreground">
      {`📝 Practising: ${activeList.name} (${activeWords.length} words)`}
    </p>
  );
}
