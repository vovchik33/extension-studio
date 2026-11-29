import { manageUi } from "./ui.mjs";
export const theme = (id, options = {}) =>
  manageUi("theme", "add", "all", id, options);
export const language = (id, options = {}) =>
  manageUi("lang", "add", "all", id, options);
