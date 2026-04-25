import { dummyJson } from "./client";
import type { DummyUser } from "../types";

export interface UsersPage {
  users: DummyUser[];
  total: number;
  skip: number;
  limit: number;
}

export async function fetchUsers(params: {
  limit: number;
  skip: number;
  q?: string;
}): Promise<UsersPage> {
  const { limit, skip, q } = params;
  if (q?.trim()) {
    const { data } = await dummyJson.get<UsersPage>("/users/search", {
      params: { q: q.trim(), limit, skip },
    });
    return data;
  }
  const { data } = await dummyJson.get<UsersPage>("/users", {
    params: { limit, skip },
  });
  return data;
}

export async function fetchUserById(id: number): Promise<DummyUser> {
  const { data } = await dummyJson.get<DummyUser>(`/users/${id}`);
  return data;
}
