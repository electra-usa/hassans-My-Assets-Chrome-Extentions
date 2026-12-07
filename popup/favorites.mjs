const storageKey = 'favoritePrompts';
const starterPrompts = [{
  id: 'explainitlikeim12',
  shortcut: '//explainitlikeim12',
  prompt: 'Explain the topic I give you as if I’m 12. Use everyday language and one concrete example. Define any important terms as you go, and finish with a one-sentence takeaway.'
}];

async function getFavorites() {
  const { [storageKey]: favorites = starterPrompts } = await chrome.storage.local.get(storageKey);
  return favorites;
}

async function updateFavorites(update) {
  await navigator.locks.request('my-assets-favorite-prompts', async () => {
    const favorites = update(await getFavorites());
    await chrome.storage.local.set({ [storageKey]: favorites });
  });
}

export function initFavorites() {
  const search = document.getElementById('favoriteSearch');
  const editor = document.getElementById('favoriteEditor');
  const form = document.getElementById('favoriteForm');
  const shortcut = document.getElementById('favoriteShortcut');
  const prompt = document.getElementById('favoritePrompt');
  const status = document.getElementById('favoriteStatus');
  const list = document.getElementById('favoriteList');
  const summary = editor.querySelector('summary');
  let editingId = null;

  const resetEditor = () => {
    editingId = null;
    form.reset();
    summary.textContent = 'Add a prompt';
    editor.open = false;
  };

  const addButton = (item, label, action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', action);
    item.append(button);
  };

  const render = async () => {
    const favorites = await getFavorites();
    const query = search.value.trim().toLowerCase();
    const matches = favorites.filter(favorite =>
      favorite.shortcut.includes(query) || favorite.prompt.toLowerCase().includes(query)
    );
    list.replaceChildren();

    if (matches.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = query ? 'No matching prompts.' : 'Add a prompt to start your favorites.';
      list.append(empty);
    }

    for (const favorite of matches) {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = favorite.shortcut;
      const preview = document.createElement('p');
      preview.textContent = favorite.prompt;
      item.append(name, preview);

      addButton(item, 'Copy prompt', async () => {
        try {
          await navigator.clipboard.writeText(favorite.prompt);
          status.textContent = 'Copied ' + favorite.shortcut + '.';
        } catch {
          status.textContent = 'Could not copy the prompt. Open Edit to select it manually.';
        }
      });
      addButton(item, 'Edit', () => {
        editingId = favorite.id;
        shortcut.value = favorite.shortcut;
        prompt.value = favorite.prompt;
        summary.textContent = 'Edit prompt';
        editor.open = true;
        shortcut.focus();
      });
      addButton(item, 'Delete', async () => {
        if (!window.confirm('Delete ' + favorite.shortcut + '?')) return;
        try {
          await updateFavorites(items => items.filter(entry => entry.id !== favorite.id));
          if (editingId === favorite.id) resetEditor();
          await render();
          status.textContent = 'Deleted ' + favorite.shortcut + '.';
        } catch {
          status.textContent = 'Could not delete the prompt.';
        }
      });
      list.append(item);
    }
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const shortcutValue = '//' + shortcut.value.trim().toLowerCase().replace(/^\/+/, '');
    const promptValue = prompt.value.trim();
    if (!/^\/\/[a-z0-9][a-z0-9_-]{0,61}$/.test(shortcutValue) || !promptValue) {
      status.textContent = 'Enter a prompt and a shortcut using letters, numbers, dashes, or underscores.';
      return;
    }

    const id = editingId || crypto.randomUUID();
    const favorite = { id, shortcut: shortcutValue, prompt: promptValue };
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await updateFavorites(items => {
        if (items.some(entry => entry.id !== id && entry.shortcut === shortcutValue)) {
          throw new Error('That shortcut is already in your favorites.');
        }
        if (items.some(entry => entry.id === id)) {
          return items.map(entry => entry.id === id ? favorite : entry);
        }
        return [favorite, ...items];
      });
      resetEditor();
      search.value = '';
      await render();
      status.textContent = 'Saved ' + shortcutValue + '.';
    } catch (error) {
      status.textContent = error.message || 'Could not save the prompt.';
    } finally {
      submit.disabled = false;
    }
  });

  document.getElementById('favoriteCancel').addEventListener('click', resetEditor);
  const refresh = () => render().catch(() => {
    status.textContent = 'Could not load favorite prompts.';
  });
  search.addEventListener('input', refresh);
  refresh();
}
