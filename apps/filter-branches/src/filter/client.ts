import { installFilter } from "./pageFilter";
import type { PageSnapshot } from "./types";
export async function connectToPage(): Promise<{
  tabId: number;
  snapshot: PageSnapshot;
}> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw Error("No active tab");
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: installFilter,
  });
  if (!result?.result) throw Error("No page response");
  return { tabId: tab.id, snapshot: result.result };
}
export async function readPage(
  tabId: number,
  query?: string,
): Promise<PageSnapshot> {
  const reply: PageSnapshot | undefined = await chrome.tabs.sendMessage(
    tabId,
    query === undefined
      ? { type: "filterBranches:snapshot" }
      : { type: "filterBranches:search", query },
  );
  if (!reply || !Array.isArray(reply.users)) throw Error("No page response");
  return reply;
}
