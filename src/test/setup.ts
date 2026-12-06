import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();

// RTL registers its auto-cleanup and sets IS_REACT_ACT_ENVIRONMENT when it
// loads, but under bun that only takes effect if it loads from this preload.
// Load it after the DOM exists: `screen` binds to `document.body` on import.
await import("@testing-library/react");
