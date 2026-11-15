import type { Topic } from "./exercise";
import type { Grade } from "@/family/rules";
import { grade1Topics } from "./topics/grade1";
import { grade4Topics } from "./topics/grade4";

/** Every Topic of every Grade. */
export const allTopics: readonly Topic[] = [...grade1Topics, ...grade4Topics];

/** The Topics a Grade plays: Grades 2-3 play Grade 1's, Grades 5-6 Grade 4's. */
export const topicsForGrade = (grade: Grade): readonly Topic[] => (grade <= 3 ? grade1Topics : grade4Topics);

/** The Clock Lesson's id in Daily Activity, where each visit counts as a round. */
export const CLOCK_LESSON_ID = "clock-lesson";

/** Everything whose rounds Math's Daily Activity counts: every Topic, and the Clock Lesson. */
export const mathRoundIds: readonly string[] = [...allTopics.map((t) => t.id), CLOCK_LESSON_ID];

export const topicById = (id: string): Topic | undefined => allTopics.find((t) => t.id === id);
