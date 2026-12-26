import { expect, test } from "vite-plus/test";

import { appendEntry, emptyLogSession, renderLog } from "./log.ts";

test("folds consecutive identical events with a count and time range", () => {
  let session = { ...emptyLogSession(), recording: true, startedAt: 1000 };
  session = appendEntry(
    session,
    { weight: 2, page: "https://x.com", text: "!move right -> edge", foldKey: "edge:right" },
    2000,
  );
  session = appendEntry(
    session,
    { weight: 2, page: "https://x.com", text: "!move right -> edge", foldKey: "edge:right" },
    3500,
  );
  expect(session.entries).toHaveLength(1);
  expect(renderLog(session)).toContain("01.0s–02.5s !move right -> edge ×2");
});

test("drops routine lines first and keeps dead-end lines when full", () => {
  let session = { ...emptyLogSession(), recording: true, startedAt: 0 };
  session = appendEntry(
    session,
    { weight: 2, page: "https://x.com", text: "!move right -> edge", details: ["missed: Home"] },
    1000,
    3,
  );
  session = appendEntry(
    session,
    { weight: 0, page: "https://x.com", text: "move down -> a" },
    2000,
    3,
  );
  session = appendEntry(
    session,
    { weight: 0, page: "https://x.com", text: "move down -> b" },
    3000,
    3,
  );
  session = appendEntry(
    session,
    { weight: 0, page: "https://x.com", text: "move down -> c" },
    4000,
    3,
  );

  expect(session.dropped).toBe(1);
  const rendered = renderLog(session);
  expect(rendered).toContain("(dropped 1 routine lines)");
  expect(rendered).toContain("!move right -> edge");
  expect(rendered).toContain("  missed: Home");
  expect(rendered).not.toContain("move down -> a");
});
