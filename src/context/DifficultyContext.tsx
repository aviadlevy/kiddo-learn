import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Difficulty = "easy" | "medium" | "hard" | "expert";

export interface DifficultyInfo {
  key: Difficulty;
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
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  info: DifficultyInfo;
}

const DifficultyContext = createContext<DifficultyContextType | null>(null);

const STORAGE_KEY = "difficulty-level";

export function DifficultyProvider({ children }: { children: ReactNode }) {
  const [difficulty, setDifficultyState] = useState<Difficulty>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && ["easy", "medium", "hard", "expert"].includes(stored)) return stored as Difficulty;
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
