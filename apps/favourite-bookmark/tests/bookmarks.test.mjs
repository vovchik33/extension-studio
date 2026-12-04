import test from "node:test";
import assert from "node:assert/strict";
import {
  collectCategories,
  collectFolders,
  normalizeBookmarkPreferences,
} from "../src/bookmarks.ts";

const sampleTree = [
  {
    id: "0",
    title: "",
    children: [
      {
        id: "pt",
        title: "PT",
        children: [
          { id: "one", title: "Direct bookmark", url: "https://one.example/" },
          {
            id: "info",
            title: "INFO",
            children: [
              { id: "two", title: "Nested bookmark", url: "https://two.example/" },
              { id: "empty", title: "Empty child", children: [] },
            ],
          },
        ],
      },
    ],
  },
];

test("folder options include nested paths and omit the Chrome root", () => {
  assert.deepEqual(collectFolders(sampleTree), [
    { id: "pt", path: "PT" },
    { id: "info", path: "PT / INFO" },
    { id: "empty", path: "PT / INFO / Empty child" },
  ]);
});

test("categories are flat, omit folders without direct bookmarks, and retain bookmark order", () => {
  const categories = collectCategories(sampleTree[0].children[0]);
  assert.deepEqual(categories.map(({ id, path }) => ({ id, path })), [
    { id: "pt", path: "PT" },
    { id: "info", path: "PT / INFO" },
  ]);
  assert.deepEqual(
    categories.map((category) => category.bookmarks.map((bookmark) => bookmark.id)),
    [["one"], ["two"]],
  );
});

test("saved preferences are normalized without losing valid folder states", () => {
  assert.deepEqual(
    normalizeBookmarkPreferences({
      selectedFolderId: "pt",
      expandedFolderIds: ["info", "info", 3],
      displayMode: "sidepanel",
      openInNewTab: false,
    }),
    {
      selectedFolderId: "pt",
      expandedFolderIds: ["info"],
      displayMode: "sidepanel",
      openInNewTab: false,
    },
  );
});
