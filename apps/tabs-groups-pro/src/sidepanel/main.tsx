import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Popup } from "../popup/Popup";
import "../styles/global.scss";

document.body.dataset.view = "sidepanel";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Popup sidepanel />
  </StrictMode>
);
