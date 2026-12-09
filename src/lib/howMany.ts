/** "3 תשובות", or the one-form ("תשובה אחת") for 1: Hebrew puts the number after the noun, and its gender varies, so the caller gives both forms. */
export const howMany = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
