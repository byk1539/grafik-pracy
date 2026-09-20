const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').replace('boot();', '');
const API = 'https://script.google.com/macros/s/test-deployment/exec';
const API_KEY = 'grafik-prosty-api-url';
const DATA_KEY = 'grafik-prosty-data-v1';

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    blocked: false, full: false,
    get length() { if (this.blocked) throw Error('blocked'); return data.size; },
    key(index) { return [...data.keys()][index]; },
    getItem(key) { if (this.blocked) throw Error('blocked'); return data.get(key) ?? null; },
    setItem(key, value) { if (this.blocked || this.full) throw Error('quota'); data.set(key, String(value)); },
    removeItem(key) { if (this.blocked) throw Error('blocked'); data.delete(key); }
  };
}

function fixture({ local = {}, session = {}, search = '', blocked = false } = {}) {
  const localStorage = storage(local), sessionStorage = storage(session);
  localStorage.blocked = blocked;
  const elements = new Map(), timers = new Map(), scripts = [];
  let timerId = 0;
  const element = () => ({ value: '', innerHTML: '', textContent: '', classList: { toggle() {}, add() {}, remove() {} }, remove() { this.removed = true; } });
  const document = {
    querySelector(key) { if (!elements.has(key)) elements.set(key, element()); return elements.get(key); },
    querySelectorAll: () => [], createElement: element,
    body: { appendChild(script) { scripts.push(script); } }
  };
  const location = { href: 'https://example.test/index.html' + search, search };
  const context = vm.createContext({
    document, localStorage, sessionStorage, location,
    window: { localStorage, sessionStorage },
    history: { replaceState(_a, _b, url) { location.href = url; } },
    crypto: require('node:crypto').webcrypto, URL, URLSearchParams, structuredClone,
    navigator: { clipboard: { writeText: async () => {} } }, confirm: () => true,
    setTimeout(callback) { const id = ++timerId; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); }, AbortController
  });
  vm.runInContext(source, context);
  const run = code => vm.runInContext(code, context);
  run('showToast = () => {}; renderLinks = () => {}; renderAll = () => {};');
  return { run, context, localStorage, sessionStorage, location, elements, scripts, timers };
}

test('connection recovers from session or recovery URL; invalid URL cannot override settings', () => {
  for (const options of [{ session: { [API_KEY]: API } }, { search: '?api=' + encodeURIComponent(API) }, { local: { [API_KEY]: API }, search: '?api=https://invalid.test/exec' }]) {
    const f = fixture(options);
    assert.equal(f.run('getApiUrl()'), API);
    f.run('persistApiUrl(configuredApiUrl)');
    assert.equal(f.localStorage.getItem(API_KEY), API);
    assert.equal(new URL(f.location.href).searchParams.get('api'), API);
  }
});

test('blank or unsaved input does not erase or change active connection', () => {
  const f = fixture({ local: { [API_KEY]: API } });
  f.run(`els.apiUrl.value = ''; saveSettings({preventDefault(){}});`);
  assert.equal(f.run('getApiUrl()'), API);
  assert.equal(f.localStorage.getItem(API_KEY), API);
  f.run(`els.apiUrl.value = 'https://invalid.test/exec';`);
  assert.equal(f.run('getApiUrl()'), API);
});

test('full storage preserves old data and reports unsaved changes; subsequent save clears warning', () => {
  const original = JSON.stringify({ employees: [], shifts: [], schedules: [] });
  const f = fixture({ local: { [DATA_KEY]: original } });
  f.localStorage.full = true;
  assert.equal(f.run('saveState()'), false);
  assert.equal(f.localStorage.getItem(DATA_KEY), original);
  assert.match(f.elements.get('#storageHealth').textContent, /ostatnich zmian nie zapisano/);
  f.localStorage.full = false;
  assert.equal(f.run('saveState()'), true);
  assert.equal(f.run('localSaveError'), '');
});

test('blocked storage does not crash startup or prevent retaining API in recovery URL', () => {
  const f = fixture({ blocked: true, search: '?api=' + encodeURIComponent(API) });
  f.run('persistApiUrl(configuredApiUrl); renderStorageHealth();');
  assert.equal(f.run('getApiUrl()'), API);
  assert.equal(new URL(f.location.href).searchParams.get('api'), API);
  assert.match(f.elements.get('#storageHealth').textContent, /blokuje dostęp/);
});

