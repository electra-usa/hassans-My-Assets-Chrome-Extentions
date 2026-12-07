# My Assets - Chrome Extension

A Chrome extension for writers and content creators to organize their links, brand colors, and images locally, with optional Google Sheets sync for saved web links.

## Google Sheets link intake

1. Open your existing spreadsheet and create or choose a dedicated tab, such as `Inbox`. Paste this tab-separated header row into cell A1.

   ```text
   id	captured_at	url	title	description	tags	type	workflow	status
   ```

2. Enable the Google Sheets API in a Google Cloud project. Configure Google Auth, add your account as a test user if required, and create a **Chrome Extension** OAuth client for this extension's ID. Load the unpacked extension and check its ID at `chrome://extensions`. If you need a stable ID across installations, follow [Chrome's OAuth setup guide](https://developer.chrome.com/docs/extensions/how-to/integrate/oauth).
3. Replace the placeholder `oauth2.client_id` in `manifest.json` with that OAuth client ID and reload the extension. The Sheets scope grants read/write access to spreadsheets your Google account can access. The extension uses the configured spreadsheet and tab.
4. In **Links → Google Sheets**, enter the spreadsheet URL or ID and the exact tab name. Click **Connect** and authorize with a Google account that can edit the sheet.
5. Click **Save Current Page** on a web page. The extension saves a local copy and attempts to append the row. Use **Sync pending** if sign-in expires, the popup closes before sync completes, or Sheets is unavailable. Pending items retain their original destination. Disconnecting pauses sync and new saves stay local.

### Routing rows from the inbox

| Type | Workflow value | Initial status |
| --- | --- | --- |
| `youtube_video` | `youtube_transcript` | `pending` |
| `skool` | `skool_archive` | `pending` |
| `web_link` | blank | `needs_review` |

The extension classifies URLs and appends rows. A future dispatcher can select `pending` rows by the `workflow` column, use the stable `id` as its idempotency key, and update the status as each workflow runs. Keep the ID column intact so a sync retry can recognize a row already present. Existing local links are not backfilled by connecting a sheet.

## Features

### Favorite prompts

Open **Favorites** to search reusable AI prompts by shortcut or text. Choose **Copy prompt** to paste the full prompt into any AI tool. The extension includes `//explainitlikeim12` as a starter and lets you add, edit, or delete your own prompts. Prompts are stored locally. Shortcuts are for finding prompts in the popup.

### 📝 Links Management

- Save links from any webpage with one click
- Automatically captures page title and favicon
- Add custom descriptions and tags
- Quick copy functionality
- Filter links by tags

### 🎨 Color Management

- Save brand colors with a color picker
- Copy hex codes instantly
- Visual color grid display
- Quick delete functionality

### 🖼️ Image Management

- Save images by URL
- View image dimensions
- Copy image URLs quickly
- Download images directly
- Grid view with previews

## Privacy First

- **Local Storage**: Assets are stored in your browser. When Sheets sync is connected, saved web links and their metadata are also sent to the configured Google spreadsheet.
- **Offline Capable**: Works without an internet connection
- **No Analytics**: Zero tracking or usage monitoring

## Installation

### From Chrome Web Store

1. Visit the Chrome Web Store (link coming soon)
2. Click "Add to Chrome"
3. Click "Add Extension" in the popup

### Manual Installation (Developer Mode)

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked"
5. Select the extension directory

## Permissions Explained

This extension requires minimal permissions to function:

- **Storage**: Required to save your assets locally in Chrome
- **Active Tab**: Needed to get current page info when saving links
- **Clipboard Write**: Enables the copy functionality for links, colors, and URLs
- **Downloads**: Required for downloading saved images

## Usage

1. Click the extension icon in your toolbar
2. Navigate between Links, Colors, and Images using the tabs
3. Save assets:
   - Links: Click "Save Current Page" when on a webpage
   - Colors: Use the color picker and click "Add Color"
   - Images: Enter an image URL and click "Add Image"
4. Manage your assets:
   - Copy with one click
   - Delete unwanted items
   - Filter links by tags
   - Download images directly

## Technical Details

- Built with vanilla JavaScript
- Uses Chrome Extension Manifest V3
- Local storage for data persistence
- No external dependencies

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Author

Created by [Hasan Aboul Hasan](https://learnwithhasan.com)

### Connect with me

- 🌐 [Website](https://learnwithhasan.com)
- 𝕏 [X (Twitter)](https://x.com/hasan_ab_hasan)
- 💼 [LinkedIn](https://www.linkedin.com/in/h-educate/)

---

_Note: Screenshots and store links will be added once the extension is published._
