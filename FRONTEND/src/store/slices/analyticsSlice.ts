import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchProducts } from "../../api/products";
import type { DummyProduct } from "../../types";

type AsyncStatus = "idle" | "loading" | "succeeded" | "failed";

interface AsyncValue<T> {
  status: AsyncStatus;
  data?: T;
  error?: string;
}

interface AnalyticsState {
  products: AsyncValue<DummyProduct[]>;
}

const initialState: AnalyticsState = {
  products: { status: "idle", data: [] },
};

function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Request failed";
}

export const fetchAnalyticsProductsThunk = createAsyncThunk(
  "analytics/fetchProducts",
  async () => {
    const data = await fetchProducts({ limit: 100, skip: 0 });
    return data.products;
  }
);

const analyticsSlice = createSlice({
  name: "analytics",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalyticsProductsThunk.pending, (state) => {
        state.products = { ...state.products, status: "loading", error: undefined };
      })
      .addCase(fetchAnalyticsProductsThunk.fulfilled, (state, action) => {
        state.products = { status: "succeeded", data: action.payload };
      })
      .addCase(fetchAnalyticsProductsThunk.rejected, (state, action) => {
        state.products = { ...state.products, status: "failed", error: toMessage(action.error) };
      });
  },
});

export default analyticsSlice.reducer;
