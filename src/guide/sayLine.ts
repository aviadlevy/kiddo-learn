import { speakHebrew } from "@/lib/speech";
import { LINES, type LineId } from "./lines";

/** Speaks one of Pandi's lines. The only way his lines are spoken: #117 swaps it to play his rendered voice. */
export const sayLine = (id: LineId) => speakHebrew(LINES[id].text);
