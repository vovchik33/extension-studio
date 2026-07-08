import { type FormEvent, useCallback, useEffect, useState } from "react";
import { TagFilterBar, toggleSelectedTag } from "../components/TagFilterBar";
import { ToggleCard } from "../components/ToggleCard";
import { useStorageSync } from "../hooks/useStorageSync";
import type { DomainGroup, GroupFormState } from "../types";
import { cn } from "../utils/cn";
import {
  applyGroupFormChanges,
  getEditableGroupFields,
  getOptionsVisibleGroups,
  getVisibleGroupFields,
} from "../utils/defaultGroupsPolicy";
import { collectUniqueTags } from "../utils/specialGroups";
import { getFilterTags, isAllTagsSelected, normalizeTags, tagInList } from "../utils/tags";
import { getStorageData, setStorageData } from "../utils/storage";
import styles from "./Options.module.scss";

const EMPTY_FORM: GroupFormState = {
  editId: "",
  name: "",
  domains: "",
  tags: "",
  color: "#4f46e5",
  active: true,
};

function createEmptyForm(): GroupFormState {
  return { ...EMPTY_FORM };
}

function parseGroupFormFields(form: GroupFormState) {
  return {
    name: form.name.trim(),
    domains: form.domains
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean),
    tags: normalizeTags(
      form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    ),
    color: form.color,
    active: form.active,
  };
}

