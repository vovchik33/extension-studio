# Daily Vocabulary Flashcard

> Workspace development/release commands and shared architecture are documented in [Extension Studio](../../README.md). Historical standalone packaging sections below are superseded by the root release workflow.

A Chrome Manifest V3 extension with a 400 × 400 toolbar popup for topic-based vocabulary practice. Vocabulary is bundled as JSON. No backend, API key, or external vocabulary download is required.

## Stack

React 19, strict TypeScript, Vite, CRXJS, SCSS modules, and shared theme tokens, following the Tabs Groups Pro entry-point and storage-hook patterns.

## Run locally

Use Node.js 24 or newer (tests use native TypeScript stripping).

```sh
npm install
npm run lint
npm test
npm run build
```

Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select this project's **dist** directory. Pin Daily Vocabulary Flashcard and click its icon. Load `dist`, not the repository root. For development, `npm run dev` watches builds; reload the extension in Chrome after rebuilding.

Open **Settings** in the popup to choose native and target languages and topics. The initial selection is A1 Bulgarian → English with the Greetings and Hotel topics. Select A2 to study any of the seven learning languages.

## Popup behavior

- Fixed 400 × 400 layout with an internally scrolling card; navigation remains visible.
- Previous/Next buttons and left/right keyboard arrows cycle through selected topics.
- The current position is remembered per native/target language pair.
- Translation, transcription, and example switches save their state. Learning mode temporarily controls those displays without overwriting the saved switches.
- Learning mode initially shows only the target word. Examples appear after a configurable delay (2 seconds by default). Translation and target transcription appear after enough time to read the target word and examples: at least 6 seconds, estimated at 150 words/minute, plus 3 seconds to recall. The complete card then waits for navigation.
- The translation and transcription reveal automatically after the recall interval. Going forward in learning mode saves the latest attempt as `practiced` or `needed-help`. A timeout alone is not a permanent “forgotten” classification. Moving backward does not score a word. The outcome is saved when you click Next; closing the popup does not score an unfinished attempt.
- Learning restarts on each visit, including when reopening the popup. Playback and a hidden popup pause its countdown. Closing the popup destroys its timers and stops audio.
- Both popup and options automatically follow the browser's reported light/dark preference.
- Visual cues are optional emoji stored in each word entry. Photos are not bundled in this starter version.

## Topic data

```text
src/data/levels/A1/topics/
  greetings/
    words/en.json
    words/bg.json
    words/es.json
    words/uk.json
    examples/en.json
    examples/bg.json
    examples/es.json
    examples/uk.json
  hotel/
    words/<lang>.json
    examples/<lang>.json
```

Each level (`A1`, `A2`, `B1`, `B2`, `C1`, `C2`) has its own `topics/` folder with this structure. A1 contains 12 topics, with 30 entries and two examples per entry in each of English, Bulgarian, Spanish and Ukrainian (360 cards and 720 translated example pairs for any language combination). Topics cover greetings, numbers and time, family and people, food and drinks, home, daily routine, shopping, travel and transport, places and directions, hotel, weather and seasons, and feelings and basic needs. A2 contains 15 topics and adds German, Polish, and Romanian to those four languages. Any A2 language pair has 450 cards and 900 translated example pairs. B1 through C2 are empty placeholders. Choose native and target languages in Settings, then select an available level or language-specific group. The dropdown lists CEFR levels followed by groups for the target language. Changing the language pair preserves the current selection when available, otherwise it selects the first available level or group. The level syncs with preferences, and progress and positions stay separate between levels. Existing A1 progress is preserved.

A word file uses shared semantic IDs:

```json
{
  "hello": {
    "text": "Hello",
    "transcription": "/həˈləʊ/",
    "cue": "👋"
  }
}
```

An example file maps the same word IDs to matching sentence IDs:

```json
{
  "hello": {
    "example_1": "Hello, nice to meet you.",
    "example_2": "Hello, how are you today?"
  }
}
```

Every topic must have at least two languages, with matching word and example IDs across its languages. Topics may support different language subsets. `text` is required; `transcription` and `cue` are optional. Add a topic folder or language files and rebuild; Vite discovers them automatically. Add friendly language names and preferred voice locales to `src/config.ts` when introducing a language. `npm run validate:data` checks the files and runs before every build.

## Language-specific groups

