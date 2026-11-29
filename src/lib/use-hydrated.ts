"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * False in the server-rendered HTML and until React has taken over the page, true afterwards.
 * A form that sends credentials keeps its submit button disabled until then: a click (or Enter)
 * before the page's scripts have loaded must not fall back to a native form submission.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
