import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchCarts, type CartsPage } from "../../api/carts";
import { fetchProducts } from "../../api/products";
import { cartsPageKey } from "./keys";

type AsyncStatus = "idle" | "loading" | "succeeded" | "failed";

interface AsyncValue<T> {
  status: AsyncStatus;
  data?: T;
  error?: string;
}

interface OrdersState {
  pages: Record<string, AsyncValue<CartsPage>>;
  categoryProductIds: Record<string, AsyncValue<number[]>>;
}

const initialState: OrdersState = {
  pages: {},
  categoryProductIds: {},
};

function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Request failed";
}

export const fetchCartsPageThunk = createAsyncThunk(
  "orders/fetchCartsPage",
  async (params: { limit: number; skip: number }) => {
    const data = await fetchCarts(params);
    return { key: cartsPageKey(params), data };
  }
);

export const fetchCategoryProductIdsThunk = createAsyncThunk(
  "orders/fetchCategoryProductIds",
  async (category: string) => {
    const data = await fetchProducts({ category, limit: 100, skip: 0 });
    return { category, ids: data.products.map((p) => p.id) };
  }
);

const ordersSlice = createSlice({
  name: "orders",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCartsPageThunk.pending, (state, action) => {
        const key = cartsPageKey(action.meta.arg);
        state.pages[key] = { ...state.pages[key], status: "loading", error: undefined };
      })
      .addCase(fetchCartsPageThunk.fulfilled, (state, action) => {
        state.pages[action.payload.key] = { status: "succeeded", data: action.payload.data };
      })
      .addCase(fetchCartsPageThunk.rejected, (state, action) => {
        const key = cartsPageKey(action.meta.arg);
        state.pages[key] = { ...state.pages[key], status: "failed", error: toMessage(action.error) };
      })
      .addCase(fetchCategoryProductIdsThunk.pending, (state, action) => {
        state.categoryProductIds[action.meta.arg] = {
          ...state.categoryProductIds[action.meta.arg],
          status: "loading",
          error: undefined,
        };
      })
      .addCase(fetchCategoryProductIdsThunk.fulfilled, (state, action) => {
        state.categoryProductIds[action.payload.category] = {
          status: "succeeded",
          data: action.payload.ids,
        };
      })
      .addCase(fetchCategoryProductIdsThunk.rejected, (state, action) => {
        state.categoryProductIds[action.meta.arg] = {
          ...state.categoryProductIds[action.meta.arg],
          status: "failed",
          error: toMessage(action.error),
        };
      });
  },
});

export default ordersSlice.reducer;