Language-specific groups are discovered from `src/data/lang/<target>/<group>/topics/<topic>/`. For example, English Phrasal Verbs lives under `src/data/lang/en/phrasal_verbs/topics/`, with `come`, `get`, `go`, `look`, `put`, and `take` topics. Each topic has 30 phrases or distinct meanings, IPA, and eight usage examples per entry (180 entries and 1,440 examples per language pair). English is the target language, with Bulgarian, German, Spanish, Polish, Romanian, and Ukrainian translations.

Keep the existing `words/<language>.json` and `examples/<language>.json` format inside each topic. The owner language must have both files, alongside at least one translation language. Match word IDs and example IDs across languages. Use stable IDs without colons. Future groups can have different topic and entry counts.

Add a folder and rebuild to make a group available for its target language and supported native languages. Add matching UI dictionary keys such as `groups.en.phrasal_verbs` and `topics.lang.en.phrasal_verbs.get` to translate its labels. Folder names provide readable fallback labels.

The existing preferences `level` field stores CEFR values or a group identifier such as `lang:en:phrasal_verbs`. Group card IDs include that entire identifier. Existing CEFR progress keys are retained, and each group has separate progress and saved positions. The Settings page, popup, and side panel normalize unavailable selections using the same rules.

The authoring command `node scripts/fill-transcriptions.mjs` fills missing IPA in both data trees using eSpeak NG. Set `ESPEAK_NG_BIN` and, when needed, `ESPEAK_NG_DATA_PATH` to its executable and data directory. IPA stays bundled in the JSON.

## Voice playback

Speaker buttons read target words, native translations, and their examples using Chrome’s free extension-native `chrome.tts` API. Set a voice for each language and reading speed in options. Local-only voices are preferred by default; online voices can be enabled explicitly. Available voices depend on the computer and may require installing operating-system language voices. If no matching voice exists, the extension shows a message rather than reading in the wrong language. Online voices may send the displayed text to a voice provider. Playback is manual by default. The popup’s Autoplay checkbox enables sequential speech for newly visible words, translations, and examples, no earlier than one second after each appears. Transcription is visual; the word itself supplies pronunciation. Examples appear one at a time, 1.5 seconds apart. Autoplay waits for each utterance to finish, uses the correct language voice, and cancels on navigation, closing the popup, or disabling it. Manual speaker controls take priority for the current card. Learning countdowns pause while autoplay is queued or playing. The checkbox preference syncs with Chrome.

## Storage and sync

- `chrome.storage.sync`: `preferences`, compact `progress:<target>:<topic>:<word>` latest-attempt records, and `position:<native>:<target>` records.
- `chrome.storage.local`: device-specific `voicePreferences`, cached `records`, durable `pending` sync updates, `lastFlush`, and `syncError`.
- The service worker serializes local progress updates, batches remote writes up to every 30 seconds, and retries using a Chrome alarm. Device sleep may delay flushing. Newer timestamps win when the same record changes on two devices. This stores the latest attempt, not an additive history; devices should have accurate clocks.
- Chrome account sync requires the same extension ID, the same Chrome account, and browser sync enabled on each device. Signed-out/unsynced profiles keep data locally. Chrome sync is eventual and does not share data with Edge or Firefox accounts. A Web Store installation provides a stable extension ID; independently loaded development folders may have different IDs.
- Chrome sync has limited capacity (approximately 100 KB total, 8 KB per item, 512 items). Larger decks may exhaust the record capacity. Local progress is retained and the options page reports sync errors; a future large-deck version should compact records into chunks or add another sync method.

The `storage`, `alarms`, and `tts` permissions are requested. `tts` provides named-voice playback through Chrome’s extension API. Alarms support durable progress sync retries; they do not display reminders. The extension does not read webpages or request access to tabs.

## Architecture

- `src/popup/`: toolbar UI and navigation.
- `src/options/`: language/topic, display, timing, and voice configuration.
- `src/components/`: reusable controls.
- `src/hooks/`: preference synchronization, speech lifecycle, and learning timers.
- `src/utils/`: shared Chrome storage helpers, voice selection, and domain functions.
- `src/background.ts`: durable progress writes and sync conflict handling.
- `src/data/`: discovered topic catalogs and vocabulary files.
- `src/styles/`: shared light/dark tokens and base styles.
- `public/`: extension icons.
- `scripts/validate-data.mjs`: bundled JSON validation.

## Manual Chrome checks

