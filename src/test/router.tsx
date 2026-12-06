import { render, type RenderResult } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import type { ReactElement } from "react";

export interface FakeRouter extends AppRouterInstance {
  /** Every href passed to `push` or `replace`, in call order. */
  pushed: string[];
}

function createFakeRouter(): FakeRouter {
  const pushed: string[] = [];
  const noop = () => {};

  // `useRouter()` copies these methods off the instance, so they must not
  // depend on `this`.
  return {
    pushed,
    push: (href) => {
      pushed.push(href);
    },
    replace: (href) => {
      pushed.push(href);
    },
    back: noop,
    forward: noop,
    refresh: noop,
    prefetch: noop,
    bfcacheId: "test",
  };
}

export function renderWithRouter(
  ui: ReactElement,
): RenderResult & { router: FakeRouter } {
  const router = createFakeRouter();
  // As `wrapper`, the provider also applies to `rerender`.
  const result = render(ui, {
    wrapper: ({ children }) => (
      <AppRouterContext.Provider value={router}>
        {children}
      </AppRouterContext.Provider>
    ),
  });
  return { ...result, router };
}
