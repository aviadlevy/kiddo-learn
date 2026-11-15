import { createContext, useContext, useState, type ReactNode } from "react";
import { useFamily } from "@/family/FamilyStore";
import { isGrade, type Grade } from "@/family/rules";

/** The Grade a Guest Device, or a Parent Device with no Playing Child, picked for Math. */
const DEVICE_GRADE_KEY = "math-grade";

function readDeviceGrade(): Grade | null {
  try {
    const stored = Number(localStorage.getItem(DEVICE_GRADE_KEY));
    return isGrade(stored) ? stored : null;
  } catch {
    return null;
  }
}

const DeviceGrade = createContext<{ grade: Grade | null; setGrade(grade: Grade): void } | null>(null);

/** Holds the device's own Math Grade once for the app, so the hub and the nav bar always show the same one. */
export function DeviceGradeProvider({ children }: { children: ReactNode }) {
  const [grade, setGrade] = useState(readDeviceGrade);
  const save = (next: Grade) => {
    try {
      localStorage.setItem(DEVICE_GRADE_KEY, String(next));
    } catch {
      // Not remembered on this device; it plays the Grade until the app closes.
    }
    setGrade(next);
  };
  return <DeviceGrade.Provider value={{ grade, setGrade: save }}>{children}</DeviceGrade.Provider>;
}

/**
 * The Grade Math plays: the Playing Child's, or with no Playing Child the device's own.
 * `setGrade` is null where the Grade can't be set: a Playing Child's, on a device without the Parent Code.
 * For a Playing Child on a Parent Device it saves their Grade to the Family, throwing FamilyError if refused.
 */
export function useMathGrade(): { grade: Grade | null; setGrade: ((grade: Grade) => Promise<void>) | null } {
  const { playingChild, family, updateChild } = useFamily();
  const device = useContext(DeviceGrade);
  if (!device) throw new Error("useMathGrade needs a DeviceGradeProvider");
  if (playingChild) {
    const { id, nickname, emoji } = playingChild;
    const parentDevice = family.role !== "guest" && family.parentDevice;
    return { grade: playingChild.grade ?? null, setGrade: parentDevice ? (grade) => updateChild(id, { nickname, emoji, grade }) : null };
  }
  return { grade: device.grade, setGrade: async (grade) => device.setGrade(grade) };
}
