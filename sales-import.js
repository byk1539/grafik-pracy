(function (root) {
  'use strict';
  const clean = x => String(x ?? '').replace(/^\uFEFF/, '').trim();
  const norm = x => clean(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  function csv(text) {
    const rows = []; let row = [], cell = '', quoted = false;
    text = String(text).replace(/\r\n?/g, '\n');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = !quoted;
      else if ((c === ';' || c === '\n') && !quoted) {
        row.push(clean(cell)); cell = '';
        if (c === '\n') { if (row.some(Boolean)) rows.push(row); row = []; }
      } else cell += c;
    }
    if (quoted) throw Error('Niedomknięty cudzysłów w pliku CSV.');
    row.push(clean(cell)); if (row.some(Boolean)) rows.push(row);
    return rows;
  }
  function amount(value) {
    const s = clean(value).replace(/\s/g, '').replace(/zł$/i, '');
    if (!/^-?\d+(?:[,.]\d{1,2})?$/.test(s)) throw Error('Nieprawidłowa kwota: ' + value);
    return Math.round(Number(s.replace(',', '.')) * 100);
  }
  function date(value) {
    const m = /^(\d{2})[.-](\d{2})[.-](\d{4})$/.exec(value);
    if (!m) throw Error('Nieprawidłowa data: ' + value);
    const iso = `${m[3]}-${m[2]}-${m[1]}`;
    const d = new Date(iso + 'T12:00:00Z');
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== iso) throw Error('Nieprawidłowa data: ' + value);
    return iso;
  }
  function key(r) { return JSON.stringify([r.department, r.business, r.location, r.group, r.station, r.date, r.document]); }
  function equal(a, b) { return ['net', 'vat', 'gross', 'reportedCost', 'receipts'].every(k => a[k] === b[k]); }
  function parse(text, department, sourceName) {
    if (!['Kino', 'Restauracja'].includes(department)) throw Error('Wybierz dział: Kino albo Restauracja.');
    const rows = csv(text), records = []; let receiptColumn = -1; let header = false, location = '', group = '', station = '', footer = null;
    const business = /NIP:\s*([\d-]+)/i.exec(text)?.[1].replace(/-/g, '') || '';
    for (const row of rows) {
      const cells = row.filter(Boolean), normalized = cells.map(norm);
      if (['dokument', 'data', 'netto', 'vat', 'brutto'].every(x => normalized.includes(x))) { header = true; receiptColumn = row.findIndex(cell => norm(cell) === "ilosc rachunkow"); continue; }
      const label = cells.find(x => /^Lokal:/i.test(x)); if (label) location = clean(label.split(':').slice(1).join(':'));
      const groupLabel = cells.find(x => /^Grupa stanowisk sprzedaży:/i.test(x)); if (groupLabel) group = clean(groupLabel.split(':').slice(1).join(':'));
      const stationLabel = cells.find(x => /^Stanowisko sprzedaży:/i.test(x)); if (stationLabel) station = clean(stationLabel.split(':').slice(1).join(':'));
      if (normalized[0] === 'suma koncowa' && cells.length === 4) footer = cells.slice(1).map(amount);
      if (!header || !/^\d+$/.test(cells[0] || '') || cells.length < 2 || /%/.test(cells[1])) continue;
      // S4H leaves the receipt count empty for WZ documents.
      if (cells.length === 7 && /^WZ\s/i.test(cells[1]) && receiptColumn > 0 &&
          row[receiptColumn] === '' && row[receiptColumn - 1] === cells[6] &&
          !row.slice(receiptColumn + 1).some(Boolean)) cells.push('0');
      if (cells.length !== 8) throw Error(`Wiersz ${cells[0]}: oczekiwano dokumentu, daty i pięciu wartości.`);
      if (!station) throw Error('Brak nazwy stanowiska sprzedaży.');
      const [net, vat, gross, reportedCost] = cells.slice(3, 7).map(amount);
      if (Math.abs(net + vat - gross) > 1) throw Error(`Dokument ${cells[1]}: netto + VAT nie zgadza się z brutto.`);
      if (!/^\d+$/.test(cells[7])) throw Error(`Dokument ${cells[1]}: błędna liczba rachunków.`);
      records.push({ department, business, location, group, station, document: cells[1], date: date(cells[2]), net, vat, gross, reportedCost, receipts: Number(cells[7]), sourceName });
    }
    if (!records.length) throw Error('Nie znaleziono dokumentów sprzedaży w obsługiwanym formacie raportu CSV.');
    const unique = new Map();
    records.forEach(r => { const old = unique.get(key(r)); if (old && !equal(old, r)) throw Error('Sprzeczne dane dokumentu ' + r.document); unique.set(key(r), r); });
    const result = [...unique.values()];
    if (footer) ['net', 'vat', 'gross'].forEach((k, i) => { if (result.reduce((s, r) => s + r[k], 0) !== footer[i]) throw Error('Suma dokumentów nie zgadza się z sumą końcową (' + k + ').'); });
    return { records: result, verified: Boolean(footer), duplicates: records.length - result.length };
  }
  function merge(existing, incoming) {
    const map = new Map(existing.map(r => [key(r), r])); let added = 0, updated = 0, skipped = 0;
    const batch = new Map();
    incoming.forEach(r => { const prior = batch.get(key(r)); if (prior && !equal(prior, r)) throw Error('Wybrane pliki zawierają różne wersje dokumentu ' + r.document + '. Wczytaj je oddzielnie.'); batch.set(key(r), r); });
    skipped += incoming.length - batch.size;
    batch.forEach((r, k) => { const old = map.get(k); if (!old) added++; else if (equal(old, r)) { skipped++; return; } else updated++; map.set(k, r); });
    return { records: [...map.values()], added, updated, skipped };
  }
  const api = { parse, merge, key, amount, csv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SalesReport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
