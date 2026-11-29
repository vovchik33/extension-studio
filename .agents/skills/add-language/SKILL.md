---
name: add-language
description: Add a UI language across every Extension Studio app and starter while keeping their translation dictionaries separate. Excludes vocabulary learning languages and datasets.
---

# Add Language

Read docs/architecture.md. Resolve the canonical BCP 47 code and its native display name. This workflow changes UI language support only; it must not edit vocabulary decks, voice choices, learning language catalogs, or domain data.

Run `npm run add:language -- <code> --prepare`. The draft contains a separate dictionary for every app and the starter. Translate each project’s English dictionary in its own product context. Preserve stable keys, user data, exact named placeholders, shortcuts, and product names. Translate titles, errors, confirmations, theme labels, and accessible labels. Do not fill dictionaries with English copies or blank placeholders to pass structural checks.

Apply with `npm run add:language -- <code> --label "<native name>" --file <draft>`. The language becomes available everywhere only after all dictionaries validate. Run `npm run check`; inspect long text, document language, errors, and two-surface preference updates where Chrome is available. Each project retains its own JSON file. Report any translation-review or manual checks that remain; do not release implicitly.
