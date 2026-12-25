import { expect, test } from "vite-plus/test";

import { toAddress } from "./address.ts";

test.each([
  ["example.com", "https://example.com"],
  ["news.ycombinator.com/item?id=1", "https://news.ycombinator.com/item?id=1"],
  ["localhost:3000/a", "http://localhost:3000/a"],
  ["192.168.1.5:8096", "http://192.168.1.5:8096"],
  ["http://example.com", "http://example.com"],
])("%s is an address", (typed, address) => {
  expect(toAddress(typed)).toBe(address);
});

test.each([
  "how tall is everest",
  "node.js tutorial",
  "weather",
  "3.14",
  "",
  "javascript:alert(1)",
])("%s is a search", (typed) => {
  expect(toAddress(typed)).toBeNull();
});
