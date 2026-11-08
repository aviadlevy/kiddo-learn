import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { LEVELS, type Level } from "@/family/rules";

export interface DifficultyInfo {
  key: Level;
  label: string;
  labelHe: string;
  emoji: string;
  color: string;
}

export const DIFFICULTIES: DifficultyInfo[] = [
  { key: "easy", label: "Easy", labelHe: "קל", emoji: "🌱", color: "bg-fun-green" },
  { key: "medium", label: "Medium", labelHe: "בינוני", emoji: "⚡", color: "bg-fun-blue" },
  { key: "hard", label: "Hard", labelHe: "קשה", emoji: "🔥", color: "bg-fun-orange" },
  { key: "expert", label: "Expert", labelHe: "מומחה", emoji: "💎", color: "bg-fun-pink" },
];

interface DifficultyContextType {
  difficulty: Level;
  setDifficulty: (d: Level) => void;
  info: DifficultyInfo;
}

const DifficultyContext = createContext<DifficultyContextType | null>(null);

const STORAGE_KEY = "difficulty-level";

export function DifficultyProvider({ children }: { children: ReactNode }) {
  const [difficulty, setDifficultyState] = useState<Level>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && (LEVELS as readonly string[]).includes(stored)) return stored as Level;
    } catch {}
    return "easy";
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, difficulty);
  }, [difficulty]);

  const info = DIFFICULTIES.find((d) => d.key === difficulty)!;

  return (
    <DifficultyContext.Provider value={{ difficulty, setDifficulty: setDifficultyState, info }}>
      {children}
    </DifficultyContext.Provider>
  );
}

export function useDifficulty() {
  const ctx = useContext(DifficultyContext);
  if (!ctx) throw new Error("useDifficulty must be inside DifficultyProvider");
  return ctx;
}
