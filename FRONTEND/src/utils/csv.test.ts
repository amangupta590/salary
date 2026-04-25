import { describe, expect, it } from "vitest";
import { rowsToCsv } from "./csv";

describe("rowsToCsv", () => {
  it("escapes commas and quotes", () => {
    const csv = rowsToCsv([{ a: 'hello, "world"' }]);
    expect(csv).toContain('"hello, ""world"""');
  });
});
