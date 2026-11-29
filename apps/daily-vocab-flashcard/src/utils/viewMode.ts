export type ViewMode = "popup" | "sidepanel";
export const popupPath = "src/popup/index.html";
let updates: Promise<void> = Promise.resolve();
export function applyViewMode(mode: ViewMode): Promise<void> {
  const update = updates
    .catch(() => {})
    .then(async () => {
      await chrome.sidePanel.setPanelBehavior({
        openPanelOnActionClick: mode === "sidepanel",
      });
      await chrome.action.setPopup({
        popup: mode === "sidepanel" ? "" : popupPath,
      });
    });
  updates = update;
  return update;
}
export async function rememberViewMode(mode: ViewMode): Promise<void> {
  await applyViewMode(mode);
  await chrome.storage.local.set({
    viewMode: mode,
    sidebarDefaultApplied: true,
  });
}
export async function restoreViewMode(): Promise<void> {
  const { viewMode, sidebarDefaultApplied } = await chrome.storage.local.get([
    "viewMode",
    "sidebarDefaultApplied",
  ]);
  if (!sidebarDefaultApplied) {
    await rememberViewMode("sidepanel");
    return;
  }
  await applyViewMode(viewMode === "popup" ? "popup" : "sidepanel");
}
