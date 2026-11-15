import type { Topic } from "../exercise";
import { timesTable } from "./timesTable";
import { tensHundreds } from "./tensHundreds";
import { addSubtract1000 } from "./addSubtract1000";
import { multiply } from "./multiply";
import { divisionRemainder } from "./divisionRemainder";
import { orderOfOperations } from "./orderOfOperations";
import { placeValue } from "./placeValue";
import { bigNumbers } from "./bigNumbers";
import { rounding } from "./rounding";
import { fractionShaded } from "./fractionShaded";
import { fractionOfQuantity } from "./fractionOfQuantity";
import { compareFractions } from "./compareFractions";
import { addSubtractFractions } from "./addSubtractFractions";
import { wordProblemsGrade4 } from "./wordProblems";

/** Grade 4's Topics (2006 program), in school-year order; word problems go last. */
export const grade4Topics: Topic[] = [
  timesTable,
  tensHundreds,
  addSubtract1000,
  multiply,
  divisionRemainder,
  orderOfOperations,
  placeValue,
  bigNumbers,
  rounding,
  fractionShaded,
  fractionOfQuantity,
  compareFractions,
  addSubtractFractions,
  wordProblemsGrade4,
];
