import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchUserById, fetchUsers, type UsersPage } from "../../api/users";
import type { DummyUser } from "../../types";
import { usersPageKey } from "./keys";

type AsyncStatus = "idle" | "loading" | "succeeded" | "failed";

interface AsyncValue<T> {
  status: AsyncStatus;
  data?: T;
  error?: string;
}

interface UsersState {
  pages: Record<string, AsyncValue<UsersPage>>;
  byId: Record<number, AsyncValue<DummyUser>>;
}

const initialState: UsersState = {
  pages: {},
  byId: {},
};

function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Request failed";
}

export const fetchUsersPageThunk = createAsyncThunk(
  "users/fetchPage",
  async (params: { limit: number; skip: number; q?: string }) => {
    const data = await fetchUsers(params);
    return { key: usersPageKey(params), data };
  }
);

export const fetchUserByIdThunk = createAsyncThunk("users/fetchById", async (id: number) => {
  const data = await fetchUserById(id);
  return { id, data };
});

const usersSlice = createSlice({
  name: "users",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsersPageThunk.pending, (state, action) => {
        const key = usersPageKey(action.meta.arg);
        state.pages[key] = { ...state.pages[key], status: "loading", error: undefined };
      })
      .addCase(fetchUsersPageThunk.fulfilled, (state, action) => {
        state.pages[action.payload.key] = { status: "succeeded", data: action.payload.data };
      })
      .addCase(fetchUsersPageThunk.rejected, (state, action) => {
        const key = usersPageKey(action.meta.arg);
        state.pages[key] = { ...state.pages[key], status: "failed", error: toMessage(action.error) };
      })
      .addCase(fetchUserByIdThunk.pending, (state, action) => {
        state.byId[action.meta.arg] = {
          ...state.byId[action.meta.arg],
          status: "loading",
          error: undefined,
        };
      })
      .addCase(fetchUserByIdThunk.fulfilled, (state, action) => {
        state.byId[action.payload.id] = { status: "succeeded", data: action.payload.data };
      })
      .addCase(fetchUserByIdThunk.rejected, (state, action) => {
        state.byId[action.meta.arg] = {
          ...state.byId[action.meta.arg],
          status: "failed",
          error: toMessage(action.error),
        };
      });
  },
});

export default usersSlice.reducer;
