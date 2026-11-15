import type { Topic } from "./exercise";
import type { Grade } from "@/family/rules";
import { grade1Topics } from "./topics/grade1";
import { grade4Topics } from "./topics/grade4";

/** Every Topic of every Grade. */
export const allTopics: readonly Topic[] = [...grade1Topics, ...grade4Topics];

/** The Topics a Grade plays: Grades 2-3 play Grade 1's, Grades 5-6 Grade 4's. */
export const topicsForGrade = (grade: Grade): readonly Topic[] => (playsGrade1Topics(grade) ? grade1Topics : grade4Topics);

const playsGrade1Topics = (grade: Grade) => grade <= 3;

/** Whether a Grade has the Clock Lesson: every Grade that plays Grade 1's Topics. */
export const hasClockLesson = playsGrade1Topics;

export { CLOCK_LESSON_ID } from "./topicIds";

export const topicById = (id: string): Topic | undefined => allTopics.find((t) => t.id === id);
