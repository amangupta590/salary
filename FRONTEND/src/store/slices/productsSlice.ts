import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  addProduct,
  deleteProduct,
  fetchCategories,
  fetchProducts,
  updateProduct,
  type ProductsPage,
} from "../../api/products";
import type { DummyProduct } from "../../types";
import { productsPageKey } from "./keys";

type AsyncStatus = "idle" | "loading" | "succeeded" | "failed";

interface AsyncValue<T> {
  status: AsyncStatus;
  data?: T;
  error?: string;
}

interface ProductsState {
  pages: Record<string, AsyncValue<ProductsPage>>;
  categories: AsyncValue<string[]>;
}

const initialState: ProductsState = {
  pages: {},
  categories: { status: "idle", data: [] },
};

function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Request failed";
}

export const fetchProductsPageThunk = createAsyncThunk(
  "products/fetchPage",
  async (params: {
    limit: number;
    skip: number;
    q?: string;
    sortBy?: string;
    order?: "asc" | "desc";
    category?: string;
  }) => {
    const data = await fetchProducts(params);
    return { key: productsPageKey(params), data };
  }
);

export const fetchCategoriesThunk = createAsyncThunk("products/fetchCategories", async () => {
  return fetchCategories();
});

export const updateProductThunk = createAsyncThunk(
  "products/update",
  async (args: {
    id: number;
    patch: Partial<Pick<DummyProduct, "title" | "price" | "stock" | "description">>;
  }) => {
    return updateProduct(args.id, args.patch);
  }
);

export const deleteProductThunk = createAsyncThunk("products/delete", async (id: number) => {
  return deleteProduct(id);
});

export const addProductThunk = createAsyncThunk(
  "products/add",
  async (body: Record<string, unknown>) => {
    return addProduct(body);
  }
);

const productsSlice = createSlice({
  name: "products",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProductsPageThunk.pending, (state, action) => {
        const key = productsPageKey(action.meta.arg);
        state.pages[key] = { ...state.pages[key], status: "loading", error: undefined };
      })
      .addCase(fetchProductsPageThunk.fulfilled, (state, action) => {
        state.pages[action.payload.key] = { status: "succeeded", data: action.payload.data };
      })
      .addCase(fetchProductsPageThunk.rejected, (state, action) => {
        const key = productsPageKey(action.meta.arg);
        state.pages[key] = { ...state.pages[key], status: "failed", error: toMessage(action.error) };
      })
      .addCase(fetchCategoriesThunk.pending, (state) => {
        state.categories = { ...state.categories, status: "loading", error: undefined };
      })
      .addCase(fetchCategoriesThunk.fulfilled, (state, action) => {
        state.categories = { status: "succeeded", data: action.payload };
      })
      .addCase(fetchCategoriesThunk.rejected, (state, action) => {
        state.categories = { ...state.categories, status: "failed", error: toMessage(action.error) };
      });
  },
});

export default productsSlice.reducer;
