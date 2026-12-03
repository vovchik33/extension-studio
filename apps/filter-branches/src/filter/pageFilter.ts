import type { PageSnapshot, UserStats } from "./types.ts";

// Chrome serializes this entire function for the page's isolated world.
// Keep runtime dependencies inside the function; type-only imports are erased.
export function installFilter(): PageSnapshot {
  const host = globalThis as typeof globalThis & {
    __studioFilterBranches?: { snapshot: () => PageSnapshot };
  };
  if (host.__studioFilterBranches)
    return host.__studioFilterBranches.snapshot();
  let query = "";
  const displayBeforeFilter = new Map<HTMLElement, string>();
  function scan(): PageSnapshot {
    const branches = document.querySelector("#branch-list");
    const table = branches ?? document.querySelector(".pull-requests-table");
    const mode = branches ? "branches" : table ? "pullRequests" : "unsupported";
    const users = new Map<string, UserStats>();
    let total = 0,
      visible = 0;
    // Restore rows from a table replaced during client-side navigation.
    for (const [row, display] of displayBeforeFilter) {
      if (!row.isConnected || !table?.contains(row)) {
        row.style.display = display;
        displayBeforeFilter.delete(row);
      }
    }
    for (const row of table?.querySelectorAll<HTMLTableRowElement>("tr") ??
      []) {
      const username = row
        .querySelector<HTMLImageElement>(".user-avatar img")
        ?.getAttribute("alt")
        ?.trim();
      if (!username) {
        // A hidden row may become a header/loading row during a table update.
        if (displayBeforeFilter.has(row)) {
          row.style.display = displayBeforeFilter.get(row)!;
          displayBeforeFilter.delete(row);
        }
        continue;
      }
      total++;
      const matches = username.toLowerCase().includes(query.toLowerCase());
      if (matches) {
        visible++;
        if (displayBeforeFilter.has(row)) {
          row.style.display = displayBeforeFilter.get(row)!;
          displayBeforeFilter.delete(row);
        }
      } else {
        if (!displayBeforeFilter.has(row))
          displayBeforeFilter.set(row, row.style.display);
        row.style.display = "none";
      }
      const stateElement = row.querySelector(".pull-request-list-trigger");
      const state =
        mode === "branches"
          ? ((["open", "declined", "merged"] as const).find((s) =>
              stateElement?.classList.contains(s),
            ) ?? "unknown")
          : "unknown";
      const countText =
        row
          .querySelector(".count-column-value.comments span")
          ?.getAttribute("title") ?? "0";
      const parsed = Number(
        (countText.match(/\d[\d,]*/)?.[0] ?? "0").replaceAll(",", ""),
      );
      const comments =
        mode === "pullRequests" && Number.isFinite(parsed) ? parsed : 0;
      const user = users.get(username) ?? {
        username,
        count: 0,
        open: 0,
        merged: 0,
        declined: 0,
        unknown: 0,
        comments: 0,
        averageComments: 0,
      };
      user.count++;
      user[state]++;
      user.comments += comments;
      user.averageComments = user.comments / user.count;
      users.set(username, user);
    }
    return {
      mode,
      query,
      total,
      visible,
      users: [...users.values()].sort(
        (a, b) =>
          b.count - a.count ||
          (mode === "pullRequests" ? a.comments - b.comments : 0) ||
          a.username.localeCompare(b.username),
      ),
    };
  }
  host.__studioFilterBranches = { snapshot: scan };
  chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (
      sender.id !== chrome.runtime.id ||
      !message ||
      typeof message !== "object"
    )
      return;
    const request = message as { type?: string; query?: unknown };
    if (request.type === "filterBranches:search") {
      if (typeof request.query !== "string") return;
      query = request.query.slice(0, 200);
    } else if (request.type !== "filterBranches:snapshot") return;
    respond(scan());
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(scan, 100);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return scan();
}
