import EMOJI from "./emoji.json";

// Shipped with the app under assets/, so once loaded a picture stays cached and shows offline.
const ART = import.meta.glob<string>("./art/*.webp", { eager: true, query: "?url", import: "default" });
export const artOf = (id: string): string | undefined => ART[`./art/${id}.webp`];

/** A Fluent Emoji folder's name as its picture's file name: "Red apple" → red-apple. */
export const artId = (folder: string) => folder.toLowerCase().replace(/ /g, "-");

const VS16 = /️/g;
const FOLDERS: Record<string, string> = EMOJI;

/** An emoji's Fluent 3D picture, or undefined when it has none (e.g. a Child's own emoji). */
export function emojiArt(char: string): string | undefined {
  const folder = FOLDERS[char.replace(VS16, "")];
  return folder && artOf(artId(folder));
}

// Every emoji with a picture, longest first so a sequence wins over its parts, each code point optionally followed by
// U+FE0F. Built from the map rather than \p{RGI_Emoji}, whose `v` flag older Safari can't parse.
const WITH_ART = new RegExp(
  `(${Object.keys(FOLDERS).sort((a, b) => b.length - a.length).map((k) => [...k].map((c) => `${c}\\uFE0F?`).join("")).join("|")})`,
  "u",
);

/** `text` split around its emoji that have a picture: they sit at the odd indices. */
export const splitEmoji = (text: string): string[] => text.split(WITH_ART);
