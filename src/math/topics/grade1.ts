import type { Topic } from "../exercise";
import { counting20 } from "./counting20";
import { compare100 } from "./compare100";
import { beforeAfter } from "./beforeAfter";
import { addSubtract10 } from "./addSubtract10";
import { splits10 } from "./splits10";
import { missingNumber } from "./missingNumber";
import { addSubtract20 } from "./addSubtract20";
import { wholeTens } from "./wholeTens";
import { crossingTen } from "./crossingTen";
import { sequences } from "./sequences";
import { whatTime } from "./whatTime";
import { wordProblemsGrade1 } from "./wordProblems";

/** Grade 1's Topics (2023 program), in school-year order; word problems go last. */
export const grade1Topics: Topic[] = [
  counting20,
  compare100,
  beforeAfter,
  addSubtract10,
  splits10,
  missingNumber,
  addSubtract20,
  wholeTens,
  crossingTen,
  sequences,
  whatTime,
  wordProblemsGrade1,
];
