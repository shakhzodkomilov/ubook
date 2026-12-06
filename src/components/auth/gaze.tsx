"use client";

import { createContext, use, useState, type ReactNode } from "react";

// What the login characters react to. The form reports these facts from its
// event handlers; the characters decide where to look.
export type Gaze = {
  focus: "email" | "password" | null;
  emailLength: number;
  passwordVisible: boolean;
  /** True after a failed sign-in, until the user edits a field again. */
  sad: boolean;
};

type GazePatch = Partial<Gaze> | ((current: Gaze) => Partial<Gaze>);

const initialGaze: Gaze = {
  focus: null,
  emailLength: 0,
  passwordVisible: false,
  sad: false,
};

// Without a provider, reports go nowhere, so the form also works on its own.
const GazeContext = createContext<{
  gaze: Gaze;
  report: (patch: GazePatch) => void;
}>({ gaze: initialGaze, report: () => {} });

export function GazeProvider({ children }: { children: ReactNode }) {
  const [gaze, setGaze] = useState(initialGaze);

  function report(patch: GazePatch) {
    setGaze((current) => ({
      ...current,
      ...(typeof patch === "function" ? patch(current) : patch),
    }));
  }

  return <GazeContext value={{ gaze, report }}>{children}</GazeContext>;
}

export function useGaze() {
  return use(GazeContext);
}
