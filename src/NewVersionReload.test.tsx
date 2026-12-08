import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import NewVersionReload, { newVersionOut } from "./components/NewVersionReload";

const page = (script: string) => `<!doctype html><html><head><script type="module" crossorigin src="${script}"></script></head><body></body></html>`;
const served = (html: string) => vi.fn(async () => new Response(html));

/** The app at `at`, with links to two hubs and a round; `check` says whether a new version is out. */
function openAt(at: string, check: () => Promise<boolean>) {
  const reload = vi.fn();
  render(
    <MemoryRouter initialEntries={[at]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Link to="/math">hub</Link>
      <Link to="/english">other hub</Link>
      <Link to="/match">round</Link>
      <NewVersionReload check={check} reload={reload} />
    </MemoryRouter>,
  );
  return reload;
}

const settle = () => act(async () => {});

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.head.innerHTML = "";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
});

describe("reloading for a new version", () => {
  it("reloads on a hub once a new version is out, and not while it's the same one", async () => {
    const reloadNew = openAt("/english", async () => true);
    await settle();
    expect(reloadNew).toHaveBeenCalledTimes(1);
    cleanup();

    const reloadSame = openAt("/english", async () => false);
    await settle();
    expect(reloadSame).not.toHaveBeenCalled();
  });

  it("never checks mid-round; arriving at a hub reloads", async () => {
    const check = vi.fn(async () => true);
    const reload = openAt("/match", check);
    await settle();
    setVisibility("visible");
    await settle();
    expect(check).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("hub"));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("doesn't reload once the Child left the hub while the check was under way, and checks again at the next hub", async () => {
    let answer!: (out: boolean) => void;
    const check = vi.fn(() => new Promise<boolean>((resolve) => { answer = resolve; }));
    const reload = openAt("/math", check);
    fireEvent.click(screen.getByText("round"));
    await act(async () => answer(true));
    expect(reload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("hub"));
    await act(async () => answer(true));
    expect(check).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("checks on each hub arrived at, also from another hub, at most once a minute", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const check = vi.fn(async () => false);
    openAt("/math", check);
    await settle();
    fireEvent.click(screen.getByText("other hub"));
    await settle();
    expect(check).toHaveBeenCalledTimes(1);

    now += 60_000;
    fireEvent.click(screen.getByText("hub"));
    await settle();
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("checks again on coming back to the foreground, at most once a minute", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const check = vi.fn(async () => false);
    openAt("/math", check);
    await settle();
    expect(check).toHaveBeenCalledTimes(1);

    setVisibility("hidden");
    setVisibility("visible");
    await settle();
    expect(check).toHaveBeenCalledTimes(1);

    now += 60_000;
    setVisibility("hidden");
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    setVisibility("visible");
    await settle();
    expect(check).toHaveBeenCalledTimes(2);
  });
});

describe("newVersionOut", () => {
  const running = (script: string) => { document.head.innerHTML = `<script type="module" src="${script}"></script>`; };

  it("is true when index.html names another build's script", async () => {
    running("/assets/index-old.js");
    const fetchPage = served(page("/assets/index-new.js"));
    expect(await newVersionOut(fetchPage)).toBe(true);
    expect(fetchPage).toHaveBeenCalledWith("/", { cache: "no-store" });
  });

  it("is false for the same build, offline, or a failed answer", async () => {
    running("/assets/index-old.js");
    expect(await newVersionOut(served(page("/assets/index-old.js")))).toBe(false);
    expect(await newVersionOut(vi.fn(async () => { throw new TypeError("offline"); }))).toBe(false);
    expect(await newVersionOut(vi.fn(async () => new Response("", { status: 502 })))).toBe(false);
    expect(await newVersionOut(served("<p>no script</p>"))).toBe(false);
  });

  it("doesn't fetch where nothing is built", async () => {
    const fetchPage = served(page("/assets/index-new.js"));
    expect(await newVersionOut(fetchPage)).toBe(false);
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
