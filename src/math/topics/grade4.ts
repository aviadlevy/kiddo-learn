import type { Topic } from "../exercise";
import { fractionShaded } from "./fractionShaded";
import { fractionOfQuantity } from "./fractionOfQuantity";
import { compareFractions } from "./compareFractions";
import { addSubtractFractions } from "./addSubtractFractions";
import { wordProblemsGrade4 } from "./wordProblems";

/** Grade 4's Topics (2006 program), in school-year order; word problems go last. */
export const grade4Topics: Topic[] = [
  fractionShaded,
  fractionOfQuantity,
  compareFractions,
  addSubtractFractions,
  wordProblemsGrade4,
];
