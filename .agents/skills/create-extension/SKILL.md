---
name: create-extension
description: Create a working Chrome extension from a product brief inside Extension Studio, using its shared foundations. Use for a new extension, not ordinary feature changes to an existing app.
---

# Create Extension

Read root AGENTS.md, docs/architecture.md, and templates/extension/AGENTS.md. Obtain the name/slug, user problem, first-version features, UI surfaces, and durable data needs from the request; ask only for consequential omissions. Record the agreed brief in the generated PRODUCT.md.

Run `npm run create:extension -- <slug> --name "<name>"`. This generates a scaffold only. Implement the brief in that app, reusing @extensions/core and @extensions/ui. Keep domain behavior and storage app-local. Add side-panel/detached/content-script/keyboard surfaces and manifest permissions only when needed; preserve the HTML -> React entry-point pattern and worker lifecycle constraints. Set the manifest description and app README from implemented features. Replace starter copy with product-specific copy in every current UI dictionary. Generated geometric icons provide unique development branding; improve branding when requested.

Run `npm run check -- <slug>`. Inspect built identity, permissions, icons, and entry points. Exercise popup/settings, worker restart, persistence, cross-surface theme/language changes, and optional surfaces in an isolated Chrome profile when available. Clearly report any manual checks that remain. Do not create a release, push, or upload as part of creation.
