import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import axios, { isAxiosError } from "axios";
import type { AuthUser, Role } from "../types";
import { setDummyJsonAuthToken } from "../api/client";

const STORAGE_KEY = "ea_admin_auth";

type Permission =
  | "dashboard:view"
  | "users:view"
  | "users:edit"
  | "products:view"
  | "products:edit"
  | "products:delete"
  | "orders:view"
  | "analytics:view"
  | "settings:profile";

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    "dashboard:view",
    "users:view",
    "users:edit",
    "products:view",
    "products:edit",
    "products:delete",
    "orders:view",
    "analytics:view",
    "settings:profile",
  ],
  manager: [
    "dashboard:view",
    "users:view",
    "products:view",
    "products:edit",
    "orders:view",
    "analytics:view",
    "settings:profile",
  ],
  viewer: [
    "dashboard:view",
    "users:view",
    "products:view",
    "orders:view",
    "analytics:view",
    "settings:profile",
  ],
};

function roleFromUsername(username: string): Role {
  const u = username.toLowerCase();
  if (u.includes("admin") || u === "kminchelle" || u === "emilys") return "admin";
  if (u.includes("manager")) return "manager";
  return "viewer";
}

interface StoredAuth {
  token: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isReady: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  can: (p: Permission) => boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStored(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const s = readStored();
    if (s?.token && s.user) {
      setToken(s.token);
      setUser(s.user);
      setDummyJsonAuthToken(s.token);
    }
    setIsReady(true);
  }, []);

  const persist = useCallback((next: StoredAuth | null) => {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const u = username.trim();
    const p = password.trim();
    let data: {
      id: number;
      username: string;
      email: string;
      firstName: string;
      lastName: string;
      image?: string;
      /** Legacy field */
      token?: string;
      /** Current auth field */
      accessToken?: string;
    };
    try {
      const res = await axios.post<typeof data>("https://dummyjson.com/auth/login", {
        username: u,
        password: p,
        expiresInMins: 60,
      });
      data = res.data;
    } catch (err) {
      if (isAxiosError(err)) {
        const raw = err.response?.data as { message?: string | string[] };
        const piece = raw?.message;
        const msg = Array.isArray(piece) ? piece.join(" ") : piece;
        throw new Error(
          msg ||
            err.response?.statusText ||
            `Login failed (${err.response?.status ?? "network"})`
        );
      }
      throw err;
    }

    const jwt = data.accessToken ?? data.token;
    if (!jwt) {
      throw new Error(
        "Login succeeded but no token was returned. Check API response format."
      );
    }

    const role = roleFromUsername(data.username);
    const authUser: AuthUser = {
      id: data.id,
      username: data.username,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      image: data.image,
      role,
    };
    setToken(jwt);
    setUser(authUser);
    setDummyJsonAuthToken(jwt);
    persist({ token: jwt, user: authUser });
  }, [persist]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setDummyJsonAuthToken(null);
    persist(null);
  }, [persist]);

  const can = useCallback(
    (p: Permission) => {
      if (!user) return false;
      return ROLE_PERMISSIONS[user.role].includes(p);
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isReady,
      login,
      logout,
      can,
      isAuthenticated: Boolean(token && user),
    }),
    [user, token, isReady, login, logout, can]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export type { Permission };
