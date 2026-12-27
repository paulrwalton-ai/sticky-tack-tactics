import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { ApiError, getMe, type GetMeOutput } from "@/lib/api.gen";
import { supabase } from "@/integrations/supabase/client";
import { BackendUnavailableError, isBackendAvailable } from "@/lib/lovable-api";

export type AccountStatus = "loading" | "ready" | "signedOut" | "unavailable" | "error";

interface AccountValue {
  status: AccountStatus;
  me: GetMeOutput | null;
  reload: () => Promise<void>;
}

const AccountContext = createContext<AccountValue | null>(null);

/** Who is using the app, read from the same Bench'd account the website uses. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AccountStatus>("loading");
  const [me, setMe] = useState<GetMeOutput | null>(null);

  const reload = useCallback(async () => {
    if (!isBackendAvailable()) {
      setStatus("unavailable");
      return;
    }
    try {
      const next = await getMe();
      setMe(next);
      setStatus("ready");
    } catch (error) {
      if (error instanceof BackendUnavailableError) setStatus("unavailable");
      else if (error instanceof ApiError && error.status === 401) {
        setMe(null);
        setStatus("signedOut");
      } else setStatus("error");
    }
  }, []);

  useEffect(() => {
    void reload();
    // Signing in or out anywhere in the app re-reads who is using it. Deferred: the auth client
    // must not be called again from inside its own callback.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
      if (event === "SIGNED_OUT") {
        setMe(null);
        setStatus("signedOut");
        return;
      }
      setTimeout(() => void reload(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [reload]);

  const value = useMemo(() => ({ status, me, reload }), [status, me, reload]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount needs AccountProvider");
  return value;
}
