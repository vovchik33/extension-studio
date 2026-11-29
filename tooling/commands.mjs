// One registry for portable skills, slash-command adapters, and terminal entry points.
export const commands = [
  { command: "ext:create", skill: "ext-create", cli: "create" },
  {
    command: "ext:release",
    skill: "ext-release",
    cli: "release",
    instruction:
      "The first argument is the extension slug; default to patch unless minor or major is requested.",
  },
  {
    command: "ext:drop-version",
    skill: "ext-drop-version",
    cli: "drop-version",
  },
  {
    command: "ext:publish",
    skill: "ext-publish",
    cli: "publish",
    loadEnv: true,
  },
  {
    command: "ext:changelog",
    skill: "ext-changelog",
    cli: "changelog",
  },
  ...[
    "description",
    "icon",
    "screenshots",
    "video",
    "small-promo-tile",
    "marquee-promo-tile",
    "homepage",
    "official-page",
    "support-page",
  ].map((asset) => ({
    command: `ext:webstore:${asset}`,
    skill: `ext-webstore-${asset}`,
    cli: `webstore ${asset}`,
  })),
  ...["theme", "lang"].flatMap((kind) =>
    ["add", "remove", "enable", "disable", "review"].map((action) => ({
      command: `ui:${kind}:${action}`,
      skill: `ui-${kind}`,
      cli: `${kind} ${action}`,
      instruction: `UI action: ${action}. The first argument is the extension slug.`,
    })),
  ),
];
export const retiredCommands = [
  "create-extension",
  "release-extension",
  "create-description",
  "ui:add-theme",
  "ui:add-language",
];
