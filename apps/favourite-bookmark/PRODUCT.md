# Favourite Bookmark

People who organize bookmarks into folders need a quick way to browse one folder and its descendants without navigating the full bookmarks manager.

The popup and side panel let users select any bookmark folder, reload its subtree, and browse a flat list of independently expandable categories. Categories show their paths from the selected folder and include only bookmarks directly inside each category. Bookmark tiles show a local Chrome favicon when available, the title (or URL when untitled), and URL in four columns. Users can expand or collapse all categories and choose whether a bookmark opens in a new active tab or replaces the active tab.

Opening a bookmark with the main tile closes the popup after a successful operation; the side panel remains open.

Each bookmark tile also offers an action to open the bookmark alongside the current tab in Chrome's native split view. If the current tab is already split, the action displays a right arrow, opens the bookmark in a separate active tab, and closes the previously active split tab. The other tab remains open. This action requires Chrome 155 or newer and does not change the normal bookmark-opening preference.

The popup and side panel share selected-folder, expanded-category, last-used-view, and open-in-new-tab preferences. These preferences are stored in `chrome.storage.local` and survive closing the extension and restarting Chrome. If the selected folder was deleted, the first available folder is selected. Interface theme and language remain in the app's shared UI-preference mechanism.

The app also has an options page for theme and interface-language settings. Bookmark content is rendered as text, and favicons are loaded through Chrome's favicon service without sending bookmark URLs to a third party.

Required Chrome permissions: `bookmarks` to read folder trees, `favicon` to retrieve local site icons, `storage` for preferences, and `sidePanel` for the optional side-panel surface. Chrome 141 is the minimum version because the view-switching flow uses the Side Panel close API.
