# Chrome Web Store upload copy

Prepared against the current extension source on 12 October 2026. Copy each field separately; do not paste this whole README into the listing description.

## Package metadata and localization

- Package identifier: `daily-vocab-flashcard` (`package.json.name`).
- Title from package: **Daily Vocabulary Flashcard** (`manifest.json.name`).
- Summary from package: **Practice topic-based vocabulary with translations, pronunciation, voice playback, and synced learning progress.** (`manifest.json.description`).
- Recommended category: **Education**. [Chrome category guidance](https://developer.chrome.com/docs/webstore/best-practices#choose-your-extensions-category-well).
- Supported vocabulary and UI languages: English (`en`), Bulgarian (`bg`), Spanish (`es`), Ukrainian (`uk`).

The store title and summary come from extension manifest metadata, not the npm package identifier. The current package contains an English title and summary only. The translated summaries below are prepared copy, not currently localized package metadata. The brand title stays the same in all languages.

For localized store listings, Chrome expects `_locales/en/messages.json`, `_locales/bg/messages.json`, `_locales/es/messages.json`, and `_locales/uk/messages.json` in the uploaded package, with `default_locale` and localized `name`/`description` references in the manifest. The current UI dictionaries in `src/data/system` do not provide that metadata. Until package localization is added, use English as the primary listing language; the extension itself still supports all four languages. [Store localization guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-listing#localize-your-listing).

The following permission explanations correspond exactly to `storage`, `alarms`, `tts`, and `sidePanel`. Use the English explanations in the developer dashboard; the other languages are equivalent translations. There are no host permissions. [Privacy field guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

## English (`en`)

### Product details

**Title from package**

Daily Vocabulary Flashcard

**Summary from package**

Practice topic-based vocabulary with translations, pronunciation, voice playback, and synced learning progress.

**Category**

Education

**Language**

English

**Description**

Daily Vocabulary Flashcard helps you practise everyday vocabulary with short flashcards in a popup or Chrome sidebar.

Choose English, Ukrainian, Bulgarian, or Spanish as your learning language and another supported language as your native language. The interface follows your native language.

What you can do:
- Study 360 A1 words across 12 topics, with 30 words per topic and two usage examples per word.
- Explore greetings, numbers and time, family, food and drinks, home, daily routines, shopping, transport, directions, hotels, weather, and feelings.
- Show or hide translations, IPA transcription, and examples.
- Practise with a four-choice quiz: one correct translation and three alternatives from the same topic.
- Listen to words and examples with the voices available on your computer. Choose voices separately for your native and learning languages and adjust playback speed.
- Use optional autoplay, move between words, or click the topic label to start the next selected topic.
- Choose light or dark themes, or follow your browser theme. Settings apply immediately.
- Keep learning progress and preferences across Chrome installations when Chrome Sync is enabled. Voice preferences and the chosen popup/sidebar view stay local.

All vocabulary and examples are bundled with the extension. No separate extension account or external vocabulary download is required. Local voices are preferred by default; online voices are optional and may send the spoken vocabulary to their provider. Available voices depend on your system. Automatically generated IPA is a pronunciation guide and may vary in stress or dialect.

Currently includes A1 content only. Requires Chrome 127 or later.

### Single purpose description

Help users learn everyday vocabulary through topic-based flashcards, translations, pronunciation, examples, and translation quizzes in a popup or sidebar.

### Permission justifications

**`storage`**

Saves language choices, selected topics, display settings, themes, and learning progress. Chrome storage.sync synchronizes preferences, card positions, and quiz outcomes when Chrome Sync is available. Local storage holds voice preferences, view choice, cached progress, and pending offline updates.

**`alarms`**

Runs a periodic background retry to upload pending vocabulary progress to Chrome storage.sync. This keeps offline practice durable and retries failed synchronization even after the popup closes. Alarms do not send reminders or create unsolicited popups.

**`tts`**

Uses chrome.tts to list available voices and read bundled vocabulary words, translations, and usage examples in the selected languages. Playback is started by the user or optional autoplay. Local-only voices are the default; online voices are used only if the user allows and selects them.

**`sidePanel`**

Displays the same vocabulary flashcards and quizzes in Chrome’s side panel, so users can study alongside their current tab. Users can switch between sidebar and popup; the extension remembers their choice. It does not read the current website.

## Български (`bg`)

### Product details

**Title from package**

Daily Vocabulary Flashcard

**Summary (translated package summary; requires localized manifest metadata)**

Учете думи по теми с преводи, произношение, озвучаване и синхронизиран напредък.

**Category**

Education (Образование)

**Language**

Bulgarian / Български

**Description**

Daily Vocabulary Flashcard помага да упражнявате ежедневна лексика с кратки карти в изскачащ прозорец или в страничния панел на Chrome.

Изберете английски, украински, български или испански като език за учене и друг поддържан език като роден. Интерфейсът следва родния ви език.

Възможности:
- 360 думи на ниво A1 в 12 теми, с 30 думи във всяка тема и два примера за всяка дума.
- Теми за поздрави, числа и време, семейство, храна и напитки, дом, ежедневие, пазаруване, транспорт, посоки, хотел, време и чувства.
- Показване или скриване на преводите, транскрипцията с IPA и примерите.
- Тест с четири отговора: един правилен превод и три други думи от същата тема.
- Озвучаване с наличните на компютъра гласове. Отделен избор на глас за родния език и езика за учене и настройка на скоростта.
- Автоматично озвучаване по избор, лесно преминаване между думите и смяна на темата чрез нейния надпис.
- Светли и тъмни теми или следване на темата на браузъра. Настройките се прилагат веднага.
- Синхронизиране на напредъка и предпочитанията между инсталации на Chrome, когато Chrome Sync е включен. Гласовете и изборът на изглед се запазват локално.

Думите и примерите са включени в разширението. Не е нужен отделен профил или изтегляне на речници. По подразбиране се използват локални гласове; онлайн гласовете са по избор и могат да изпращат озвучаваните думи към доставчика си. Наличните гласове зависят от системата. Автоматично създадената транскрипция е ориентир за произношението и може да се различава по ударение или диалект.

В момента е включено само ниво A1. Изисква Chrome 127 или по-нова версия.

### Single purpose description

Да помага при изучаването на ежедневна лексика чрез тематични карти, преводи, произношение, примери и тестове за превод в изскачащ прозорец или страничен панел.

### Permission justifications

**`storage`**

Запазва избраните езици, теми, настройки за показване, цветна тема и напредък. Chrome storage.sync синхронизира предпочитанията, текущата карта и резултатите при наличен Chrome Sync. Локално се пазят гласовете, изгледът, кешираният напредък и чакащите офлайн промени.

**`alarms`**

Използва периодична фонова задача за повторен опит за синхронизиране на чакащия напредък чрез Chrome storage.sync. Така офлайн упражненията се запазват и се синхронизират след затваряне на прозореца. Не изпраща напомняния и не отваря нежелани прозорци.

**`tts`**

Използва chrome.tts за изброяване на наличните гласове и прочитане на включените думи, преводи и примери на избраните езици. Озвучаването се стартира от потребителя или чрез включено автоматично озвучаване. По подразбиране се използват само локални гласове; онлайн гласове се използват, ако потребителят ги разреши и избере.

**`sidePanel`**

Показва картите и тестовете в страничния панел на Chrome за учене до текущия раздел. Потребителят може да сменя страничния панел и изскачащия прозорец; изборът се запомня. Съдържанието на текущия сайт не се чете.

## Español (`es`)

### Product details

**Title from package**

Daily Vocabulary Flashcard

**Summary (translated package summary; requires localized manifest metadata)**

Practica vocabulario por temas con traducciones, pronunciación, audio y progreso sincronizado.

**Category**

Education (Educación)

**Language**

Spanish / Español

**Description**

Daily Vocabulary Flashcard te ayuda a practicar vocabulario cotidiano con tarjetas breves en una ventana emergente o en el panel lateral de Chrome.

Elige inglés, ucraniano, búlgaro o español como idioma de aprendizaje y otro idioma compatible como idioma nativo. La interfaz utiliza tu idioma nativo.

Funciones:
- 360 palabras de nivel A1 en 12 temas, con 30 palabras por tema y dos ejemplos de uso por palabra.
- Saludos, números y horas, familia, comida y bebidas, hogar, rutina diaria, compras, transporte, direcciones, hotel, clima y sentimientos.
- Muestra u oculta las traducciones, la transcripción IPA y los ejemplos.
- Practica con cuatro opciones: una traducción correcta y tres alternativas del mismo tema.
- Escucha palabras y ejemplos con las voces disponibles en tu ordenador. Elige una voz para cada idioma y ajusta la velocidad.
- Activa la reproducción automática, cambia de palabra o pulsa el nombre del tema para pasar al siguiente tema seleccionado.
- Elige temas claros u oscuros o sigue el tema del navegador. Los ajustes se aplican al instante.
- Conserva tus preferencias y progreso entre instalaciones de Chrome cuando Chrome Sync esté activado. Las voces y el tipo de vista se guardan localmente.

El vocabulario y los ejemplos están incluidos en la extensión. No necesitas una cuenta propia de la extensión ni descargar vocabularios externos. Se prefieren las voces locales de forma predeterminada; las voces en línea son opcionales y pueden enviar el vocabulario pronunciado a su proveedor. Las voces disponibles dependen del sistema. La transcripción generada automáticamente sirve como guía y puede variar en acento o dialecto.

Actualmente incluye solo contenido A1. Requiere Chrome 127 o posterior.

### Single purpose description

Ayudar a aprender vocabulario cotidiano mediante tarjetas por temas, traducciones, pronunciación, ejemplos y cuestionarios de traducción en una ventana emergente o panel lateral.

### Permission justifications

**`storage`**

Guarda idiomas, temas, ajustes de visualización, tema de color y progreso. Chrome storage.sync sincroniza preferencias, posiciones de tarjetas y resultados cuando Chrome Sync está disponible. El almacenamiento local conserva voces, tipo de vista, progreso en caché y cambios pendientes sin conexión.

**`alarms`**

Ejecuta reintentos periódicos en segundo plano para sincronizar el progreso pendiente mediante Chrome storage.sync. Así conserva la práctica sin conexión y reintenta la sincronización después de cerrar la ventana. No envía recordatorios ni abre ventanas sin solicitud.

**`tts`**

Usa chrome.tts para enumerar las voces disponibles y leer palabras, traducciones y ejemplos incluidos en los idiomas elegidos. La reproducción se inicia por el usuario o mediante reproducción automática opcional. Las voces locales son la opción predeterminada; las voces en línea se usan si el usuario las permite y selecciona.

**`sidePanel`**

Muestra las tarjetas y cuestionarios en el panel lateral de Chrome para estudiar junto a la pestaña actual. El usuario puede cambiar entre panel lateral y ventana emergente y la extensión recuerda su elección. No lee el contenido de la web abierta.

## Українська (`uk`)

### Product details

**Title from package**

Daily Vocabulary Flashcard

**Summary (translated package summary; requires localized manifest metadata)**

Вивчайте слова за темами з перекладами, вимовою, озвученням і синхронізацією прогресу.

**Category**

Education (Освіта)

**Language**

Ukrainian / Українська

**Description**

Daily Vocabulary Flashcard допомагає вивчати повсякденну лексику за допомогою коротких карток у спливному вікні або бічній панелі Chrome.

Виберіть англійську, українську, болгарську або іспанську як мову навчання та іншу підтримувану мову як рідну. Інтерфейс використовує вашу рідну мову.

Можливості:
- 360 слів рівня A1 у 12 темах: 30 слів у кожній темі та два приклади вживання для кожного слова.
- Привітання, числа й час, сім’я, їжа та напої, дім, щоденні справи, покупки, транспорт, напрямки, готель, погода та почуття.
- Показуйте або приховуйте переклади, транскрипцію IPA та приклади.
- Навчайтеся за допомогою тесту з чотирма варіантами: один правильний переклад і три інші слова з тієї самої теми.
- Слухайте слова та приклади голосами, доступними на вашому комп’ютері. Вибирайте голоси для рідної мови й мови навчання окремо та налаштовуйте швидкість.
- Увімкніть автоматичне озвучення, переходьте між словами або натисніть назву теми, щоб перейти до наступної вибраної теми.
- Обирайте світлі й темні теми або тему браузера. Налаштування застосовуються одразу.
- Зберігайте прогрес і налаштування між установками Chrome, якщо ввімкнено Chrome Sync. Голоси та вибраний вигляд зберігаються локально.

Слова та приклади вже включені в розширення. Окремий обліковий запис або завантаження зовнішніх словників не потрібні. Типово використовуються локальні голоси; онлайн-голоси є додатковою можливістю й можуть надсилати озвучувані слова своєму постачальнику. Доступні голоси залежать від системи. Автоматично створена транскрипція є орієнтиром для вимови та може відрізнятися наголосом або діалектом.

Наразі доступний лише рівень A1. Потрібен Chrome 127 або новіший.

### Single purpose description

Допомагати вивчати повсякденну лексику через тематичні картки, переклади, вимову, приклади та тести на переклад у спливному вікні або бічній панелі.

### Permission justifications

**`storage`**

Зберігає вибрані мови, теми, параметри показу, колірну тему та прогрес. Chrome storage.sync синхронізує налаштування, позиції карток і результати за наявності Chrome Sync. Локально зберігаються голоси, вигляд, кешований прогрес і зміни, що очікують синхронізації.

**`alarms`**

Виконує періодичні фонові спроби синхронізувати прогрес через Chrome storage.sync. Це зберігає офлайн-практику та повторює спроби після закриття спливного вікна. Нагадування не надсилаються, небажані вікна не відкриваються.

**`tts`**

Використовує chrome.tts для отримання доступних голосів і читання включених слів, перекладів та прикладів вибраними мовами. Озвучення запускає користувач або ввімкнене автоматичне відтворення. Типово використовуються лише локальні голоси; онлайн-голоси використовуються, якщо користувач дозволяє й обирає їх.

**`sidePanel`**

Показує картки та тести в бічній панелі Chrome, щоб навчатися поруч із поточною вкладкою. Користувач може перемикатися між бічною панеллю й спливним вікном; вибір запам’ятовується. Вміст поточного сайту не читається.

## Other upload fields

### Remote code

Select **No, I am not using remote code**. All executable JavaScript, styles, vocabulary JSON, and UI strings are packaged with the extension. No remote scripts are fetched or executed. Chrome Sync and optional remote text-to-speech are browser services, not downloaded extension code.

### Data handling explanation

The extension stores its language preferences, selected topics, UI settings, current card positions, quiz outcomes, and update timestamps through Chrome storage. Preferences and learning progress use Chrome Sync when enabled. Voice preferences, the selected popup/sidebar view, cached progress, and pending offline changes use local storage.

There is no extension-operated server, analytics service, advertising, or collection of names, email addresses, passwords, browsing history, website content, financial information, or precise location. It does not inspect pages or request host access. It does not request microphone access or record audio. Text-to-speech reads bundled vocabulary, translations, and examples.

Do not describe the extension as keeping all data on the device: enabled Chrome Sync transfers its synced settings and progress through Google's service. If users disable local-only voices and select an online voice, the selected text may be sent to that voice provider for speech synthesis. The extension does not operate or control that provider.

Use this behavior when completing dashboard data-use fields; do not certify a blanket “no data handled or transmitted” statement. The developer must confirm the dashboard certifications against the actual published version and privacy policy. [Chrome privacy disclosures](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy#certify-your-data-use-practices).

### Privacy policy URL

Provide a real public URL for the extension's privacy policy. No hosted URL is configured in this project yet. The following policy copy is ready to adapt and publish; add the publisher's contact information before publication.

#### Privacy policy draft

Daily Vocabulary Flashcard stores the settings and practice records needed to provide vocabulary flashcards and translation quizzes. These include selected languages and topics, appearance and display preferences, current word positions, quiz outcomes, and timestamps.

These records are saved through Chrome's storage APIs. Preferences and progress can be synchronized through Chrome Sync when the user enables it. Voice settings, view choice, cached progress, and offline updates are saved on the current device. Chrome's own account and synchronization controls govern Chrome Sync. The extension does not receive the user's Chrome account credentials.

The extension uses available system or browser text-to-speech voices to read its bundled words and examples. Local-only voice selection is enabled by default. When the user permits and chooses an online voice, the spoken text may be processed by that voice provider under its own privacy practices.

The publisher does not operate a data collection server, sell user data, use it for advertising, or use it to determine creditworthiness or lending eligibility. The extension does not read browsing history or webpage content, collect personal account details, or record microphone audio. Its bundled vocabulary does not require external downloads.

Users can change their preferences in Settings and manage synchronized information through Chrome's Sync controls. Uninstalling the extension removes its local extension storage; synchronized copies are governed by Chrome's synchronization behavior and controls.

Publisher contact: insert the publisher's actual support email or support URL before publishing this policy.

### Graphic assets

- Store icon: `../icon128.png` (128 × 128).
- Screenshots: `1.png`, `2.png`, `3.png`, `4.png` (1280 × 800).
- Small promotional tile: `small_promo_tile.png` (440 × 280).
- Marquee promotional tile: `marqee_promo_tile.png` (1400 × 560; filename matches the reference project).

The current images have English promotional copy and sample multilingual vocabulary. Localized screenshot variants can be added per store locale; the store's small and marquee tiles are not localized. [Graphic and localized listing guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-listing).

### Remaining publisher-supplied details

Set the publisher's real privacy-policy URL and any optional homepage/support URLs. Choose distribution regions, visibility, and pricing in the dashboard. The bundled vocabulary is ordinary educational content; mature-content designation is not appropriate to this content. Add a promotional video URL only if an actual video exists.

This README prepares listing copy only. It does not upload, publish, create a privacy-policy website, or add Chrome manifest localization.
