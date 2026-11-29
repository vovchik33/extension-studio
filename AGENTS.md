# Extension Studio

Read docs/architecture.md for shared boundaries and the target app’s AGENTS.md for product invariants.

- Chrome Manifest V3, React, strict TypeScript, Vite/CRXJS, SCSS modules. Prefer existing dependencies.
- Apps own permissions, worker operations, storage schemas, domain logic, and every UI dictionary. Never share learning content through the UI-language workflow.
- Shared palettes and controls live in @extensions/ui; identifiers, normalizers, and the translator live in @extensions/core. Pass translated labels into controls.
- Durable browser operations run in workers. Register listeners at module scope; return true for asynchronous sendResponse handlers. Persist durable state.
- Preserve current app data formats. A shared preference shape is not permission to migrate existing product storage.
- Run npm run check -- <slug> for a product change; run npm run check for shared changes. Load generated apps/<slug>/dist in Chrome. Never edit generated output.
- Use the workspace skills in .agents/skills for creation, releases, themes, languages, and store descriptions. Terminal scaffolding does not implement product features.
- Release only on an explicit user release request; the request itself authorizes its local version commit, tag, and ZIP. Use root release commands, never historical app scripts. The ext:publish command means patch release plus upload to an existing Web Store draft only; its invocation authorizes those actions, never review submission. Pushing requires its own user instruction.
- Do not edit legacy tags or use archived destructive tag-removal scripts. The explicitly requested ext:drop-version workflow may remove only a verified latest local generated release and its tag, preserving source commits. History imports and migration snapshots preserve original repositories.
- Commit style: Fix:, Improvement:, or Chore: with an imperative summary; release commits name the product and version.
