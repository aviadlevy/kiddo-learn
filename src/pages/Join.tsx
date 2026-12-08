import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";
import { familyErrorOf } from "@/family/transport";
import { canonicalCode } from "@/family/codes";
import Emoji from "@/components/Emoji";

/** The code in a /join#<code> fragment, canonical; browsers and share targets may percent-encode it. */
function codeOf(hash: string) {
  try {
    return canonicalCode(decodeURIComponent(hash.slice(1)));
  } catch {
    return canonicalCode(hash.slice(1));
  }
}

/** Opened from a Family code's QR: /join#<code> joins this device, then goes home. */
export default function Join() {
  const { joinFamily } = useFamily();
  const code = codeOf(useLocation().hash);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The code last tried, so a re-render doesn't join twice but a new fragment does.
  const tried = useRef<string | null>(null);

  useEffect(() => {
    if (!code || tried.current === code) return;
    tried.current = code;
    setError(null);
    familyErrorOf(() => joinFamily(code)).then((failure) => {
      // A newer fragment took over while this code was being tried.
      if (tried.current !== code) return;
      if (failure) setError(failure);
      else setJoined(true);
    });
  }, [code, joinFamily]);

  if (joined) return <Navigate to="/" replace />;
  const message = code ? error : "בקישור אין קוד. סרקו את הקוד שוב או הקלידו אותו בהגדרות";
  return (
    <div className="container mx-auto px-4 py-12 text-center font-body text-lg" dir="rtl">
      {!message ? (
        <p>מצטרפים למשפחה…</p>
      ) : (
        <>
          <p role="alert" className="mb-4 font-bold text-destructive">{message}</p>
          <Link to="/settings" className="inline-flex min-h-11 items-center px-2 text-primary underline"><Emoji char="⚙️" /> להגדרות</Link>
        </>
      )}
    </div>
  );
}
