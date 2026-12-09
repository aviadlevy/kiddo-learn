import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useRef, useEffect } from "react";
import { Menu, X, ChevronDown } from "lucide-react";
import { useFamily } from "@/family/FamilyStore";
import { PlayingChild } from "./WhosPlaying";
import { useMathGrade } from "@/math/useMathGrade";
import { hasClockLesson, topicsForGrade } from "@/math/catalogue";
import type { Grade } from "@/family/rules";
import Emoji, { emojify } from "@/components/Emoji";
import { useMute } from "@/context/MuteContext";

interface NavSection {
  label: string;
  items: { path: string; label: string }[];
}

const englishSections: NavSection[] = [
  {
    label: "📘 למידה",
    items: [
      { path: "/letters", label: "🔤 אותיות" },
      { path: "/vocabulary", label: "📚 מילים" },
      { path: "/reading", label: "📖 קריאה" },
    ],
  },
  {
    label: "🎮 משחקים",
    items: [
      { path: "/memory", label: "🧠 זיכרון" },
      { path: "/match", label: "🔗 התאמה" },
      { path: "/spelling", label: "✏️ איות" },
    ],
  },
];

/** Math's sections: the playing Grade's Clock Lesson, where it has one, and Topics; none before a Grade is picked. */
function mathSections(grade: Grade | null): NavSection[] {
  if (grade === null) return [];
  const learning = { label: "📘 למידה", items: [{ path: "/math/clock", label: "🕰️ השעון" }] };
  const practice = { label: "🎮 תרגול", items: topicsForGrade(grade).map((t) => ({ path: `/math/${t.id}`, label: `${t.emoji} ${t.name}` })) };
  return hasClockLesson(grade) ? [learning, practice] : [practice];
}

interface Subject {
  hub: { path: string; label: string };
  /** Its sections, given the Grade Math plays. */
  sections(grade: Grade | null): NavSection[];
  /** Whether a page belongs to this Subject. */
  owns: (path: string) => boolean;
}

const englishPaths = ["/english", "/mock-test", ...englishSections.flatMap((s) => s.items.map((i) => i.path))];
const subjects: Subject[] = [
  { hub: { path: "/english", label: "🏠 אנגלית" }, sections: () => englishSections, owns: (path) => englishPaths.includes(path) },
  { hub: { path: "/math", label: "🏠 חשבון" }, sections: mathSections, owns: (path) => path === "/math" || path.startsWith("/math/") },
];

const settingsItem = { path: "/settings", label: "⚙️ הגדרות" };
// The Child's stats are for the Parent: hidden on Child and Guest Devices.
const progressItem = { path: "/progress", label: "📈 התקדמות" };

function DesktopDropdown({ section, currentPath }: { section: NavSection; currentPath: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>();

  const hasActive = section.items.some((i) => i.path === currentPath);

  const handleEnter = () => {
    clearTimeout(timeout.current);
    setOpen(true);
  };
  const handleLeave = () => {
    timeout.current = setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => () => clearTimeout(timeout.current), []);

  return (
    <div ref={ref} className="relative" onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-11 items-center gap-1 rounded-lg px-3 py-2 font-body text-sm font-semibold transition-colors ${
          hasActive
            ? "bg-primary text-primary-foreground"
            : "text-foreground hover:bg-muted"
        }`}
      >
        <span>{emojify(section.label)}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-full z-50 mt-1 min-w-[160px] rounded-xl border border-border bg-card p-1.5 shadow-lg"
          >
            {section.items.map((item) => {
              const isActive = currentPath === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-11 items-center rounded-lg px-3 py-2 font-body text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {emojify(item.label)}
                </Link>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The app's one 🔇 (see useMute): purple while on. */
function MuteSwitch() {
  const [muted, toggle] = useMute();
  return (
    <button type="button" role="switch" aria-checked={muted} aria-label="השתקה" onClick={toggle}
      className={`flex min-h-11 items-center rounded-full px-3 text-2xl shadow ${muted ? "bg-primary" : "bg-muted"}`}><Emoji char="🔇" /></button>
  );
}

export default function NavBar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  // The Subject picker, Settings and Progress belong to no Subject, so they show no Subject sections.
  const subject = subjects.find((sub) => sub.owns(location.pathname));
  const { grade } = useMathGrade();
  const sections = subject?.sections(grade) ?? [];
  const endItems = useFamily().family.role === "parent" ? [settingsItem, progressItem] : [settingsItem];

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-card/90 shadow-sm backdrop-blur-md">
      <div className="container mx-auto flex items-center justify-between px-4 py-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Link to="/" className="flex min-h-11 shrink-0 items-center gap-2" onClick={() => setMobileOpen(false)}>
          <motion.span
            className="text-3xl"
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
          >
            <Emoji char="⭐" />
          </motion.span>
          <span className="whitespace-nowrap font-display text-xl font-bold text-primary sm:text-2xl">Kiddo Learn</span>
        </Link>
        <PlayingChild />
        </div>

        {/* Desktop nav */}
        <div className="hidden items-center gap-1 sm:flex">
          {subject && (
            <Link
              to={subject.hub.path}
              className={`relative flex min-h-11 items-center rounded-lg px-3 py-2 font-body text-sm font-semibold transition-colors ${
                location.pathname === subject.hub.path ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
              }`}
            >
              {emojify(subject.hub.label)}
            </Link>
          )}

          {sections.map((section) => (
            <DesktopDropdown key={section.label} section={section} currentPath={location.pathname} />
          ))}

          {endItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex min-h-11 items-center rounded-lg px-3 py-2 font-body text-sm font-semibold transition-colors ${
                  isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                }`}
              >
                {emojify(item.label)}
              </Link>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
        <MuteSwitch />
        {/* Mobile hamburger */}
        <button
          className="rounded-lg p-2.5 text-foreground transition-colors hover:bg-muted sm:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="תפריט"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-border bg-card sm:hidden"
            dir="rtl"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              {/* The current Subject's hub */}
              {subject && (
                <Link
                  to={subject.hub.path}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-4 py-3 font-body text-base font-semibold transition-colors ${
                    location.pathname === subject.hub.path
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {emojify(subject.hub.label)}
                </Link>
              )}

              {/* Sections */}
              {sections.map((section) => {
                const isExpanded = mobileExpanded === section.label;
                const hasActive = section.items.some((i) => i.path === location.pathname);
                return (
                  <div key={section.label}>
                    <button
                      onClick={() => setMobileExpanded(isExpanded ? null : section.label)}
                      className={`flex w-full items-center justify-between rounded-xl px-4 py-3 font-body text-base font-semibold transition-colors ${
                        hasActive && !isExpanded
                          ? "bg-primary/10 text-primary"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      <span>{emojify(section.label)}</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                      />
                    </button>
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="flex flex-col gap-1 py-1 pr-4 pl-6">
                            {section.items.map((item) => {
                              const isActive = location.pathname === item.path;
                              return (
                                <Link
                                  key={item.path}
                                  to={item.path}
                                  onClick={() => setMobileOpen(false)}
                                  className={`flex min-h-11 items-center rounded-xl px-4 py-2.5 font-body text-sm font-semibold transition-colors ${
                                    isActive
                                      ? "bg-primary text-primary-foreground"
                                      : "text-foreground hover:bg-muted"
                                  }`}
                                >
                                  {emojify(item.label)}
                                </Link>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}

              {endItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-4 py-3 font-body text-base font-semibold transition-colors ${
                    location.pathname === item.path
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {emojify(item.label)}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
