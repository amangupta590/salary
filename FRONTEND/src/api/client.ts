import axios from "axios";

export const dummyJson = axios.create({
  baseURL: "https://dummyjson.com",
  timeout: 25_000,
});

export function setDummyJsonAuthToken(token: string | null) {
  if (token) {
    dummyJson.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete dummyJson.defaults.headers.common.Authorization;
  }
}

export const pixabayClient = axios.create({
  baseURL: "https://pixabay.com/api/",
  timeout: 20_000,
});
