import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface NotificationItem {
  id: string;
  title: string;
  message?: string;
  type: "info" | "success" | "error";
  at: number;
}

interface NotificationContextValue {
  items: NotificationItem[];
  push: (n: Omit<NotificationItem, "id" | "at">) => void;
  dismiss: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(
  null
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const push = useCallback((n: Omit<NotificationItem, "id" | "at">) => {
    const id = crypto.randomUUID();
    setItems((prev) => [
      { ...n, id, at: Date.now() },
      ...prev.filter((x) => Date.now() - x.at < 60_000).slice(0, 8),
    ]);
  }, []);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const value = useMemo(
    () => ({ items, push, dismiss }),
    [items, push, dismiss]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx)
    throw new Error("useNotifications must be used within NotificationProvider");
  return ctx;
}
