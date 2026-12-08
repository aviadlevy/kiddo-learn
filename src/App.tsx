import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { FamilyProvider, useFamily } from "./family/FamilyStore";
import { FamilyTransport, deviceTransport } from "./family/transport";
import { DifficultyProvider } from "./context/DifficultyContext";
import { MuteProvider } from "./context/MuteContext";
import { DeviceGradeProvider } from "./math/useMathGrade";
import NavBar from "./components/NavBar";
import Home from "./pages/Home";
import SubjectPicker from "./pages/SubjectPicker";
import MathHub from "./pages/MathHub";
import MathRound from "./pages/MathRound";
import ClockLesson from "./pages/ClockLesson";
import Letters from "./pages/Letters";
import Vocabulary from "./pages/Vocabulary";
import Reading from "./pages/Reading";
import Settings from "./pages/Settings";
import MemoryGame from "./pages/MemoryGame";
import MatchGame from "./pages/MatchGame";
import SpellingGame from "./pages/SpellingGame";
import MockTest from "./pages/MockTest";
import Join from "./pages/Join";
import Progress from "./pages/Progress";
import Guide from "./guide/Guide";
import NewVersionReload from "./components/NewVersionReload";
import Emoji from "@/components/Emoji";

const NotFound = () => (
  <div className="p-10 text-center font-display text-2xl">
    404 · <Link to="/" className="inline-flex min-h-11 items-center px-2 text-primary underline"><Emoji char="🏠" /> בית</Link>
  </div>
);

/** Tells a device whose code was reset that it's a Guest Device now, on whatever page it's on. */
const RemovedNotice = () => {
  const { family } = useFamily();
  if (family.role !== "guest" || !family.removed) return null;
  return (
    <p role="alert" dir="rtl" className="mx-auto mt-4 max-w-2xl rounded-xl bg-destructive/10 p-3 text-center font-bold text-destructive">
      המכשיר הוסר מהמשפחה. אפשר להצטרף שוב עם קוד חדש בהגדרות.
    </p>
  );
};

/** A small hint, not an error: the Play Device plays on offline and sends its progress once it's back. */
const OfflineNotice = () => {
  const { family, offline } = useFamily();
  if (family.role !== "child" || !offline) return null;
  return (
    <p role="status" aria-label="אין חיבור" dir="rtl" className="mx-auto mt-2 max-w-2xl rounded-xl bg-muted px-3 py-1 text-center text-sm text-muted-foreground">
      <Emoji char="📴" /> אין אינטרנט כרגע. ממשיכים לשחק, וההתקדמות תישלח כשהחיבור יחזור.
    </p>
  );
};

const App =({ transport = deviceTransport, activityEveryMs }: { transport?: FamilyTransport; activityEveryMs?: number }) => (
  <FamilyProvider transport={transport} activityEveryMs={activityEveryMs}>
    <DeviceGradeProvider>
      <MuteProvider>
      <DifficultyProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <div className="min-h-screen bg-background font-body">
            <NavBar />
            <RemovedNotice />
            <OfflineNotice />
            <Routes>
              <Route path="/" element={<SubjectPicker />} />
              <Route path="/english" element={<Home />} />
              <Route path="/math" element={<MathHub />} />
              <Route path="/math/clock" element={<ClockLesson />} />
              <Route path="/math/:topicId" element={<MathRound />} />
              <Route path="/letters" element={<Letters />} />
              <Route path="/vocabulary" element={<Vocabulary />} />
              <Route path="/reading" element={<Reading />} />
              <Route path="/memory" element={<MemoryGame />} />
              <Route path="/match" element={<MatchGame />} />
              <Route path="/spelling" element={<SpellingGame />} />
              <Route path="/mock-test" element={<MockTest />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/join" element={<Join />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <Guide />
            <NewVersionReload />
          </div>
        </BrowserRouter>
      </DifficultyProvider>
      </MuteProvider>
    </DeviceGradeProvider>
  </FamilyProvider>
);

export default App;