export function Options() {
  const [domainGroups, setDomainGroups] = useState<DomainGroup[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>(["all"]);
  const [form, setForm] = useState<GroupFormState>(EMPTY_FORM);
  const [autoGroupEnabled, setAutoGroupEnabled] = useState(false);
  const [tagMatchEnabled, setTagMatchEnabled] = useState(true);
  const [defaultGroupsEnabled, setDefaultGroupsEnabled] = useState(true);
  const [syncStatus, setSyncStatus] = useState("Status: Ready for backup / restore.");

  const loadSettings = useCallback(async () => {
    const [groups, autoGroup, tagMatch, defaultGroups] = await Promise.all([
      getStorageData<DomainGroup[]>("domainGroups", []),
      getStorageData("autoGroupEnabled", false),
      getStorageData("tagMatchEnabled", true),
      getStorageData("defaultGroupsEnabled", true),
    ]);

    setDomainGroups(groups);
    setAutoGroupEnabled(autoGroup);
    setTagMatchEnabled(tagMatch);
    setDefaultGroupsEnabled(defaultGroups);
  }, []);

  const persistEditingGroup = useCallback(async (draft: GroupFormState) => {
    if (!draft.editId || !draft.name.trim()) return;

    const groups = await getStorageData<DomainGroup[]>("domainGroups", []);
    const hasDuplicate = groups.some(
      (g) =>
        g.name.trim().toLowerCase() === draft.name.trim().toLowerCase() && g.id !== draft.editId
    );
    if (hasDuplicate) return;

    const fields = parseGroupFormFields(draft);
    const defaultGroups = await getStorageData("defaultGroupsEnabled", true);
    const nextGroups = groups.map((g) =>
      g.id === draft.editId ? applyGroupFormChanges(g, fields, defaultGroups) : g
    );
    await setStorageData("domainGroups", nextGroups);
    setDomainGroups(nextGroups);
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useStorageSync(["domainGroups", "defaultGroupsEnabled"], loadSettings);

  const optionsGroups = getOptionsVisibleGroups(domainGroups, defaultGroupsEnabled);
  const activeGroups = optionsGroups.filter((group) => group.active);
  const allTags = collectUniqueTags(
    activeGroups.map((group) => ({
      ...group,
      tags: getVisibleGroupFields(group, defaultGroupsEnabled).tags,
    }))
  );
  const nameDuplicate =
    form.name.trim() !== "" &&
    domainGroups.some(
      (g) =>
        g.name.trim().toLowerCase() === form.name.trim().toLowerCase() && g.id !== form.editId
    );

  useEffect(() => {
    if (!form.editId || !form.name.trim() || nameDuplicate) return;

    const timeoutId = window.setTimeout(() => {
      void persistEditingGroup(form);
    }, 400);

    return () => window.clearTimeout(timeoutId);
  }, [form, nameDuplicate, persistEditingGroup]);

  const filteredGroups = isAllTagsSelected(selectedTags)
    ? optionsGroups
    : optionsGroups.filter((group) => {
        const { tags } = getVisibleGroupFields(group, defaultGroupsEnabled);
        const filterTags = getFilterTags(selectedTags);
        return tags.some((tag) => tagInList(tag, filterTags));
      });

  const handleTagToggle = (tag: string) => {
    setSelectedTags((prev) => toggleSelectedTag(prev, tag));
  };

  const resetForm = () => {
    setForm(createEmptyForm());
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (nameDuplicate) {
      alert("A tab group with this name already exists. Please choose a unique name.");
      return;
    }

    const fields = parseGroupFormFields(form);
    let nextGroups: DomainGroup[];

    if (form.editId) {
      nextGroups = domainGroups.map((g) =>
        g.id === form.editId ? applyGroupFormChanges(g, fields, defaultGroupsEnabled) : g
      );
    } else {
      nextGroups = [
        ...domainGroups,
        {
          id: `group-${Date.now()}`,
          ...fields,
          tags: normalizeTags(fields.tags),
        },
      ];
    }

    await setStorageData("domainGroups", nextGroups);
    setDomainGroups(nextGroups);
    resetForm();
  };

  const editGroup = (group: DomainGroup) => {
    const storedGroup = domainGroups.find((g) => g.id === group.id) ?? group;
    const { domains, tags } = getEditableGroupFields(storedGroup, defaultGroupsEnabled);

    setForm({
      editId: storedGroup.id,
      name: storedGroup.name,
      domains: domains.join(", "),
      tags: tags.join(", "),
      color: storedGroup.color || "#4f46e5",
      active: storedGroup.active,
    });
  };

  const deleteGroup = async (id: string) => {
    if (!confirm("Are you sure you want to delete this group?")) return;
    const nextGroups = domainGroups.filter((g) => g.id !== id);
    await setStorageData("domainGroups", nextGroups);
    if (form.editId === id) resetForm();
    await loadSettings();
  };

  const toggleGroupActive = async (id: string, active: boolean) => {
    const nextGroups = domainGroups.map((g) => (g.id === id ? { ...g, active } : g));
    await setStorageData("domainGroups", nextGroups);
    await loadSettings();
  };

  const backupGroups = () => {
    setSyncStatus("Generating backup JSON file...");
    try {
      const jsonString = JSON.stringify({ domainGroups }, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const dateStr = new Date().toISOString().split("T")[0];
      link.href = url;
      link.download = `tab_groups_${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setSyncStatus(`Status: Backup file tab_groups_${dateStr}.json downloaded.`);
    } catch (err) {
      console.error(err);
      setSyncStatus("Status: Failed to generate backup file.");
    }
  };

  const restoreGroups = () => {
    setSyncStatus("Awaiting backup file selection...");
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json";
    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (!file) {
        setSyncStatus("Status: Restore cancelled.");
        return;
      }

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const data = JSON.parse(String(event.target?.result));
          let restored: DomainGroup[] | null = null;

          if (data && Array.isArray(data.domainGroups)) {
            restored = data.domainGroups;
          } else if (Array.isArray(data)) {
            restored = data;
          }

          if (!restored) {
            setSyncStatus("Status: Restore failed. Invalid JSON structure.");
            alert("Invalid file format. Ensure it contains a valid tab groups list.");
            return;
          }

          await setStorageData("domainGroups", restored);
          setSyncStatus(`Status: Restored successfully! Loaded ${restored.length} groups.`);
          await loadSettings();
        } catch {
          setSyncStatus("Status: Restore failed. Invalid JSON.");
          alert("Failed to parse JSON file.");
        }
      };
      reader.onerror = () => setSyncStatus("Status: Error reading file.");
      reader.readAsText(file);
    });
    fileInput.click();
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.headerSection}>
        <div className={styles.headerIcon}>
          <GridIcon />
        </div>
        <div>
          <h1>Tabs Combiner Pro Settings</h1>
          <div className={styles.headerDesc}>
            Configure matching domains and tags. Tags classify tabs by URL or page title. Changes
            apply in real-time!
          </div>
        </div>
      </div>

      <div className={styles.grid}>
        <div>
          <div className={styles.card}>
            <div className={styles.cardTitle}>
              <DollarIcon />
              {form.editId ? `Edit Group: ${form.name}` : "Create Domains Group"}
            </div>
            <form key={form.editId || "new-group"} onSubmit={(e) => void handleSubmit(e)}>
              <div className={styles.formGroup}>
                <div className={styles.labelRow}>
                  <label htmlFor="group-name" className={cn(styles.label, styles.labelInline)}>
                    Group Name
                  </label>
                  {nameDuplicate && <span className={styles.nameWarning}>⚠️ Name already exists</span>}
                </div>
                <input
                  id="group-name"
                  type="text"
                  className={cn(styles.textInput, nameDuplicate && styles.textInputWarning)}
                  placeholder="e.g. Work Projects"
                  required
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="group-domains" className={styles.label}>
                  Domains (comma-separated)
                </label>
                <textarea
                  id="group-domains"
                  className={styles.textarea}
                  placeholder="e.g. github.com, jira.com, confluence.com"
                  value={form.domains}
                  onChange={(e) => setForm((prev) => ({ ...prev, domains: e.target.value }))}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="group-tags" className={styles.label}>
                  Tags (comma-separated — matches domains and page titles)
                </label>
                <input
                  id="group-tags"
                  type="text"
                  className={styles.textInput}
                  placeholder="e.g. Work, github, design"
                  value={form.tags}
                  onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
                />
              </div>

              <div className={styles.formFooter}>
                <div>
                  <label htmlFor="group-color" className={styles.label}>
                    Group Color
                  </label>
                  <input
                    id="group-color"
                    type="color"
                    className={styles.colorInput}
                    value={form.color}
                    onChange={(e) => setForm((prev) => ({ ...prev, color: e.target.value }))}
                  />
                </div>
                <div className={styles.checkboxGroup}>
                  <input
                    id="group-active"
                    type="checkbox"
                    className={styles.checkbox}
                    checked={form.active}
                    onChange={(e) => setForm((prev) => ({ ...prev, active: e.target.checked }))}
                  />
                  <label htmlFor="group-active" className={cn(styles.label, styles.checkboxLabel)}>
                    Active Rule
                  </label>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="submit" className={cn(styles.btn, styles.btnFlex)}>
                  {form.editId ? "Update Group" : "Add Group"}
                </button>
                {form.editId && (
                  <button type="button" className={styles.btnSecondary} onClick={resetForm}>
                    <CloseIcon />
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitle}>
              <DownloadIcon />
              Local File Backup & Restore
            </div>
            <p className={styles.backupDesc}>
              Export your configured domain groups as a JSON file, or restore your configuration by
              selecting a previously saved JSON file.
            </p>
            <div className={styles.backupActions}>
              <button type="button" className={cn(styles.btnSuccess, styles.btnFlex, styles.btnCompact)} onClick={backupGroups}>
                Save Backup File
              </button>
              <button type="button" className={cn(styles.btnDark, styles.btnFlex, styles.btnCompact)} onClick={restoreGroups}>
                Restore from File
              </button>
            </div>
            <div className={styles.syncStatus}>{syncStatus}</div>
          </div>
        </div>

        <div>
          <div className={styles.card}>
            <div className={styles.cardTitle}>
              <ListIcon />
              Configured Domain Groups
            </div>
            <TagFilterBar tags={allTags} selectedTags={selectedTags} onToggle={handleTagToggle} variant="options" />
            <div className={styles.groupsList}>
              {domainGroups.length === 0 ? (
                <div className={styles.emptyMessage}>No groups configured. Add one above!</div>
              ) : optionsGroups.length === 0 ? (
                <div className={styles.emptyMessage}>
                  No custom groups yet. Turn on Use Default Groups to see presets, or add a new group above.
                </div>
              ) : filteredGroups.length === 0 ? (
                <div className={styles.emptyMessage}>No groups match the selected tag filters.</div>
              ) : (
                filteredGroups.map((group) => {
                  const { domains, tags } = getVisibleGroupFields(group, defaultGroupsEnabled);
                  return (
                  <div key={group.id} className={cn(styles.groupRow, !group.active && styles.inactive)}>
                    <div className={styles.groupHeader}>
                      <div className={styles.groupTitleArea}>
                        <input
                          type="checkbox"
                          className={styles.groupCheckbox}
                          checked={group.active}
                          onChange={(e) => void toggleGroupActive(group.id, e.target.checked)}
                        />
                        <span className={styles.badge} style={{ backgroundColor: group.color || "#4f46e5" }} />
                        <span className={styles.groupTitle}>{group.name}</span>
                      </div>
                      <div className={styles.groupRowActions}>
                        <button type="button" className={cn(styles.btnSecondary, styles.btnSmall)} onClick={() => editGroup(group)}>
                          Edit
                        </button>
                        <button type="button" className={cn(styles.btnDanger, styles.btnSmall)} onClick={() => void deleteGroup(group.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                    <div className={styles.groupDesc}>
                      <strong>Domains:</strong>{" "}
                      {domains.length > 0 ? domains.join(", ") : "—"}
                    </div>
                    <div className={styles.tagContainer}>
                      {tags.length > 0 ? (
                        tags.map((t) => (
                          <span key={t} className={styles.tag}>
                            #{t}
                          </span>
                        ))
                      ) : (
                        <span className={styles.tagMuted}>No custom tags</span>
                      )}
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>

          <ToggleCard
            title="Use Default Groups"
            description="When enabled, all preset groups and their built-in domains and tags are shown and used. When disabled, unchanged preset groups are hidden and only your custom domains and tags apply."
            checked={defaultGroupsEnabled}
            onChange={(checked) =>
              void setStorageData("defaultGroupsEnabled", checked).then(loadSettings)
            }
          />

          <ToggleCard
            title="Auto-Group Newly Opened Tabs"
            description="When enabled, the browser organizes your new tabs in real-time as they complete loading."
            checked={autoGroupEnabled}
            onChange={(checked) => void setStorageData("autoGroupEnabled", checked).then(loadSettings)}
          />

          <ToggleCard
            title="Match Tabs by Tags"
            description="When enabled, tags are also matched against the tab title and hostname. When disabled, only domain rules are used."
            checked={tagMatchEnabled}
            onChange={(checked) => void setStorageData("tagMatchEnabled", checked).then(loadSettings)}
          />

          <div className={styles.card}>
            <div className={styles.cardTitle}>
              <KeyboardIcon />
              Keyboard Shortcuts
            </div>
            <ul className={styles.shortcutList}>
              <li>
                <kbd>Ctrl+Shift+G</kbd> (Mac: <kbd>⌘+Shift+G</kbd>)<br />
                <span className={styles.shortcutHint}>Quickly group all opened tabs in the current window.</span>
              </li>
              <li style={{ marginTop: 12 }}>
                <kbd>Ctrl+Shift+Y</kbd> (Mac: <kbd>⌘+Shift+Y</kbd>)<br />
                <span className={styles.shortcutHint}>Instantly sync settings and groups to the cloud.</span>
              </li>
            </ul>
            <p className={styles.shortcutFooter}>
              To customize these shortcuts, go to:<br />
              <strong className={styles.shortcutFooterStrong}>chrome://extensions/shortcuts</strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GridIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="3" y1="15" x2="21" y2="15" />
    </svg>
  );
}

function DollarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.iconIndigo}>
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.iconGreen}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.iconIndigo}>
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.iconMuted}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M18 12h.01M10 12h8" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
