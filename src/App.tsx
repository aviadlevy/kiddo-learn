import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { FamilyProvider, useFamily } from "./family/FamilyStore";
import { FamilyTransport, deviceTransport } from "./family/transport";
import { DifficultyProvider } from "./context/DifficultyContext";
import NavBar from "./components/NavBar";
import Home from "./pages/Home";
import Letters from "./pages/Letters";
import Vocabulary from "./pages/Vocabulary";
import Reading from "./pages/Reading";
import Settings from "./pages/Settings";
import MemoryGame from "./pages/MemoryGame";
import MatchGame from "./pages/MatchGame";
import SpellingGame from "./pages/SpellingGame";
import MockTest from "./pages/MockTest";
import Join from "./pages/Join";

const NotFound = () => (
  <div className="p-10 text-center font-display text-2xl">
    404 · <Link to="/" className="text-primary underline">🏠 בית</Link>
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

const App =({ transport = deviceTransport }: { transport?: FamilyTransport }) => (
  <DifficultyProvider>
    <FamilyProvider transport={transport}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <div className="min-h-screen bg-background font-body">
          <NavBar />
          <RemovedNotice />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/letters" element={<Letters />} />
            <Route path="/vocabulary" element={<Vocabulary />} />
            <Route path="/reading" element={<Reading />} />
            <Route path="/memory" element={<MemoryGame />} />
            <Route path="/match" element={<MatchGame />} />
            <Route path="/spelling" element={<SpellingGame />} />
            <Route path="/mock-test" element={<MockTest />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/join" element={<Join />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </BrowserRouter>
    </FamilyProvider>
  </DifficultyProvider>
);

export default App;
