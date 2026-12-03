import {themes as availableThemes, languageOptions as availableLanguages} from "../config";
import { ThemeSelect, LanguageSelect, RelatedProjects } from "@extensions/ui";
import { type UiPreferences } from "../config";
import { useUi } from "../hooks/useUi";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { TagFilterBar, toggleSelectedTag } from "../components/TagFilterBar";
import { ToggleCard } from "../components/ToggleCard";
import { useStorageSync } from "../hooks/useStorageSync";
import type { DomainGroup, FavoriteTab, GroupFormState } from "../types";
import { cn } from "../utils/cn";
import {
  applyGroupFormChanges,
  cloneDefaultGroups,
  exportGroupsForBackup,
  getEditableGroupFields,
  getOptionsVisibleGroups,
  getVisibleGroupFields,
} from "../utils/defaultGroupsPolicy";
import { collectUniqueTags } from "../utils/specialGroups";
import { getFilterTags, isAllTagsSelected, normalizeTags, parseCommaSeparatedTags, formatCommaSeparatedTags, toggleTagInList, tagInList } from "../utils/tags";
import { getFavoriteTabs, getStorageData, setFavoriteTabs, setStorageData } from "../utils/storage";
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
    tags: parseCommaSeparatedTags(form.tags),
    color: form.color,
    active: form.active,
  };
}

