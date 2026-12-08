import { configure } from "@testing-library/react";

// The family tests render the whole app; on a busy machine findBy/waitFor need more than the default 1s.
configure({ asyncUtilTimeout: 10_000 });

// The server's tests run in Node, without a DOM.
if (typeof window !== "undefined") {
  // jsdom has no scrollIntoView; pages call it to bring results into view. A test that checks the call spies on it.
  Element.prototype.scrollIntoView = () => {};
  // jsdom has no scrollTo either; framer-motion calls it after measuring a `height: "auto"` animation.
  window.scrollTo = () => {};
  // jsdom can't play media; Pandi's audio is silent there (fakeSpeech records it where a test listens).
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => {};

  // jsdom's `labels` walks the whole document for each control, and naming a button or checkbox reads its labels, so a
  // query on a page of many controls (the Word List editor) cost the page size squared. A control's labels can only be
  // the label around it or a label pointing at its id; `label.control` keeps jsdom's rule for which control a label names.
  // An array, not a NodeList (no `.item()`): Testing Library and dom-accessibility-api only copy it with Array.from.
  const labelable = [HTMLInputElement, HTMLButtonElement, HTMLSelectElement, HTMLTextAreaElement, HTMLMeterElement, HTMLOutputElement, HTMLProgressElement];
  for (const { prototype } of labelable) {
    Object.defineProperty(prototype, "labels", {
      configurable: true,
      get(this: HTMLElement) {
        if (this instanceof HTMLInputElement && this.type === "hidden") return null;
        const candidates = [this.closest("label"), ...(this.id ? this.ownerDocument.querySelectorAll("label[for]") : [])];
        const labels = [...new Set(candidates)].filter((label): label is HTMLLabelElement => label instanceof HTMLLabelElement && label.control === this);
        return labels.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      },
    });
  }
}
