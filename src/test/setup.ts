import { configure } from "@testing-library/react";

// The family tests render the whole app; on a busy machine findBy/waitFor need more than the default 1s.
configure({ asyncUtilTimeout: 10_000 });

// jsdom has no scrollIntoView; pages call it to bring results into view. A test that checks the call spies on it.
Element.prototype.scrollIntoView = () => {};
