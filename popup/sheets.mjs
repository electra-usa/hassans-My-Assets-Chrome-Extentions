const settingsKey = 'sheetDestination';
const pendingPrefix = 'sheetPending:';
const headers = [
  'id', 'captured_at', 'url', 'title', 'description', 'tags',
  'type', 'workflow', 'status'
];

export function classifyLink(url) {
  const { hostname, pathname, searchParams } = new URL(url);
  const host = hostname.toLowerCase().replace(/\.$/, '');
  const hasDomain = domain => host === domain || host.endsWith('.' + domain);
  const isYouTubeVideo =
    (host === 'youtu.be' && /^\/[\w-]{11}\/?$/.test(pathname)) ||
    (hasDomain('youtube.com') && (
      (pathname === '/watch' && /^[\w-]{11}$/.test(searchParams.get('v') || '')) ||
      /^\/(shorts|live|embed)\/[\w-]{11}\/?$/.test(pathname)
    ));

  if (isYouTubeVideo) return ['youtube_video', 'youtube_transcript'];
  if (hasDomain('skool.com')) return ['skool', 'skool_archive'];
  return ['web_link', ''];
}

function parseDestination(input, tab) {
  const value = input.trim();
  const match = value.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?:[/?#]|$)/);
  const spreadsheetId = match?.[1] || value;
  if (!/^[\w-]+$/.test(spreadsheetId) || !tab.trim()) {
    throw new Error('Enter a Google Sheets URL or spreadsheet ID and a tab name.');
  }
  return { spreadsheetId, tab: tab.trim() };
}

function report(message) {
  document.getElementById('sheetStatus').textContent = message;
}

async function getToken(interactive) {
  const { token } = await chrome.identity.getAuthToken({ interactive });
  if (!token) throw new Error('Connect your Google account to sync saved links.');
  return token;
}

async function sheetsRequest(destination, range, token, rows) {
  const tab = "'" + destination.tab.replaceAll("'", "''") + "'";
  const base = 'https://sheets.googleapis.com/v4/spreadsheets/';
  const path = destination.spreadsheetId + '/values/' + encodeURIComponent(tab + '!' + range);
  const query = rows ? ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS' : '';
  const response = await fetch(base + path + query, {
    method: rows ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: rows ? JSON.stringify({ values: rows }) : undefined
  });
  if (!response.ok) {
    if (response.status === 401) await chrome.identity.removeCachedAuthToken({ token });
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || 'Google Sheets returned HTTP ' + response.status + '.');
  }
  return response.status === 204 ? {} : response.json();
}

async function checkHeaders(destination, token) {
  const { values } = await sheetsRequest(destination, 'A1:I1', token);
  if (!headers.every((header, index) => values?.[0]?.[index] === header)) {
    throw new Error('Add the intake headers from the README to row 1 of ' + destination.tab + '.');
  }
}

export async function queueLink(link) {
  return navigator.locks.request('my-assets-save-link', async () => {
    const { links = [], [settingsKey]: destination } =
      await chrome.storage.local.get(['links', settingsKey]);
    const changes = { links: [link, ...links] };
    const queued = Boolean(destination && /^https?:\/\//i.test(link.url));
    if (queued) {
      const id = crypto.randomUUID();
      const [type, workflow] = classifyLink(link.url);
      changes[pendingPrefix + id] = {
        destination,
        row: [
          id, new Date(link.timestamp).toISOString(), link.url, link.title,
          link.description, link.tags.join(', '), type, workflow,
          workflow ? 'pending' : 'needs_review'
        ]
      };
    }
    await chrome.storage.local.set(changes);
    if (!queued) report('Saved locally.');
    return queued;
  });
}

export async function syncPendingLinks(interactive = false) {
  await navigator.locks.request('my-assets-sheet-sync', async () => {
    const storage = await chrome.storage.local.get(null);
    const pending = Object.entries(storage).filter(([key]) => key.startsWith(pendingPrefix));
    if (!pending.length) {
      if (interactive) report('No links waiting to sync.');
      return;
    }
    if (!storage[settingsKey]) {
      report('Sheets is disconnected. Pending links are still saved locally.');
      return;
    }

    report('Saved locally. Syncing to Google Sheets…');
    try {
      const token = await getToken(interactive);
      const groups = new Map();
      for (const entry of pending) {
        const { destination } = entry[1];
        const groupKey = JSON.stringify([destination.spreadsheetId, destination.tab]);
        if (!groups.has(groupKey)) groups.set(groupKey, []);
        groups.get(groupKey).push(entry);
      }
      for (const entries of groups.values()) {
        const { destination } = entries[0][1];
        await checkHeaders(destination, token);
        const { values = [] } = await sheetsRequest(destination, 'A2:A', token);
        const existingIds = new Set(values.map(([id]) => id));
        const rows = entries.map(([, item]) => item.row).filter(row => !existingIds.has(row[0]));
        if (rows.length) await sheetsRequest(destination, 'A:I', token, rows);
        await chrome.storage.local.remove(entries.map(([key]) => key));
      }
      report('Synced to Google Sheets.');
    } catch (error) {
      report('Unsynced links are saved locally. ' + error.message + ' Use Sync pending to retry.');
    }
  });
}

export async function initSheetControls() {
  const form = document.getElementById('sheetForm');
  const sheetUrl = document.getElementById('sheetUrl');
  const sheetTab = document.getElementById('sheetTab');
  const { [settingsKey]: destination } = await chrome.storage.local.get(settingsKey);
  if (destination) {
    sheetUrl.value = destination.spreadsheetId;
    sheetTab.value = destination.tab;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const connect = event.submitter;
    if (connect) connect.disabled = true;
    try {
      const nextDestination = parseDestination(sheetUrl.value, sheetTab.value);
      await checkHeaders(nextDestination, await getToken(true));
      await chrome.storage.local.set({ [settingsKey]: nextDestination });
      report('Connected to ' + nextDestination.tab + '. New web links will sync here.');
    } catch (error) {
      report('Could not connect. ' + error.message);
    } finally {
      if (connect) connect.disabled = false;
    }
  });

  document.getElementById('sheetRetry').addEventListener('click', () => syncPendingLinks(true));
  document.getElementById('sheetDisconnect').addEventListener('click', async () => {
    await navigator.locks.request('my-assets-sheet-sync', () => chrome.storage.local.remove(settingsKey));
    sheetUrl.value = '';
    sheetTab.value = 'Inbox';
    report('Disconnected. New links will save locally.');
  });
}
