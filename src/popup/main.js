/**
 * Tabs Flow Pro - Popup UI controller
 */

document.addEventListener("DOMContentLoaded", async () => {
  const groupsContainer = document.getElementById("groups-container");
  const openOptionsBtn = document.getElementById("open-options");
  const tagsFilterBar = document.getElementById("popup-tags-filter-bar");
  const mergeWindowsBtn = document.getElementById("merge-windows");
  const closeAllTabsBtn = document.getElementById("close-all-tabs");

  let selectedTags = ["All"];
  let expandedGroupId = null;
  let manualOverrides = {};

  // Open Options page
  openOptionsBtn.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  // Storage and tabs loader
  async function loadAndCountTabs() {
    try {
      const domainGroups = await getStorageData("domainGroups", []);
      const favorites = await getStorageData("favorite_tabs", []);
      manualOverrides = await getStorageData("manualOverrides", {});
      const tabs = await chrome.tabs.query({ windowType: 'normal' });
      const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // Gather unique tags
      const tagsSet = new Set();
      domainGroups.forEach(group => {
        if (group.tags && Array.isArray(group.tags)) {
          group.tags.forEach(t => {
            if (t) tagsSet.add(t);
          });
        }
      });
      const allUniqueTags = ["All", ...Array.from(tagsSet)];

      // Render tags bar
      renderTagsBar(allUniqueTags);

      // Create full groups list
      const favoriteGroup = {
        id: "group-favorite",
        name: "Favorite",
        domains: [],
        keywords: [],
        tags: [],
        active: true,
        color: "#F59E0B"
      };

      const unknownGroup = {
        id: "group-unknown",
        name: "Unknown",
        domains: [],
        keywords: [],
        tags: [],
        active: true,
        color: "#64748B"
      };

      const allGroupsList = [favoriteGroup, unknownGroup, ...domainGroups];

      // Filter groups
      let filteredGroups = [];
      if (selectedTags.includes("All")) {
        filteredGroups = allGroupsList;
      } else {
        const filteredStandard = domainGroups.filter(g => 
          g.tags && g.tags.some(t => selectedTags.includes(t))
        );
        filteredGroups = [favoriteGroup, unknownGroup, ...filteredStandard];
      }

      groupsContainer.innerHTML = "";

      if (filteredGroups.length === 0) {
        groupsContainer.innerHTML = '<div class="empty-state">No matching groups.</div>';
        return;
      }

      // Render filtered groups
      filteredGroups.forEach(group => {
        const groupTabsList = getGroupTabs(group, tabs, favorites, domainGroups, filteredGroups);
        const combinedTabsList = getCombinedGroupTabs(group, tabs, favorites, domainGroups, filteredGroups);
        const isExpanded = expandedGroupId === group.id;

        const isCurrentTabInGroup = currentTab ? groupTabsList.some(t => t.id === currentTab.id) : false;

        const groupEl = document.createElement("div");
        groupEl.className = "group-container";

        const color = group.color || "#8b5cf6";
        const tabCount = groupTabsList.length;

        // Render Group Primary Row
        const primaryRow = document.createElement("div");
        primaryRow.className = "group-row";

        // Left button (expand/collapse)
        const leftBtn = document.createElement("button");
        leftBtn.className = "group-left-btn";
        leftBtn.title = isExpanded ? "Collapse Tabs" : "Expand Tabs";
        leftBtn.innerHTML = `
          <span class="group-color-dot" style="background-color: ${color}"></span>
          <span class="group-name ${isCurrentTabInGroup ? 'active-tab-in-group' : ''}">${group.name}</span>
          <span class="group-count ${isCurrentTabInGroup ? 'active-tab-in-group' : ''}">(${tabCount})</span>
        `;
        leftBtn.addEventListener("click", () => {
          expandedGroupId = isExpanded ? null : group.id;
          loadAndCountTabs();
        });
        primaryRow.appendChild(leftBtn);

        // Actions container
        const actionsContainer = document.createElement("div");
        actionsContainer.className = "group-actions";

        // Plus/Minus to add/remove current tab (exclude special groups)
        if (group.id !== "group-unknown" && group.id !== "group-favorite") {
          const addRemoveBtn = document.createElement("button");
          if (isCurrentTabInGroup) {
            addRemoveBtn.className = "row-action-btn remove-tab-btn";
            addRemoveBtn.title = "Remove current tab from group";
            addRemoveBtn.innerHTML = `
              <svg style="width: 14px; height: 14px;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>
            `;
            addRemoveBtn.addEventListener("click", async (e) => {
              e.stopPropagation();
              await handleRemoveCurrentTabFromGroup(group, currentTab, domainGroups);
            });
          } else {
            addRemoveBtn.className = "row-action-btn add-tab-btn";
            addRemoveBtn.title = currentTab ? "Add current tab to group" : "No active tab selected";
            if (!currentTab) addRemoveBtn.style.opacity = "0.3";
            addRemoveBtn.innerHTML = `
              <svg style="width: 14px; height: 14px;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            `;
            if (currentTab) {
              addRemoveBtn.addEventListener("click", async (e) => {
                e.stopPropagation();
                await handleAddCurrentTabToGroup(group, currentTab, domainGroups);
              });
            }
          }
          actionsContainer.appendChild(addRemoveBtn);
        }

        // Close Group Button
        const closeGroupBtn = document.createElement("button");
        closeGroupBtn.className = "row-action-btn close-btn";
        closeGroupBtn.title = "Close Tabs in Group";
        closeGroupBtn.innerHTML = `
          <svg style="width: 14px; height: 14px;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        `;
        closeGroupBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          await handleCloseGroupTabs(groupTabsList);
        });
        actionsContainer.appendChild(closeGroupBtn);

        // Focus Group Button
        const focusGroupBtn = document.createElement("button");
        focusGroupBtn.className = "row-action-btn focus-btn";
        focusGroupBtn.title = "Move Group Tabs to Separate Window";
        focusGroupBtn.innerHTML = `
          <svg style="width: 14px; height: 14px;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
        `;
        focusGroupBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          await handleFocusGroupTabs(group, groupTabsList);
        });
        actionsContainer.appendChild(focusGroupBtn);

        primaryRow.appendChild(actionsContainer);
        groupEl.appendChild(primaryRow);

        // Render Expanded Tabs
        if (isExpanded) {
          const expandedList = document.createElement("div");
          expandedList.className = "expanded-tabs-list";

          if (combinedTabsList.length === 0) {
            expandedList.innerHTML = '<div class="empty-state" style="padding: 4px 0;">No tabs in this group.</div>';
          } else {
            combinedTabsList.forEach(tab => {
              const tabItem = document.createElement("div");
              tabItem.className = "expanded-tab-item";

              // Left part info
              const infoLeft = document.createElement("div");
              infoLeft.className = "tab-info-left";

              const favImg = document.createElement("img");
              favImg.className = "tab-favicon";
              favImg.src = tab.favIconUrl || `https://www.google.com/s2/favicons?sz=64&domain=${tab.url ? new URL(tab.url).hostname : 'about:blank'}`;
              favImg.addEventListener("error", () => {
                favImg.src = "https://www.google.com/s2/favicons?sz=64&domain=about:blank";
              });
              infoLeft.appendChild(favImg);

              const titleBtn = document.createElement("button");
              titleBtn.className = `tab-title-btn ${tab.active ? 'active-tab' : ''}`;
              if (!tab.isOpen) titleBtn.style.color = "#94a3b8";
              titleBtn.title = tab.isOpen ? "Activate Tab and Window" : "Restore / Open favorite link in active window";
              titleBtn.innerHTML = `${tab.title} ${!tab.isOpen ? '<span style="font-size: 9px; color: #94a3b8; font-style: italic; font-weight: normal; margin-left: 2px;">(closed)</span>' : ''}`;
              titleBtn.addEventListener("click", () => {
                handleTabClick(tab);
              });
              infoLeft.appendChild(titleBtn);

              tabItem.appendChild(infoLeft);

              // Right part actions
              const tabActions = document.createElement("div");
              tabActions.className = "tab-actions";

              // Flag button
              const flagBtn = document.createElement("button");
              flagBtn.className = "tab-flag-btn";
              flagBtn.title = tab.isFavorite ? "Unflag / Unmark as favorite" : "Flag / Mark as favorite";
              if (tab.isFavorite) {
                flagBtn.innerHTML = `
                  <svg style="width: 14px; height: 14px; color: #4f46e5; fill: #818cf8;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
                `;
              } else {
                flagBtn.innerHTML = `
                  <svg style="width: 14px; height: 14px; color: #cbd5e1;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
                `;
              }
              flagBtn.addEventListener("click", async () => {
                await toggleFavorite(tab);
              });
              tabActions.appendChild(flagBtn);

              // Close tab button
              const closeBtn = document.createElement("button");
              closeBtn.className = "tab-close-btn";
              if (!tab.isOpen) {
                closeBtn.disabled = true;
                closeBtn.style.opacity = "0.3";
                closeBtn.style.cursor = "not-allowed";
              }
              closeBtn.title = tab.isOpen ? "Close Tab" : "Tab is closed";
              closeBtn.innerHTML = `
                <svg style="width: 10px; height: 10px;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              `;
              if (tab.isOpen) {
                closeBtn.addEventListener("click", async () => {
                  await chrome.tabs.remove(tab.id);
                  loadAndCountTabs();
                });
              }
              tabActions.appendChild(closeBtn);

              tabItem.appendChild(tabActions);
              expandedList.appendChild(tabItem);
            });
          }

          groupEl.appendChild(expandedList);
        }

        groupsContainer.appendChild(groupEl);
      });

    } catch (err) {
      console.error(err);
      groupsContainer.innerHTML = '<div class="empty-state">Error listing groups.</div>';
    }
  }

  // Render horizontal tags filter
  function renderTagsBar(tags) {
    tagsFilterBar.innerHTML = "";
    tags.forEach(tag => {
      const isSelected = selectedTags.includes(tag);
      const btn = document.createElement("button");
      btn.className = `tag-btn ${isSelected ? 'active' : ''}`;
      btn.textContent = tag === "All" ? "#All" : `#${tag}`;
      btn.addEventListener("click", () => {
        if (tag === "All") {
          selectedTags = ["All"];
        } else {
          if (selectedTags.includes("All")) {
            selectedTags = [tag];
          } else {
            if (selectedTags.includes(tag)) {
              selectedTags = selectedTags.filter(t => t !== tag);
              if (selectedTags.length === 0) selectedTags = ["All"];
            } else {
              selectedTags.push(tag);
            }
          }
        }
        loadAndCountTabs();
      });
      tagsFilterBar.appendChild(btn);
    });
  }

  // Tab Filtering logic per group helper
  function getGroupTabs(group, tabs, favorites, domainGroups, filteredGroups) {
    const eligibleTabs = tabs.filter(t => t.url && !t.url.startsWith("chrome://") && !t.url.startsWith("chrome-extension://"));

    if (group.id === "group-favorite") {
      return eligibleTabs.filter(tab => favorites.some(f => f.url === tab.url));
    }

    if (group.id === "group-unknown") {
      const otherFilteredGroups = filteredGroups.filter(g => g.id !== "group-unknown" && g.id !== "group-favorite");
      return eligibleTabs.filter(tab => {
        const overrideGroupId = manualOverrides[tab.url];
        if (overrideGroupId) {
          const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
          const hasExplicitOtherGroups = arr.some(id => id !== "group-unknown" && id !== "none");
          if (hasExplicitOtherGroups) {
            return false;
          }
          if (arr.includes("group-unknown") || arr.includes("none")) {
            return true;
          }
        }

        let matchesAnyOther = false;
        otherFilteredGroups.forEach(og => {
          try {
            const host = new URL(tab.url).hostname.toLowerCase();
            const title = (tab.title || "").toLowerCase();

            const domainMatch = og.domains.some(d => {
              const cleanD = d.trim().toLowerCase();
              if (cleanD.startsWith("*.")) {
                return host.endsWith(cleanD.substring(2)) || host === cleanD.substring(2);
              }
              return host.includes(cleanD) || cleanD.includes(host);
            });

            const keywordMatch = og.keywords && og.keywords.some(kw => {
              const cleanKw = kw.trim().toLowerCase();
              return cleanKw && (title.includes(cleanKw) || host.includes(cleanKw));
            });

            if (domainMatch || keywordMatch) {
              matchesAnyOther = true;
            }
          } catch {}
        });
        return !matchesAnyOther;
      });
    }

    // Standard group
    return eligibleTabs.filter(tab => {
      try {
        const overrideGroupId = manualOverrides[tab.url];
        if (overrideGroupId) {
          const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
          if (arr.includes(group.id)) {
            return true;
          }
          const hasManualAssignments = arr.some(id => id !== "group-unknown");
          if (hasManualAssignments) {
            return false;
          }
        }

        const host = new URL(tab.url).hostname.toLowerCase();
        const title = (tab.title || "").toLowerCase();

        const domainMatch = group.domains.some(d => {
          const cleanD = d.trim().toLowerCase();
          if (cleanD.startsWith("*.")) {
            return host.endsWith(cleanD.substring(2)) || host === cleanD.substring(2);
          }
          return host.includes(cleanD) || cleanD.includes(host);
        });

        const keywordMatch = group.keywords && group.keywords.some(kw => {
          const cleanKw = kw.trim().toLowerCase();
          return cleanKw && (title.includes(cleanKw) || host.includes(cleanKw));
        });

        return domainMatch || keywordMatch;
      } catch {
        return false;
      }
    });
  }

  // Get combined open tabs + closed favorites
  function getCombinedGroupTabs(group, tabs, favorites, domainGroups, filteredGroups) {
    const openTabs = getGroupTabs(group, tabs, favorites, domainGroups, filteredGroups);

    const openTabsWithFavInfo = openTabs.map(ot => {
      return {
        id: ot.id,
        title: ot.title,
        url: ot.url,
        favIconUrl: ot.favIconUrl,
        active: ot.active,
        isFavorite: favorites.some(f => f.url === ot.url),
        isOpen: true,
        windowId: ot.windowId
      };
    });

    if (group.id === "group-favorite") {
      const closedFavorites = favorites
        .filter(f => !openTabs.some(ot => ot.url === f.url))
        .map(f => {
          return {
            id: "fav-" + f.url,
            title: f.title,
            url: f.url,
            favIconUrl: f.favIconUrl,
            active: false,
            isFavorite: true,
            isOpen: false
          };
        });
      return [...openTabsWithFavInfo, ...closedFavorites];
    }

    return openTabsWithFavInfo;
  }

  // Handle Tab Activation or Creation
  async function handleTabClick(tab) {
    if (tab.isOpen === false) {
      await chrome.tabs.create({ url: tab.url });
    } else {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    loadAndCountTabs();
  }

  // Toggle Favorite/Flag status
  async function toggleFavorite(tab) {
    let favorites = await getStorageData("favorite_tabs", []);
    const isFav = favorites.some(f => f.url === tab.url);
    if (isFav) {
      favorites = favorites.filter(f => f.url !== tab.url);
    } else {
      let domain = "unknown";
      try {
        domain = new URL(tab.url).hostname;
      } catch {}
      favorites.push({
        url: tab.url,
        title: tab.title || tab.url,
        domain: domain,
        favIconUrl: tab.favIconUrl || "",
        groupId: "group-favorite"
      });
    }
    await setStorageData("favorite_tabs", favorites);
    loadAndCountTabs();
  }

  // Add current tab to a domain group
  async function handleAddCurrentTabToGroup(group, currentTab, domainGroups) {
    try {
      const overrides = await getStorageData("manualOverrides", {});
      const currentVal = overrides[currentTab.url];
      let currentArr = Array.isArray(currentVal) ? currentVal : (currentVal ? [currentVal] : []);
      if (!currentArr.includes(group.id)) {
        currentArr = [...currentArr, group.id].filter(id => id !== "none");
      }
      overrides[currentTab.url] = currentArr;
      await setStorageData("manualOverrides", overrides);

      const urlObj = new URL(currentTab.url);
      const domainToAdd = urlObj.hostname.toLowerCase();

      domainGroups = domainGroups.map(g => {
        if (g.id === group.id) {
          if (!g.domains.includes(domainToAdd)) {
            return { ...g, domains: [...g.domains, domainToAdd] };
          }
        }
        return g;
      });

      await setStorageData("domainGroups", domainGroups);
      setTimeout(loadAndCountTabs, 100);
    } catch (e) {
      console.error(e);
    }
  }

  // Remove current tab from a domain group
  async function handleRemoveCurrentTabFromGroup(group, currentTab, domainGroups) {
    try {
      const overrides = await getStorageData("manualOverrides", {});
      const currentVal = overrides[currentTab.url];
      let currentArr = Array.isArray(currentVal) ? currentVal : (currentVal ? [currentVal] : []);
      currentArr = currentArr.filter(id => id !== group.id);
      if (currentArr.length === 0) {
        currentArr = ["none"];
      }
      overrides[currentTab.url] = currentArr;
      await setStorageData("manualOverrides", overrides);

      const urlObj = new URL(currentTab.url);
      const domainToRemove = urlObj.hostname.toLowerCase();

      domainGroups = domainGroups.map(g => {
        if (g.id === group.id) {
          return { ...g, domains: g.domains.filter(d => d.trim().toLowerCase() !== domainToRemove) };
        }
        return g;
      });

      await setStorageData("domainGroups", domainGroups);
      setTimeout(loadAndCountTabs, 100);
    } catch (e) {
      console.error(e);
    }
  }

  // Close specific group's tabs
  async function handleCloseGroupTabs(groupTabsList) {
    const openTabs = groupTabsList.filter(t => t.id !== undefined);
    if (openTabs.length > 0) {
      const ids = openTabs.map(t => t.id);
      await chrome.tabs.remove(ids);
      loadAndCountTabs();
    }
  }

  // Focus Group tabs (move them to a separate window)
  async function handleFocusGroupTabs(group, groupTabsList) {
    const openTabs = groupTabsList.filter(t => t.id !== undefined);
    if (openTabs.length > 0) {
      const tabIds = openTabs.map(t => t.id);
      const firstTabId = tabIds[0];
      try {
        const newWindow = await chrome.windows.create({ tabId: firstTabId });
        if (tabIds.length > 1) {
          await chrome.tabs.move(tabIds.slice(1), { windowId: newWindow.id, index: -1 });
        }
      } catch (err) {
        console.error("Error moving group tabs to separate window:", err);
      }
      loadAndCountTabs();
    }
  }

  // Helper for Chrome tab group colors
  function getChromeGroupColor(hex) {
    const hexLower = (hex || "").toLowerCase();
    if (hexLower.includes("blue") || hexLower === "#3b82f6") return "blue";
    if (hexLower.includes("red") || hexLower === "#ef4444") return "red";
    if (hexLower.includes("yellow") || hexLower === "#f59e0b") return "yellow";
    if (hexLower.includes("green") || hexLower === "#10b981") return "green";
    if (hexLower.includes("pink") || hexLower === "#ec4899") return "pink";
    if (hexLower.includes("purple") || hexLower === "#8b5cf6") return "purple";
    if (hexLower.includes("cyan") || hexLower === "#06b6d4") return "cyan";
    return "grey";
  }

  // Merge Tabs action
  mergeWindowsBtn.addEventListener("click", async () => {
    const allWindows = await chrome.windows.getAll({ populate: true });
    const currentWindow = await chrome.windows.getCurrent();
    const tabIdsToMove = [];

    allWindows.forEach(win => {
      if (win.id === currentWindow.id) return;
      win.tabs.forEach(tab => {
        tabIdsToMove.push(tab.id);
      });
    });

    if (tabIdsToMove.length > 0) {
      await chrome.tabs.move(tabIdsToMove, { windowId: currentWindow.id, index: -1 });
      loadAndCountTabs();
    }
  });

  // Close All action
  closeAllTabsBtn.addEventListener("click", async () => {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    await chrome.tabs.create({ url: "chrome://newtab" });
    const ids = tabs.map(t => t.id);
    await chrome.tabs.remove(ids);
    loadAndCountTabs();
  });

  // Storage helpers
  function getStorageData(key, defaultValue) {
    return new Promise((resolve) => {
      chrome.storage.sync.get({ [key]: defaultValue }, (result) => {
        resolve(result[key]);
      });
    });
  }

  function setStorageData(key, value) {
    return new Promise((resolve) => {
      chrome.storage.sync.set({ [key]: value }, () => {
        resolve();
      });
    });
  }

  loadAndCountTabs();
});