test('warns before the 5 MiB reference limit', () => {
  const f = fixture({ local: { other: 'x'.repeat(2.1 * 1024 * 1024) } });
  f.run('renderStorageHealth()');
  assert.match(f.elements.get('#storageHealth').textContent, /Mało miejsca/);
});

test('unreadable data is reported instead of silently loading demonstration employees', () => {
  const f = fixture({ local: { [DATA_KEY]: '{broken' } });
  assert.match(f.run('localSaveError'), /Nie można odczytać/);
  assert.equal(f.run('state.employees.length'), 0);
  assert.equal(f.localStorage.getItem(DATA_KEY), '{broken');
});

test('settings remain usable when local storage is full, with a persistent warning', () => {
  const f = fixture();
  f.localStorage.full = true;
  f.run(`els.apiUrl.value = '${API}'; saveSettings({preventDefault(){}});`);
  assert.equal(f.run('getApiUrl()'), API);
  assert.equal(f.sessionStorage.getItem(API_KEY), API);
  assert.equal(new URL(f.location.href).searchParams.get('api'), API);
  assert.match(f.elements.get('#storageHealth').textContent, /Nie można trwale zapisać ustawień/);
});

test('explicit disconnect clears configuration without deleting hours', () => {
  const original = JSON.stringify({ employees: [], shifts: [] });
  const f = fixture({ local: { [DATA_KEY]: original, [API_KEY]: API }, session: { [API_KEY]: API } });
  f.run('persistApiUrl(configuredApiUrl); disconnectApi();');
  assert.equal(f.run('getApiUrl()'), '');
  assert.equal(f.localStorage.getItem(API_KEY), null);
  assert.equal(f.sessionStorage.getItem(API_KEY), null);
  assert.equal(new URL(f.location.href).searchParams.has('api'), false);
  assert.equal(f.localStorage.getItem(DATA_KEY), original);
});

test('JSONP timeout rejects and removes its callback and script', async () => {
  const f = fixture();
  const result = f.run(`jsonp('${API}')`);
  const rejected = assert.rejects(result, /Przekroczono czas/);
  const script = f.scripts[0];
  const callback = new URL(script.src).searchParams.get('callback');
  [...f.timers.values()][0]();
  await rejected;
  assert.equal(script.removed, true);
  assert.equal(f.context.window[callback], undefined);
  assert.equal(f.timers.size, 0);
});

test('read-only connection check failure keeps API and state', async () => {
  const f = fixture({ local: { [API_KEY]: API } });
  const original = f.run('JSON.stringify(state)');
  f.run('jsonp = async () => { throw Error("offline"); };');
  await f.run('checkConnection()');
  assert.equal(f.run('getApiUrl()'), API);
  assert.equal(f.run('JSON.stringify(state)'), original);
  assert.match(f.elements.get('#storageHealth').textContent, /Adres zachowany/);
});

test('a remote read does not overwrite edits made during the request', async () => {
  const f = fixture({ local: { [API_KEY]: API } });
  f.run('let finishRead; jsonp = () => new Promise(resolve => { finishRead = resolve; });');
  const result = f.run('loadRemote()');
  f.run(`state.shifts.push({id:'new'}); finishRead({employees:[], shifts:[]});`);
  assert.equal(await result, false);
  assert.equal(f.run('state.shifts[0].id'), 'new');
});

test('writes are serialized, use immutable snapshots and continue after failure', async () => {
  const f = fixture({ local: { [API_KEY]: API } });
  f.run(`let writes = []; let releases = []; postToGoogleScript = (url, snapshot) => { writes.push(snapshot); return new Promise((resolve, reject) => releases.push({resolve, reject})); };`);
  const first = f.run('saveRemote()');
  await Promise.resolve();
  f.run(`state.shifts.push({id:'later'});`);
  const second = f.run('saveRemote()');
  assert.equal(f.run('writes.length'), 1);
  assert.equal(f.run('writes[0].shifts.length'), 0);
  f.run('releases[0].reject(Error("offline"))');
  assert.equal(await first, false);
  await Promise.resolve();
  assert.equal(f.run('writes.length'), 2);
  assert.equal(f.run('writes[1].shifts[0].id'), 'later');
  f.run('releases[1].resolve()');
  assert.equal(await second, true);
  assert.equal(f.run('getApiUrl()'), API);
});