export function Options() {
  const { t, preferences, savePreferences, ready, preferenceError } = useUi("options");
  const [domainGroups, setDomainGroups] = useState<DomainGroup[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>(["all"]);
  const [form, setForm] = useState<GroupFormState>(EMPTY_FORM);
  const [defaultGroupsEnabled, setDefaultGroupsEnabled] = useState(true);
  const [syncNotice, setSyncNotice] = useState<{key: string; values?: Record<string, string | number>}>({key: "Status: Ready for backup / restore."});
  const syncStatus = t(syncNotice.key, syncNotice.values);
  const setSyncStatus = (key: string, values?: Record<string, string | number>) => setSyncNotice({key, values});
  const [includeFavoritesInBackup, setIncludeFavoritesInBackup] = useState(false);

  const loadSettings = useCallback(async () => {
    const [groups, defaultGroups] = await Promise.all([
      getStorageData<DomainGroup[]>("domainGroups", []),
      getStorageData("defaultGroupsEnabled", true),
    ]);

    setDomainGroups(groups);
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
  const formTagOptions = allTags.filter((tag) => tag !== "all");
  const formSelectedTags = parseCommaSeparatedTags(form.tags);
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

  const allFilteredGroupsActive =
    filteredGroups.length > 0 && filteredGroups.every((group) => group.active);
  const someFilteredGroupsActive = filteredGroups.some((group) => group.active);
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate =
        someFilteredGroupsActive && !allFilteredGroupsActive;
    }
  }, [someFilteredGroupsActive, allFilteredGroupsActive, filteredGroups]);

  const handleTagToggle = (tag: string) => {
    setSelectedTags((prev) => toggleSelectedTag(prev, tag));
  };

  const handleFormTagToggle = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      tags: formatCommaSeparatedTags(toggleTagInList(parseCommaSeparatedTags(prev.tags), tag)),
    }));
  };

  const resetForm = () => {
    setForm(createEmptyForm());
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (nameDuplicate) {
      alert(t("A tab group with this name already exists. Please choose a unique name."));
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
    if (!confirm(t("Are you sure you want to delete this group?"))) return;
    const nextGroups = domainGroups.filter((g) => g.id !== id);
    await setStorageData("domainGroups", nextGroups);
    if (form.editId === id) resetForm();
    await loadSettings();
  };

  const resetGroupsToDefaults = async () => {
    if (
      !confirm(
        t("Reset all domain groups to defaults? This removes custom groups, custom domains/tags, and turns on Use Default Groups.")
      )
    ) {
      return;
    }

    await Promise.all([
      setStorageData("domainGroups", cloneDefaultGroups()),
      setStorageData("defaultGroupsEnabled", true),
    ]);

    resetForm();
    setSelectedTags(["all"]);
    await loadSettings();
  };

  const toggleGroupActive = async (id: string, active: boolean) => {
    const nextGroups = domainGroups.map((g) => (g.id === id ? { ...g, active } : g));
    await setStorageData("domainGroups", nextGroups);
    await loadSettings();
  };

  const toggleAllFilteredGroupsActive = async (active: boolean) => {
    const filteredIds = new Set(filteredGroups.map((group) => group.id));
    const nextGroups = domainGroups.map((group) =>
      filteredIds.has(group.id) ? { ...group, active } : group
    );
    await setStorageData("domainGroups", nextGroups);
    await loadSettings();
  };

  const removeAllGroups = async () => {
    if (
      !confirm(
        t("Delete all domain groups? This deletes every group and cannot be undone.")
      )
    ) {
      return;
    }

    await setStorageData("domainGroups", []);
    resetForm();
    setSelectedTags(["all"]);
    await loadSettings();
  };

  const backupGroups = async () => {
    setSyncStatus("Generating backup JSON file...");
    try {
      const payload: { domainGroups: DomainGroup[]; favoriteTabs?: FavoriteTab[] } = {
        domainGroups: exportGroupsForBackup(domainGroups),
      };

      if (includeFavoritesInBackup) {
        payload.favoriteTabs = await getFavoriteTabs();
      }

      const jsonString = JSON.stringify(payload, null, 2);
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

      const favoriteCount = payload.favoriteTabs?.length ?? 0;
      setSyncStatus("Backup downloaded: {file}. Favorites: {count}.", {file: `tab_groups_${dateStr}.json`, count: favoriteCount});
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
            alert(t("Invalid file format. Ensure it contains a valid tab groups list."));
            return;
          }

          await setStorageData("domainGroups", restored.map((group) => ({
            id: group.id,
            name: group.name,
            domains: [...group.domains],
            tags: [...(group.tags ?? [])],
            active: group.active,
            color: group.color,
          })));

          let restoredFavorites = 0;
          if (Array.isArray(data.favoriteTabs)) {
            await setFavoriteTabs(data.favoriteTabs);
            restoredFavorites = data.favoriteTabs.length;
          }

          setSyncStatus("Restored {count} groups and {favorites} favorite links.", {count: restored.length, favorites: restoredFavorites});
          await loadSettings();
        } catch {
          setSyncStatus("Status: Restore failed. Invalid JSON.");
          alert(t("Failed to parse JSON file."));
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
        <h1>{t("Settings")}</h1>
        <div className={styles.headerDesc}>{t("Define domain groups with matching domains and tags.")}</div>
      </div>

      <section className={styles.preferences} aria-label={t("Appearance & language")}>
        <h2>{t("Appearance & language")}</h2>
        <div className={styles.preferenceFields}>
          <label>{t("Theme")}<ThemeSelect availableThemes={availableThemes} disabled={!ready} value={preferences.theme} onValueChange={theme=>savePreferences({theme})} labelForTheme={theme=>t(`theme.${theme}`)} /></label>
          <label>{t("Interface language")}<LanguageSelect availableLanguages={availableLanguages} disabled={!ready} value={preferences.language} onValueChange={language=>savePreferences({language})} /></label>
        </div>
        <p>{t("Preferences save automatically and update all open extension pages.")}</p>
        {preferenceError && <p role="alert">{t("Unable to save preferences. Please try again.")}</p>}
      </section>
      <div className={styles.grid}>
        <div>
          <div className={styles.card}>
            <div className={styles.cardTitle}>
              {form.editId ? t("Edit Group: {name}", { name: form.name }) : t("Create Domains Group")}
            </div>
            <form key={form.editId || "new-group"} onSubmit={(e) => void handleSubmit(e)}>
              <div className={styles.formGroup}>
                <div className={styles.labelRow}>
                  <label htmlFor="group-name" className={cn(styles.label, styles.labelInline)}>{t("Group Name")}</label>
                  {nameDuplicate && <span className={styles.nameWarning}>{t("\u26a0\ufe0f Name already exists")}</span>}
                </div>
                <input
                  id="group-name"
                  type="text"
                  className={cn(styles.textInput, nameDuplicate && styles.textInputWarning)}
                  placeholder={t("e.g. Work Projects")}
                  required
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="group-domains" className={styles.label}>{t("Domains (comma-separated)")}</label>
                <textarea
                  id="group-domains"
                  className={styles.textarea}
                  placeholder={t("e.g. github.com, jira.com, confluence.com")}
                  value={form.domains}
                  onChange={(e) => setForm((prev) => ({ ...prev, domains: e.target.value }))}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="group-tags" className={styles.label}>{t("Tags (comma-separated — filter groups)")}</label>
                {formTagOptions.length > 0 && (
                  <TagFilterBar
                    tags={formTagOptions}
                    selectedTags={formSelectedTags}
                    onToggle={handleFormTagToggle}
                    variant="form"
                  />
                )}
                <input
                  id="group-tags"
                  type="text"
                  className={styles.textInput}
                  placeholder={t("e.g. Work, github, design")}
                  value={form.tags}
                  onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
                />
              </div>

              <div className={styles.formFooter}>
                <div>
                  <label htmlFor="group-color" className={styles.label}>{t("Group Color")}</label>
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
                  <label htmlFor="group-active" className={cn(styles.label, styles.checkboxLabel)}>{t("Active Rule")}</label>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="submit" className={cn(styles.btn, styles.btnFlex)}>
                  {form.editId ? t("Update Group") : t("Add Group")}
                </button>
                {form.editId && (
                  <button type="button" className={styles.btnSecondary} aria-label={t("Cancel editing")} onClick={resetForm}>
                    <CloseIcon />
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitle}>{t("Local File Backup & Restore")}</div>
            <p className={styles.backupDesc}>{t("Export your configured domain groups as a JSON file, or restore your configuration by selecting a previously saved JSON file.")}</p>
            <div className={styles.backupOption}>
              <input
                id="backup-favorites"
                type="checkbox"
                className={styles.checkbox}
                checked={includeFavoritesInBackup}
                onChange={(e) => setIncludeFavoritesInBackup(e.target.checked)}
              />
              <label htmlFor="backup-favorites" className={cn(styles.label, styles.checkboxLabel)}>{t("Save favorite links")}</label>
            </div>
            <div className={styles.backupActions}>
              <button type="button" className={cn(styles.btnSuccess, styles.btnFlex, styles.btnCompact)} onClick={() => void backupGroups()}>{t("Save Backup File")}</button>
              <button type="button" className={cn(styles.btnDark, styles.btnFlex, styles.btnCompact)} onClick={restoreGroups}>{t("Restore from File")}</button>
            </div>
            <div className={styles.syncStatus}>{t(syncStatus)}</div>
          </div>
        </div>

        <div>
          <div className={styles.card}>
            <div className={styles.cardTitleRow}>
              <div className={styles.cardTitle}>{t("Configured Domain Groups")}</div>
              <button
                type="button"
                className={cn(styles.btnGrey, styles.btnSmall)}
                onClick={() => void resetGroupsToDefaults()}
              >{t("Reset to Defaults")}</button>
            </div>
            <TagFilterBar tags={allTags} selectedTags={selectedTags} onToggle={handleTagToggle} variant="options" />
            {filteredGroups.length > 0 && (
              <div className={styles.groupsToolbar}>
                <label className={styles.groupsToolbarSelect}>
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    className={styles.groupCheckbox}
                    checked={allFilteredGroupsActive}
                    onChange={(e) => void toggleAllFilteredGroupsActive(e.target.checked)}
                  />{t("Active All")}</label>
                <button
                  type="button"
                  className={cn(styles.btnDanger, styles.btnSmall)}
                  onClick={() => void removeAllGroups()}
                >{t("Delete All")}</button>
              </div>
            )}
            <div className={styles.groupsList}>
              {domainGroups.length === 0 ? (
                <div className={styles.emptyMessage}>{t("No groups configured. Add one above!")}</div>
              ) : optionsGroups.length === 0 ? (
                <div className={styles.emptyMessage}>{t("No custom groups yet. Turn on Use Default Groups to see presets, or add a new group above.")}</div>
              ) : filteredGroups.length === 0 ? (
                <div className={styles.emptyMessage}>{t("No groups match the selected tag filters.")}</div>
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
                          aria-label={t("Active group: {name}", {name: group.name})}
                          checked={group.active}
                          onChange={(e) => void toggleGroupActive(group.id, e.target.checked)}
                        />
                        <span className={styles.badge} style={{ backgroundColor: group.color || "#4f46e5" }} />
                        <span className={styles.groupTitle}>{group.name}</span>
                      </div>
                      <div className={styles.groupRowActions}>
                        <button type="button" className={cn(styles.btnSecondary, styles.btnSmall)} onClick={() => editGroup(group)}>{t("Edit")}</button>
                        <button type="button" className={cn(styles.btnDanger, styles.btnSmall)} onClick={() => void deleteGroup(group.id)}>{t("Delete")}</button>
                      </div>
                    </div>
                    <div className={styles.groupDesc}>
                      <strong>{t("Domains:")}</strong>{" "}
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
                        <span className={styles.tagMuted}>{t("No custom tags")}</span>
                      )}
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>

          <ToggleCard
            title={t("Use Default Groups")}
            description={t("When enabled, all preset groups and their built-in domains and tags are shown and used. When disabled, unchanged preset groups are hidden and only your custom domains and tags apply.")}
            checked={defaultGroupsEnabled}
            onChange={(checked) =>
              void setStorageData("defaultGroupsEnabled", checked).then(loadSettings)
            }
          />

        </div>
      </div>
      <RelatedProjects
        title={t("otherProjects.title")}
        openLabel={t("otherProjects.open")}
        projects={[
          {
            name: "Daily Vocabulary Flashcard",
            description: t("otherProjects.vocabulary"),
            href: "https://chromewebstore.google.com/detail/mjaifmaoeklebbikofjfigcbkdojpmpf",
          },
          {
            name: "Tabs Layout Pro",
            description: t("otherProjects.layout"),
            href: "https://chromewebstore.google.com/detail/noomhnojkgbgfiggebfgnljbocjgmipb",
          },
        ]}
      />
    </div>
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
