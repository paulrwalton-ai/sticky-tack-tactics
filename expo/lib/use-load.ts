import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { useAccount } from "@/lib/account";
import { ApiError } from "@/lib/api.gen";

interface LoadState<T> {
  data: T | null;
  failed: boolean;
  loading: boolean;
  refreshing: boolean;
}

/**
 * Loads a screen's data when the screen gains focus, keeps what it has while it refreshes, and hands a lapsed
 * session back to the account gate. `load` must be stable (wrap it in useCallback).
 */
export function useLoad<T>(load: () => Promise<T>) {
  const account = useAccount();
  const [state, setState] = useState<LoadState<T>>({ data: null, failed: false, loading: true, refreshing: false });
  const hasData = useRef(false);

  const run = useCallback(
    async (mode: "focus" | "refresh" | "retry") => {
      if (mode === "refresh") setState((s) => ({ ...s, refreshing: true }));
      if (mode === "retry") setState((s) => ({ ...s, failed: false, loading: true }));
      try {
        const data = await load();
        hasData.current = true;
        setState({ data, failed: false, loading: false, refreshing: false });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) void account.reload();
        // A failed refresh keeps what is on screen; only a first load shows the failure.
        setState((s) => ({ ...s, failed: !hasData.current, loading: false, refreshing: false }));
      }
    },
    [load, account],
  );

  useFocusEffect(
    useCallback(() => {
      void run("focus");
    }, [run]),
  );

  return {
    ...state,
    refresh: useCallback(() => run("refresh"), [run]),
    retry: useCallback(() => run("retry"), [run]),
  };
}
