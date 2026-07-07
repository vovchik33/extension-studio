/**
 * Tabs Flow Pro - Options Screen
 */

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("group-form");
  const formHeading = document.getElementById("form-heading");
  const saveBtn = document.getElementById("save-btn");
  const cancelBtn = document.getElementById("cancel-btn");
  const groupsList = document.getElementById("groups-list");
  const tagsFilterBar = document.getElementById("options-tags-filter-bar");

  // Form Inputs
  const editIdInput = document.getElementById("edit-id");
  const nameInput = document.getElementById("group-name");
  const nameWarning = document.getElementById("group-name-warning");
  const domainsInput = document.getElementById("group-domains");
  const tagsInput = document.getElementById("group-tags");
  const colorInput = document.getElementById("group-color");
  const activeInput = document.getElementById("group-active");

  function checkNameDuplicate() {
    const name = nameInput.value.trim();
    const editId = editIdInput.value;
    if (!name) {
      if (nameWarning) nameWarning.style.display = "none";
      nameInput.style.borderColor = "";
      return;
    }
    const exists = domainGroups.some(g => g.name.trim().toLowerCase() === name.toLowerCase() && g.id !== editId);
    if (exists) {
      if (nameWarning) nameWarning.style.display = "inline";
      nameInput.style.borderColor = "#f59e0b";
    } else {
      if (nameWarning) nameWarning.style.display = "none";
      nameInput.style.borderColor = "";
    }
  }

  if (nameInput) {
    nameInput.addEventListener("input", checkNameDuplicate);
  }

  // Sync / General Inputs
  const backupBtn = document.getElementById("backup-btn");
  const restoreBtn = document.getElementById("restore-btn");
  const syncStatus = document.getElementById("sync-status");
  const autoGroupCheck = document.getElementById("auto-group-enable");
  const tagMatchCheck = document.getElementById("tag-match-enable");

  let domainGroups = [];
  let selectedTags = ["All"];

  // Load existing data
  async function loadSettings() {
    domainGroups = await getStorageData("domainGroups", []);
    const autoGroup = await getStorageData("autoGroupEnabled", false);
    const tagMatch = await getStorageData("tagMatchEnabled", true);

    autoGroupCheck.checked = autoGroup;
    tagMatchCheck.checked = tagMatch;

    // Extract unique tags
    const tagsSet = new Set();
    domainGroups.forEach(group => {
      if (group.tags && Array.isArray(group.tags)) {
        group.tags.forEach(t => {
          if (t && t.trim()) tagsSet.add(t.trim());
        });
      }
    });
    const allUniqueTags = ["All", ...Array.from(tagsSet).sort()];
    renderTagsBar(allUniqueTags);

    renderGroups();
    syncEditFormIfOpen();
  }

  function syncEditFormIfOpen() {
    const editId = editIdInput?.value;
    if (!editId) return;

    const group = domainGroups.find((g) => g.id === editId);
    if (!group) return;

    domainsInput.value = group.domains.join(", ");
    tagsInput.value = group.tags ? group.tags.join(", ") : "";
  }

  // Render horizontal tags bar
  function renderTagsBar(tags) {
    if (!tagsFilterBar) return;
    tagsFilterBar.innerHTML = "";
    tags.forEach(tag => {
      const isSelected = selectedTags.includes(tag);
      const btn = document.createElement("button");
      btn.className = "tag-btn" + (isSelected ? " active" : "");
      btn.textContent = tag === "All" ? "#All" : "#" + tag;
      btn.type = "button";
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
        // Re-extract and render tag bar
        const tSet = new Set();
        domainGroups.forEach(group => {
          if (group.tags && Array.isArray(group.tags)) {
            group.tags.forEach(t => {
              if (t && t.trim()) tSet.add(t.trim());
            });
          }
        });
        renderTagsBar(["All", ...Array.from(tSet).sort()]);
        renderGroups();
      });
      tagsFilterBar.appendChild(btn);
    });
  }

  // Render groups
  function renderGroups() {
    groupsList.innerHTML = "";
    if (domainGroups.length === 0) {
      groupsList.innerHTML = '<div style="color: #64748b; font-size: 13px; text-align: center; padding: 24px;">No groups configured. Add one above!</div>';
      return;
    }

    let filteredGroups = domainGroups;
    if (!selectedTags.includes("All")) {
      filteredGroups = domainGroups.filter(g => 
        g.tags && g.tags.some(t => selectedTags.includes(t))
      );
    }

    if (filteredGroups.length === 0) {
      groupsList.innerHTML = '<div style="color: #64748b; font-size: 13px; text-align: center; padding: 24px;">No groups match the selected tag filters.</div>';
      return;
    }

    filteredGroups.forEach(group => {
      const row = document.createElement("div");
      row.className = "group-row" + (group.active ? "" : " inactive");
      
      const badgeColor = group.color || "#4f46e5";
      const tagsList = group.tags || [];

      row.innerHTML = `
        <div class="group-header">
          <div class="group-title-area">
            <input type="checkbox" class="toggle-group-active-check" data-id="${group.id}" ${group.active ? 'checked' : ''} style="width: 15px; height: 15px; cursor: pointer; margin: 0;">
            <span class="badge" style="background-color: ${badgeColor}"></span>
            <span class="group-title">${group.name}</span>
          </div>
          <div class="group-row-actions">
            <button class="btn btn-secondary edit-group-btn" data-id="${group.id}" style="padding: 4px 8px; font-size: 11px;">Edit</button>
            <button class="btn btn-danger delete-group-btn" data-id="${group.id}" style="padding: 4px 8px; font-size: 11px;">Delete</button>
          </div>
        </div>
        <div class="group-desc">
          <strong>Domains:</strong> ${group.domains.join(", ")}
        </div>
        <div class="tag-container">
          ${tagsList.map(t => `<span class="tag">#${t}</span>`).join("")}
        </div>
      `;

      // Event Listeners for actions
      row.querySelector(".edit-group-btn").addEventListener("click", () => editGroup(group));
      row.querySelector(".delete-group-btn").addEventListener("click", () => deleteGroup(group.id));
      row.querySelector(".toggle-group-active-check").addEventListener("change", async (e) => {
        const checked = e.target.checked;
        domainGroups = domainGroups.map(g => {
          if (g.id === group.id) {
            return { ...g, active: checked };
          }
          return g;
        });
        await setStorageData("domainGroups", domainGroups);
        loadSettings();
      });

      groupsList.appendChild(row);
    });
  }

  // Add/Edit Form submit
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = nameInput.value.trim();
    const editId = editIdInput.value;

    const exists = domainGroups.some(g => g.name.trim().toLowerCase() === name.toLowerCase() && g.id !== editId);
    if (exists) {
      alert("A tab group with this name already exists. Please choose a unique name.");
      return;
    }

    const domains = domainsInput.value.split(",").map(d => d.trim()).filter(Boolean);
    const tags = tagsInput.value.split(",").map(t => t.trim()).filter(Boolean);
    const color = colorInput.value;
    const active = activeInput.checked;

    if (editId) {
      // Edit mode
      domainGroups = domainGroups.map(g => {
        if (g.id === editId) {
          return { ...g, name, domains, tags, color, active };
        }
        return g;
      });
    } else {
      // Create mode
      const newGroup = {
        id: "group-" + Date.now(),
        name,
        domains,
        tags,
        color,
        active
      };
      domainGroups.push(newGroup);
    }

    await setStorageData("domainGroups", domainGroups);
    resetForm();
    loadSettings();
  });

  function editGroup(group) {
    formHeading.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #4f46e5;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      Edit Group: ${group.name}
    `;
    editIdInput.value = group.id;
    nameInput.value = group.name;
    domainsInput.value = group.domains.join(", ");
    tagsInput.value = group.tags ? group.tags.join(", ") : "";
    colorInput.value = group.color || "#4f46e5";
    activeInput.checked = group.active;

    saveBtn.textContent = "Update Group";
    cancelBtn.style.display = "inline-block";
    checkNameDuplicate();
  }



  cancelBtn.addEventListener("click", () => {
    resetForm();
  });

  function resetForm() {
    formHeading.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #4f46e5;"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
      Create Domains Group
    `;
    editIdInput.value = "";
    form.reset();
    saveBtn.textContent = "Add Group";
    cancelBtn.style.display = "none";
    checkNameDuplicate();
  }

  async function deleteGroup(id) {
    if (confirm("Are you sure you want to delete this group?")) {
      domainGroups = domainGroups.filter(g => g.id !== id);
      await setStorageData("domainGroups", domainGroups);
      loadSettings();
    }
  }

  // Toggle Auto-Group Enabling
  autoGroupCheck.addEventListener("change", async () => {
    await setStorageData("autoGroupEnabled", autoGroupCheck.checked);
  });

  // Toggle tag matching in tab title and hostname
  tagMatchCheck.addEventListener("change", async () => {
    await setStorageData("tagMatchEnabled", tagMatchCheck.checked);
  });

  // Local backup action
  backupBtn.addEventListener("click", () => {
    syncStatus.textContent = "Generating backup JSON file...";
    try {
      const jsonString = JSON.stringify({ domainGroups }, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const dateStr = new Date().toISOString().split("T")[0];
      link.download = "tab_groups_" + dateStr + ".json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      syncStatus.textContent = "Status: Backup file tab_groups_" + dateStr + ".json downloaded.";
    } catch (err) {
      console.error(err);
      syncStatus.textContent = "Status: Failed to generate backup file.";
    }
  });

  // Local restore action
  restoreBtn.addEventListener("click", () => {
    syncStatus.textContent = "Awaiting backup file selection...";
    try {
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = ".json";
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) {
          syncStatus.textContent = "Status: Restore cancelled.";
          return;
        }
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const data = JSON.parse(event.target.result);
            if (data && Array.isArray(data.domainGroups)) {
              domainGroups = data.domainGroups;
              await setStorageData("domainGroups", domainGroups);
              syncStatus.textContent = "Status: Restored successfully! Loaded " + data.domainGroups.length + " groups.";
              renderGroups();
            } else if (Array.isArray(data)) {
              domainGroups = data;
              await setStorageData("domainGroups", domainGroups);
              syncStatus.textContent = "Status: Restored successfully! Loaded " + data.length + " groups.";
              renderGroups();
            } else {
              syncStatus.textContent = "Status: Restore failed. Invalid JSON structure.";
              alert("Invalid file format. Ensure it contains a valid tab groups list.");
            }
          } catch (error) {
            syncStatus.textContent = "Status: Restore failed. Invalid JSON.";
            alert("Failed to parse JSON file.");
          }
        };
        reader.onerror = () => {
          syncStatus.textContent = "Status: Error reading file.";
        };
        reader.readAsText(file);
      });
      fileInput.click();
    } catch (err) {
      console.error(err);
      syncStatus.textContent = "Status: Restore failed.";
    }
  });

  // Chrome Storage Helper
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

  loadSettings();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync" || !changes.domainGroups) return;
    loadSettings();
  });
});
