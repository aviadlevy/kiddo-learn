import type { MatcherFunction } from "@testing-library/react";

/** An element's text as the Child sees it: each emoji picture as its emoji (its alt), as a screen reader reads it. */
export function textOf(el: Element | null | undefined): string {
  if (!el) return "";
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("img[alt]").forEach((img) => img.replaceWith(img.getAttribute("alt")!));
  return copy.textContent ?? "";
}

/** A getByText matcher for text that includes emoji pictures: the innermost element whose `textOf` matches. */
export const withEmoji = (text: string | RegExp): MatcherFunction => (_, el) => {
  const matches = (e: Element) => (typeof text === "string" ? textOf(e) === text : text.test(textOf(e)));
  return !!el && matches(el) && ![...el.children].some(matches);
};
