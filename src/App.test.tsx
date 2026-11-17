import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import App from "./App";

const routes = ["/", "/english", "/math", "/letters", "/vocabulary", "/reading", "/memory", "/match", "/spelling", "/settings", "/nope"];

describe("every page renders", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it.each(routes)("%s", (route) => {
    window.history.pushState({}, "", route);
    const { container } = render(<App />);
    expect(container.textContent).toContain("Kiddo Learn");
    expect(container.querySelector("main, h1, h2, button")).not.toBeNull();
  });

  it("Home greets with the Kiddo Learn heading and its tagline", () => {
    window.history.pushState({}, "", "/english");
    const { getByRole, getByText } = render(<App />);
    expect(getByRole("heading", { level: 1 }).textContent).toContain("Kiddo Learn");
    expect(getByText("לומדים בכיף")).toBeTruthy();
  });

  it("the menu button and a collapsed section tell screen readers whether they are open", () => {
    window.history.pushState({}, "", "/letters");
    const { getByRole } = render(<App />);
    const menu = getByRole("button", { name: "Toggle menu" });
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(menu);
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    const difficulty = getByRole("button", { name: "רמת קושי" });
    expect(difficulty.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(difficulty);
    expect(difficulty.getAttribute("aria-expanded")).toBe("true");
  });
});
