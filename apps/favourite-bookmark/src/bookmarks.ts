export const BOOKMARK_PREFERENCES_KEY = "bookmarkPreferences";

export type DisplayMode = "popup" | "sidepanel";

export interface BookmarkPreferences {
  selectedFolderId: string;
  expandedFolderIds: string[];
  displayMode: DisplayMode;
  openInNewTab: boolean;
}

export interface FolderOption {
  id: string;
  path: string;
}

export interface BookmarkCategory {
  id: string;
  path: string;
  bookmarks: chrome.bookmarks.BookmarkTreeNode[];
}

export const DEFAULT_BOOKMARK_PREFERENCES: BookmarkPreferences = {
  selectedFolderId: "",
  expandedFolderIds: [],
  displayMode: "popup",
  openInNewTab: true,
};

export function normalizeBookmarkPreferences(value: unknown): BookmarkPreferences {
  if (!value || typeof value !== "object") {
    return { ...DEFAULT_BOOKMARK_PREFERENCES };
  }

  const saved = value as Partial<BookmarkPreferences>;
  return {
    selectedFolderId:
      typeof saved.selectedFolderId === "string" ? saved.selectedFolderId : "",
    expandedFolderIds: Array.isArray(saved.expandedFolderIds)
      ? [...new Set(saved.expandedFolderIds.filter((id): id is string => typeof id === "string"))]
      : [],
    displayMode: saved.displayMode === "sidepanel" ? "sidepanel" : "popup",
    openInNewTab: saved.openInNewTab !== false,
  };
}

export function collectFolders(
  roots: chrome.bookmarks.BookmarkTreeNode[],
): FolderOption[] {
  const folders: FolderOption[] = [];

  function visit(node: chrome.bookmarks.BookmarkTreeNode, parentPath: string[]) {
    if (node.url) return;

    if (node.id === "0") {
      node.children?.forEach((child) => visit(child, parentPath));
      return;
    }

    const path = [...parentPath, node.title || "Unnamed folder"];
    folders.push({ id: node.id, path: path.join(" / ") });
    node.children?.forEach((child) => visit(child, path));
  }

  roots.forEach((root) => visit(root, []));
  return folders;
}

export function collectCategories(
  folder: chrome.bookmarks.BookmarkTreeNode,
): BookmarkCategory[] {
  const categories: BookmarkCategory[] = [];

  function visit(node: chrome.bookmarks.BookmarkTreeNode, parentPath: string[]) {
    const path = [...parentPath, node.title || "Unnamed folder"];
    const children = node.children ?? [];
    const bookmarks = children.filter((child) => Boolean(child.url));

    if (bookmarks.length > 0) {
      categories.push({
        id: node.id,
        path: path.join(" / "),
        bookmarks,
      });
    }

    children
      .filter((child) => !child.url)
      .forEach((child) => visit(child, path));
  }

  visit(folder, []);
  return categories;
}