1. Load `dist`, open the popup, and verify the 400 × 400 card and fixed navigation.
2. Switch both display toggles, move forward/backward, and reopen the popup to check position persistence.
3. Select another language pair and topic in options and check the corresponding word/example translations.
4. Enable learning mode and check word → examples → translation/transcription. Navigate before and after revealing; check the progress counts in options.
5. Try both language voices, navigate during playback, and confirm audio stops. Check the missing-voice message if a language has no installed voice.
6. Switch the system light/dark appearance with popup or options open.
7. Check popup, options, and worker consoles for errors.
8. Test actual account sync on two Chrome profiles/computers with sync enabled and the same extension ID. Make offline progress, reconnect, and confirm it arrives on the other computer. Automated tests use a simulated storage transport, not a real Google account.

No release commits, tags, ZIPs, or publication are performed by this project setup.

## UI translations

`src/data/system/` sits beside `src/data/levels/` and holds seven matching dictionaries. These translate popup and Settings labels, tooltips, accessibility labels, topics, messages, and page titles. The UI language setting applies to both Settings and the popup independently of the learning languages. All options apply immediately. English is the fallback for missing languages or keys. Vocabulary and examples still use their own native/target languages. Parameters such as `{count}` and `{level}` must stay unchanged in translations. Add a `topics.<id>` key for each new topic; otherwise its readable folder name is used.

## UI themes

Settings provides six themes: Light, Light Sage, Light Ocean, Light Lavender, Dark (neutral grey), and Dark Grass (green). Selecting a theme applies it immediately to both Settings and the popup and syncs it with Chrome preferences. Follow browser theme is enabled by default to preserve automatic light/dark behavior; choosing a named theme disables automatic switching. Theme selection preserves other settings.

Click the popup’s topic label to jump to the first word of the next selected topic, wrapping in your selected topic order. This saves the new position and resets learning and autoplay; skipping topics does not record a practice outcome. The label is disabled when only one topic is available.

All Settings changes apply immediately. Valid timing values save as you edit; voice settings remain local to each computer.

The icon to the right of Settings opens the flashcard view in Chrome’s side panel. It shares preferences and saved position with the popup and fills the available panel size.

The last chosen popup or side panel view is remembered locally, including after restarting Chrome. The toolbar icon uses that view; the button beside Settings switches views. Chrome 127 or newer is required for opening the popup from the side panel.

Learning mode now presents a four-choice translation quiz. Distractors are distinct native-language words from the current topic, shuffled with the correct answer. Choosing an answer reveals feedback, transcription and translation; examples follow the configured delay. Next records correct/incorrect attempts; unanswered questions and topic jumps are not scored.

Sidebar is the default launch view. This update switches existing installations to sidebar once; later explicit view choices remain remembered across restarts.

All 360 A1 entries in each language include IPA transcription. Missing entries were filled offline with eSpeak NG 1.52.0, preserving existing transcriptions. Generated IPA is an approximate pronunciation guide and has not received a full linguistic review for stress or dialect. No phonetic engine or network request is needed by the extension. `scripts/fill-transcriptions.mjs` fills missing fields only, using an optional local `espeak-ng` authoring executable.

## Release packaging

The deployment commands match `tabs-groups-pro`:

- `npm run clean` removes the generated `dist` folder.
Release commands prepend a dated entry to [CHANGELOG.md](CHANGELOG.md) using commit subjects since the previous release. The release tag includes that entry. Rebuilding an existing release keeps its notes.

- `npm run package:build:patch`, `package:build:minor`, or `package:build:major` bumps the version, synchronizes package/lock/manifest versions, creates a release commit and tag, builds the extension, and commits its ZIP in `releases/`.
- `npm run package:rebuild` rebuilds the latest tagged version and recreates its tag.
- `npm run package:versions` lists release tags.
- `npm run package:tag:remove` removes the latest release and resets local history to before that release. It uses `git reset --hard` and should only be run when you intend to discard that release.

Release ZIPs are named `daily-vocab-flashcard_vX.Y.Z.zip`. Commit or stash changes before creating a release. Releases stay local until explicitly pushed or uploaded. The build retains vocabulary and UI dictionary validation.

## Shared UI and development

See [DEVELOPMENT.md](DEVELOPMENT.md) for the common styling, themes, localization, state, testing, and release conventions used by both Chrome extensions. UI language is selectable independently and defaults to English; available languages are English, Ukrainian, Bulgarian, Spanish, Romanian, German, and Polish. Theme defaults to System.

The UI-language selector is separate from the native and target vocabulary selectors. Adding this setting preserves existing learning-language pairs, speech preferences, and progress; installations without a saved UI language use English.
