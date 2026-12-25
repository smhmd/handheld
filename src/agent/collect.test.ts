import { expect, test } from "vite-plus/test";

import { mergeSameLinks } from "./collect.ts";

function link(content: string, href: string, top: number, height: number) {
  const item = document.createElement("a");
  item.href = href;
  item.innerHTML = content;
  return { item, rect: { left: 0, right: 200, top, bottom: top + height } };
}

test("a card's thumbnail and headline are one target, the larger one", () => {
  const thumbnail = link("<img alt='A cat'>", "https://example.com/1", 0, 120);
  const headline = link("Cat does thing", "https://example.com/1", 130, 40);
  const video = link("<img alt=''> 8:11:13", "https://example.com/3", 300, 120);
  const title = link("A long video", "https://example.com/3", 430, 40);
  const other = link("Dog does thing", "https://example.com/2", 180, 40);
  const items = (links: ReturnType<typeof link>[]) => mergeSameLinks(links).map(({ item }) => item);
  expect(items([headline, thumbnail, other])).toEqual([thumbnail.item, other.item]);
  expect(items([video, title])).toEqual([video.item]);
});

test("differently named links to one address stay separate", () => {
  const links = [
    link("Sign in", "https://example.com/account", 0, 20),
    link("Create account", "https://example.com/account", 25, 20),
  ];
  expect(mergeSameLinks(links)).toEqual(links);
});

test("the same card repeated far apart stays reachable in both places", () => {
  const links = [
    link("Story", "https://example.com/1", 0, 40),
    link("Story", "https://example.com/1", 900, 40),
  ];
  expect(mergeSameLinks(links)).toEqual(links);
});
