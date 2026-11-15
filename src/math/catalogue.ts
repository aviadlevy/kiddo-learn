import type { Topic } from "./exercise";
import { grade1Topics } from "./topics/grade1";
import { grade4Topics } from "./topics/grade4";

/** Every Topic of every Grade. */
export const allTopics: readonly Topic[] = [...grade1Topics, ...grade4Topics];

/** The Topics a Grade plays: Grades 2-3 play Grade 1's, Grades 5-6 Grade 4's. */
export const topicsForGrade = (grade: number): readonly Topic[] => (grade <= 3 ? grade1Topics : grade4Topics);

export const topicById = (id: string): Topic | undefined => allTopics.find((t) => t.id === id);
