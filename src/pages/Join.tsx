import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";
import { familyErrorOf } from "@/family/transport";

/** Opened from a Family code's QR: /join#<code> joins this device, then goes home. */
export default function Join() {
  const { joinFamily } = useFamily();
  const code = useLocation().hash.slice(1);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    familyErrorOf(() => joinFamily(code)).then((message) => (message ? setError(message) : setJoined(true)));
  }, [code, joinFamily]);

  if (joined) return <Navigate to="/" replace />;
  return (
    <div className="container mx-auto px-4 py-12 text-center font-body text-lg" dir="rtl">
      {!error ? (
        <p>מצטרפים למשפחה…</p>
      ) : (
        <>
          <p role="alert" className="mb-4 font-bold text-destructive">{error}</p>
          <Link to="/settings" className="text-primary underline">⚙️ להגדרות</Link>
        </>
      )}
    </div>
  );
}
