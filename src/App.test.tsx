import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import App from "./App";

const routes = ["/", "/letters", "/vocabulary", "/reading", "/memory", "/match", "/spelling", "/settings", "/nope"];

describe("every page renders", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it.each(routes)("%s", (route) => {
    window.history.pushState({}, "", route);
    const { container } = render(<App />);
    expect(container.textContent).toContain("English Fun");
    expect(container.querySelector("main, h1, h2, button")).not.toBeNull();
  });
});
