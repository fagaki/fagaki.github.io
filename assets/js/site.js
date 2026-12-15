// Language menu: open the same page in the chosen language.
// The choice is remembered, so https://fagaki.github.io/ opens in that language next time.
(function () {
  const select = document.getElementById('site-lang');
  if (!select) return;
  select.addEventListener('change', () => {
    try { localStorage.setItem('site-lang', select.selectedOptions[0].lang); } catch (e) { /* storage blocked */ }
    location.href = select.value;
  });
})();

// Theme button: switch between light and dark. Without a choice the browser setting applies;
// choosing the same as the browser setting forgets the choice, so the page follows it again.
(function () {
  const button = document.getElementById('theme-toggle');
  if (!button) return;
  const root = document.documentElement;
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme || (systemDark.matches ? 'dark' : 'light')) === 'dark';
  const show = () => button.setAttribute('aria-pressed', isDark());

  button.addEventListener('click', () => {
    const dark = !isDark();
    const theme = dark === systemDark.matches ? null : (dark ? 'dark' : 'light');
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
    try {
      if (theme) localStorage.setItem('theme', theme);
      else localStorage.removeItem('theme');
    } catch (e) { /* storage blocked: the choice lasts for this page only */ }
    show();
  });
  systemDark.addEventListener('change', show);
  show();
})();

// Recipe page: remember ticked ingredients and finished steps in this browser.
// All language versions list the same ingredients and steps in the same order, so ticks are
// shared by position across /el/fakes.html, /fr/fakes.html, ...
(function () {
  const slug = location.pathname.split('/').pop().replace(/\.html$/, '');

  // Keeps a set of ticked positions in localStorage under `key`.
  // isOn(el) and setOn(el, on) read and draw one element's state.
  function persistTicks(key, elements, isOn, setOn) {
    let ticked = new Set();
    try {
      ticked = new Set(JSON.parse(localStorage.getItem(key)) || []);
    } catch (e) { /* storage blocked or corrupt */ }

    function update() {
      elements.forEach((el, i) => setOn(el, ticked.has(i)));
      try {
        if (ticked.size) localStorage.setItem(key, JSON.stringify([...ticked].sort((a, b) => a - b)));
        else localStorage.removeItem(key);
      } catch (e) { /* storage blocked: ticks just won't persist */ }
    }

    update();
    return {
      sync(el) {
        const i = elements.indexOf(el);
        if (isOn(el)) ticked.add(i);
        else ticked.delete(i);
        update();
      },
      clear() {
        ticked.clear();
        update();
      },
    };
  }

  const lists = [];

  const boxes = [...document.querySelectorAll('.ingredients input[type=checkbox]')];
  if (boxes.length) {
    const ingredients = persistTicks('recipe:' + slug, boxes,
      (box) => box.checked,
      (box, on) => { box.checked = on; });
    boxes.forEach((box) => box.addEventListener('change', () => ingredients.sync(box)));
    lists.push(ingredients);
  }

  const items = [...document.querySelectorAll('.steps ol > li')];
  if (items.length) {
    items.forEach((li) => {
      li.tabIndex = 0;
      li.setAttribute('role', 'checkbox');
    });
    const steps = persistTicks('steps:' + slug, items,
      (li) => li.classList.contains('done'),
      (li, on) => {
        li.classList.toggle('done', on);
        li.setAttribute('aria-checked', on);
      });
    const toggle = (li) => {
      li.classList.toggle('done');
      steps.sync(li);
    };
    items.forEach((li) => {
      li.addEventListener('click', (e) => {
        if (!e.target.closest('a')) toggle(li);
      });
      li.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          toggle(li);
        }
      });
    });
    lists.push(steps);
  }

  document.querySelectorAll('.reset-ticks').forEach((button) => button.addEventListener('click', () => {
    lists.forEach((list) => list.clear());
  }));
})();

// Recipe page: keep the screen on while cooking, where the browser supports it.
(function () {
  const box = document.getElementById('wake-lock');
  if (!box || !('wakeLock' in navigator)) return;
  box.closest('label').hidden = false;
  let lock = null;

  async function request() {
    try {
      lock = await navigator.wakeLock.request('screen');
    } catch (e) {
      box.checked = false; // refused, e.g. battery saver
    }
  }

  box.addEventListener('change', () => {
    if (box.checked) request();
    else if (lock) { lock.release(); lock = null; }
  });
  // The browser drops the lock when the tab is hidden; take it again on return.
  document.addEventListener('visibilitychange', () => {
    if (box.checked && document.visibilityState === 'visible') request();
  });
})();

// Home page: search and filter the recipe list, and open a random recipe.
(function () {
  const list = document.getElementById('recipe-list');
  if (!list) return;
  const search = document.getElementById('search');
  const chips = [...document.querySelectorAll('#filter-tags [data-tag]')];
  const random = document.getElementById('random-recipe');
  const noResults = document.getElementById('no-results');
  let tag = '';

  // Lowercase and drop accents so searches ignore case and diacritics.
  const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

  const items = Array.from(list.children, (li) => ({
    li,
    text: normalize(li.dataset.text),
    tags: li.dataset.tags.toLowerCase().split(','),
  }));

  function apply() {
    const words = normalize(search.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    items.forEach((item) => {
      const match = words.every((w) => item.text.includes(w))
        && (!tag || item.tags.includes(tag));
      item.li.hidden = !match;
      if (match) shown++;
    });
    chips.forEach((chip) => chip.setAttribute('aria-pressed', chip.dataset.tag.toLowerCase() === tag));
    noResults.hidden = shown > 0;
    random.disabled = shown === 0;
  }

  // Pressing the active chip again goes back to all recipes.
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const value = chip.dataset.tag.toLowerCase();
    tag = value === tag ? '' : value;
    apply();
  }));

  // A random recipe among the ones shown, so a filter gives e.g. a random soup.
  random.addEventListener('click', () => {
    const shown = items.filter((item) => !item.li.hidden);
    if (!shown.length) return;
    location.href = shown[Math.floor(Math.random() * shown.length)].li.querySelector('a').href;
  });

  // Allow links like /en/?tag=soup or /en/?q=lentils.
  const params = new URLSearchParams(location.search);
  if (params.has('q')) search.value = params.get('q');
  if (params.has('tag')) {
    const wanted = params.get('tag').toLowerCase();
    if (chips.some((chip) => chip.dataset.tag.toLowerCase() === wanted)) tag = wanted;
  }

  search.addEventListener('input', apply);
  apply();
})();
