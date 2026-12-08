import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useFamily } from "@/family/FamilyStore";
import { familyErrorOf } from "@/family/transport";
import { ChildFields, newChildDraft } from "./ChildrenSection";
import GradePicker from "./GradePicker";
import Emoji, { emojify } from "@/components/Emoji";

const inputClass = "w-full rounded-xl border border-input bg-background px-4 py-2.5 font-body text-foreground outline-none focus:ring-2 focus:ring-ring";
const buttonClass = "rounded-xl bg-primary px-5 py-2.5 font-body font-bold text-primary-foreground shadow-md disabled:opacity-50";

/** The Join Link a phone camera opens to join with `code`. The code sits after # so it never reaches a server log. */
const joinLink = (code: string) => `${window.location.origin}/join#${code}`;

/** Copies `text` with the old selection command: `navigator.clipboard` is missing over plain http on the LAN. */
function copyText(text: string) {
  const focused = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.top = "0"; // at the top, so iOS doesn't scroll to it when it's selected
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  field.setSelectionRange(0, text.length); // iOS Safari doesn't select a readonly field with select() alone
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    if (focused instanceof HTMLElement) focused.focus();
  }
}

/** How a Join Link left the device: the share sheet took it (or the Parent cancelled), it was copied, or neither and it must be copied by hand. */
type Shared = "sheet" | "copied" | "by-hand";

/** Hands `link` to the share sheet when the browser has one (https), else copies it. */
async function shareJoinLink(link: string): Promise<Shared> {
  if (navigator.share) {
    try {
      await navigator.share({ url: link });
      return "sheet";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "sheet";
    }
  }
  return copyText(link) ? "copied" : "by-hand";
}

function CodeCard({ name, label, code, warning }: { name: "קוד הורה" | "קוד משחק"; label: string; code: string; warning?: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [shared, setShared] = useState<Shared | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toString(joinLink(code), { type: "svg", margin: 1 }).then((svg) => {
      if (live) setQr(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    }, () => {});
    return () => { live = false; };
  }, [code]);

  return (
    <figure aria-label={name} className="flex flex-col items-center gap-2 rounded-xl bg-accent/50 p-4">
      <figcaption className="font-display font-bold text-foreground" dir="rtl">{emojify(label)}</figcaption>
      {qr ? <img src={qr} alt={`QR של ${name}`} className="h-44 w-44 rounded-lg bg-white" /> : <div role="img" aria-label={`QR של ${name}`} className="h-44 w-44" />}
      <code dir="ltr" className="select-all break-all text-center font-mono text-sm text-foreground">{code}</code>
      <button
        type="button"
        onClick={async () => {
          if (warning && !window.confirm(warning)) return;
          setShared(await shareJoinLink(joinLink(code)));
        }}
        className={buttonClass}
      >
        שתפו קישור
      </button>
      {shared === "copied" && <p role="status" className="text-sm font-bold text-foreground">הקישור הועתק</p>}
      {/* Shown after a copy too: an iOS copy can report success with nothing copied. */}
      {(shared === "copied" || shared === "by-hand") && (
        <p dir="ltr" className="select-all break-all text-center font-mono text-xs text-foreground">{joinLink(code)}</p>
      )}
    </figure>
  );
}

/** Settings → Family: create or join on a Guest Device, show the codes on a Parent Device. */
export default function FamilySection() {
  const { family, createFamily, joinFamily, resetCodes, leaveFamily } = useFamily();
  const [firstChild, setFirstChild] = useState(newChildDraft);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (command: () => Promise<void>) => {
    setBusy(true);
    setError(await familyErrorOf(command));
    setBusy(false);
  };

  return (
    <section aria-label="משפחה" className="mx-auto mb-8 max-w-2xl rounded-2xl bg-card p-5 shadow-md" dir="rtl">
      <h2 className="mb-3 font-display text-xl font-bold text-foreground"><Emoji char="🫂" /> משפחה</h2>

      {error && <p role="alert" className="mb-3 rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}

      {family.role === "guest" && (
        <div className="grid gap-5 sm:grid-cols-2">
          <form aria-label="יצירת משפחה" className="flex min-w-0 flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(() => createFamily({ ...firstChild, nickname: firstChild.nickname.trim() })); }}>
            <ChildFields id="family-nickname" label="כינוי הילד/ה" draft={firstChild} onChange={setFirstChild} />
            <GradePicker value={firstChild.grade} onChange={(grade) => setFirstChild({ ...firstChild, grade })} />
            <button type="submit" disabled={busy || !firstChild.nickname.trim() || !firstChild.grade} className={buttonClass}>צרו משפחה</button>
          </form>
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(() => joinFamily(code)); }}>
            <label htmlFor="family-code" className="text-sm font-semibold text-muted-foreground">קוד הצטרפות</label>
            <input id="family-code" value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="xxxx-xxxx-…" className={inputClass} />
            <button type="submit" disabled={busy || !code.trim()} className={buttonClass}>הצטרפו</button>
          </form>
        </div>
      )}

      {family.role === "parent" && (
        <>
          <p className="mb-3 text-muted-foreground"><Emoji char="📱" /> מכשיר הורה · המשפחה של <b className="text-foreground">{family.childNickname}</b></p>
          <p className="mb-3 text-sm text-muted-foreground">סרקו את הקוד במצלמה של הטלפון השני, או הקלידו אותו בהגדרות שם.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {family.shareCodes.child
              ? <CodeCard key={family.shareCodes.child} name="קוד משחק" label="🧒 קוד משחק" code={family.shareCodes.child} />
              : <p className="rounded-xl bg-accent/50 p-4 text-sm text-muted-foreground"><Emoji char="🧒" /> קוד המשחק מוצג רק במכשיר שיצר את המשפחה</p>}
            {family.shareCodes.parent && <CodeCard key={family.shareCodes.parent} name="קוד הורה" label="👩 קוד הורה" code={family.shareCodes.parent} warning="כל מי שיקבל את הקישור הזה יוכל לשנות את רשימות המילים. לשתף?" />}
          </div>
          <button
            disabled={busy}
            onClick={() => {
              if (window.confirm("לאפס את הקודים? כל המכשירים שהצטרפו עם הקודים הישנים יוסרו מהמשפחה.")) run(resetCodes);
            }}
            className="mt-4 rounded-xl bg-muted px-5 py-2.5 font-bold text-muted-foreground disabled:opacity-50"
          >
            אפסו את הקודים
          </button>
        </>
      )}

      {family.role === "child" && (
        <p className="text-muted-foreground"><Emoji char="📱" /> המכשיר של {family.childNickname} · אפשר לשחק, ההורים מכינים את המילים</p>
      )}

      {/* A Child playing on a Parent Device can't make it leave the Family. */}
      {family.role !== "guest" && !(family.parentDevice && family.role === "child") && (
        <button
          disabled={busy}
          onClick={() => {
            // Codes are stored hashed, so this device may hold the only copy of the Play Code.
            const childCodeWarning = family.role === "parent" && family.shareCodes.child
              ? "\nקוד המשחק שמור רק במכשיר הזה. אחרי היציאה אפשר לקבל קוד חדש רק באיפוס הקודים."
              : "";
            if (window.confirm(`לצאת מהמשפחה במכשיר הזה? אפשר להצטרף שוב עם קוד.${childCodeWarning}`)) leaveFamily();
          }}
          className="mt-4 block rounded-xl bg-destructive/10 px-5 py-2.5 font-bold text-destructive disabled:opacity-50"
        >
          צאו מהמשפחה
        </button>
      )}
    </section>
  );
}
