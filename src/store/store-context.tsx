"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { createClient } from "@/lib/supabase";
import type { Store } from "@/lib/db.types";

interface StoreContextValue {
  store: Store | null;
  loading: boolean;
}

const StoreContext = createContext<StoreContextValue>({
  store: null,
  loading: true,
});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase.from("stores").select("*").limit(1).single().then(({ data }) => {
      if (data) setStore(data);
      setLoading(false);
    });
  }, []);

  return (
    <StoreContext.Provider value={{ store, loading }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
