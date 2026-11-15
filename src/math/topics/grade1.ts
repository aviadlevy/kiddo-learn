import type { Topic } from "../exercise";
import { counting20 } from "./counting20";
import { compare20, compare100 } from "./compare";
import { beforeAfter20, beforeAfter100 } from "./beforeAfter";
import { addSubtract10 } from "./addSubtract10";
import { splits10 } from "./splits10";
import { missingNumber10, missingNumber20 } from "./missingNumber";
import { addSubtract20 } from "./addSubtract20";
import { wholeTens } from "./wholeTens";
import { crossingTen } from "./crossingTen";
import { sequences } from "./sequences";
import { matchClock, setClock, whatTime } from "./whatTime";
import { wordProblemsGrade1 } from "./wordProblems";

/** Grade 1's Topics (2023 program), in school-year order; word problems go last. */
export const grade1Topics: Topic[] = [
  counting20,
  compare20,
  beforeAfter20,
  addSubtract10,
  splits10,
  missingNumber10,
  addSubtract20,
  missingNumber20,
  wholeTens,
  compare100,
  beforeAfter100,
  crossingTen,
  sequences,
  whatTime,
  setClock,
  matchClock,
  wordProblemsGrade1,
];
