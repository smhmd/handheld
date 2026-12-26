import { expect, test } from "vite-plus/test";

import { appendEntry, emptyLogSession, renderLog } from "./log.ts";

test("folds consecutive identical events with a count", () => {
  let session = { ...emptyLogSession(), recording: true, startedAt: 1000 };
  session = appendEntry(session, {
    weight: 2,
    page: "https://x.com",
    text: "!move right -> edge",
    foldKey: "edge:right",
  });
  session = appendEntry(session, {
    weight: 2,
    page: "https://x.com",
    text: "!move right -> edge",
    foldKey: "edge:right",
  });
  expect(session.entries).toHaveLength(1);
  expect(renderLog(session)).toContain("#1 !move right -> edge ×2");
});

test("drops routine lines first and keeps dead-end lines when full", () => {
  let session = { ...emptyLogSession(), recording: true, startedAt: 0 };
  session = appendEntry(
    session,
    { weight: 2, page: "https://x.com", text: "!move right -> edge", details: ["missed: Home"] },
    3,
  );
  session = appendEntry(session, { weight: 0, page: "https://x.com", text: "move down -> a" }, 3);
  session = appendEntry(session, { weight: 0, page: "https://x.com", text: "move down -> b" }, 3);
  session = appendEntry(session, { weight: 0, page: "https://x.com", text: "move down -> c" }, 3);

  expect(session.dropped).toBe(1);
  const rendered = renderLog(session);
  expect(rendered).toContain("(dropped 1 routine lines)");
  expect(rendered).toContain("#1 !move right -> edge");
  expect(rendered).toContain("  missed: Home");
  expect(rendered).not.toContain("move down -> a");
});
