import { dummyJson } from "./client";
import type { DummyCart } from "../types";

export interface CartsPage {
  carts: DummyCart[];
  total: number;
  skip: number;
  limit: number;
}

export async function fetchCarts(params: {
  limit: number;
  skip: number;
}): Promise<CartsPage> {
  const { data } = await dummyJson.get<CartsPage>("/carts", { params });
  return data;
}
