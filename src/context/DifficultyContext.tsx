import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { Level } from "@/family/rules";
import { DEVICE_DIFFICULTY_KEY, isLevel } from "@/family/transport";
import { useFamily } from "@/family/FamilyStore";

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

/** The Playing Child's Difficulty; with no Playing Child (a Guest Device, or the Parent), the device's own. */
export function DifficultyProvider({ children }: { children: ReactNode }) {
  const { childDifficulty, setChildDifficulty } = useFamily();
  const [deviceDifficulty, setDeviceDifficulty] = useState<Level>(() => {
    try {
      const stored = localStorage.getItem(DEVICE_DIFFICULTY_KEY);
      if (isLevel(stored)) return stored;
    } catch {}
    return "easy";
  });

  useEffect(() => {
    localStorage.setItem(DEVICE_DIFFICULTY_KEY, deviceDifficulty);
  }, [deviceDifficulty]);

  const difficulty = childDifficulty ?? deviceDifficulty;
  const setDifficulty = childDifficulty ? setChildDifficulty : setDeviceDifficulty;

  const info = DIFFICULTIES.find((d) => d.key === difficulty)!;

  return (
    <DifficultyContext.Provider value={{ difficulty, setDifficulty, info }}>
      {children}
    </DifficultyContext.Provider>
  );
}

export function useDifficulty() {
  const ctx = useContext(DifficultyContext);
  if (!ctx) throw new Error("useDifficulty must be inside DifficultyProvider");
  return ctx;
}
