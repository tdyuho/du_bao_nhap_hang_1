(function (global) {
  'use strict';

  const START = { y: 2024, m: 12 }; // Tháng đầu tiên trong dữ liệu mẫu (12/2024)
  const HOT = [1, 2, 3, 4, 5, 6, 7, 8];
  const COLD_SEASON = [9, 10, 11, 12, 1];
  const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const DISHES = [
    {
      name: 'Chè dừa non lạnh', short: 'Dừa non', season: 'T1–T8', months: HOT,
      price: 25000, base: 250, peak: 5, amp: 0.25, trend: 0.3, tet: 0.8,
      rates: [['Dừa non', 80, 'g'], ['Nước cốt dừa', 30, 'ml'], ['Đường', 15, 'g']]
    },
    {
      name: 'Chè sữa chua lạnh', short: 'Sữa chua', season: 'T1–T8', months: HOT,
      price: 25000, base: 220, peak: 6, amp: 0.22, trend: 0.4, tet: 0.85,
      rates: [['Sữa chua', 150, 'g'], ['Sữa đặc', 20, 'ml']]
    },
    {
      name: 'Chè caramel lạnh', short: 'Caramel', season: 'Quanh năm', months: ALL,
      price: 25000, base: 230, peak: 7, amp: 0.2, trend: 0.3, tet: 0.9,
      rates: [['Đường', 20, 'g'], ['Sữa tươi', 80, 'ml'], ['Sữa đặc', 15, 'ml']]
    },
    {
      name: 'Chè hoa quả', short: 'Hoa quả', season: 'Quanh năm', months: ALL,
      price: 25000, base: 220, peak: 4, amp: 0.12, trend: 0.2, tet: 1.0,
      rates: [['Trái cây tổng hợp', 100, 'g'], ['Đường', 15, 'g']]
    },
    {
      name: 'Chè bưởi', short: 'Bưởi', season: 'Quanh năm', months: ALL,
      price: 22000, base: 180, peak: 8, amp: 0.1, trend: 0.1, tet: 1.0,
      rates: [['Bưởi', 80, 'g'], ['Đường phèn', 15, 'g']]
    },
    {
      name: 'Chè đậu đỏ', short: 'Đậu đỏ', season: 'Quanh năm', months: ALL,
      price: 22000, base: 210, peak: 6, amp: 0.05, trend: 0.2, tet: 1.0,
      rates: [['Đậu đỏ', 60, 'g'], ['Nước cốt dừa', 20, 'ml'], ['Đường', 15, 'g']]
    },
    {
      name: 'Chè trôi tàu', short: 'Trôi tàu', season: 'T9–T1', months: COLD_SEASON,
      price: 20000, base: 300, peak: 12, amp: 0.2, trend: 0.2, tet: 1.1,
      rates: [['Bột nếp', 30, 'g'], ['Đậu xanh', 30, 'g'], ['Đường gừng', 20, 'g']]
    }
  ];

  const ING_UNIT = {};
  DISHES.forEach(d => d.rates.forEach(([n, , u]) => { ING_UNIT[n] = u; }));
  const ING_NAMES = Object.keys(ING_UNIT);

  const ING_DEF = {
    'Dừa non': { price: 60000, shelf: 3, buy: '' },
    'Nước cốt dừa': { price: 50000, shelf: 2, buy: '' },
    'Đường': { price: 25000, shelf: 365, buy: '' },
    'Sữa chua': { price: 80000, shelf: 5, buy: '' },
    'Sữa đặc': { price: 60000, shelf: 30, buy: '' },
    'Sữa tươi': { price: 30000, shelf: 7, buy: '' },
    'Trái cây tổng hợp': { price: 70000, shelf: 3, buy: '' },
    'Bưởi': { price: 40000, shelf: 6, buy: '' },
    'Đường phèn': { price: 40000, shelf: 365, buy: '' },
    'Đậu đỏ': { price: 45000, shelf: 180, buy: '' },
    'Bột nếp': { price: 35000, shelf: 180, buy: '' },
    'Đậu xanh': { price: 40000, shelf: 180, buy: '' },
    'Đường gừng': { price: 35000, shelf: 180, buy: '' }
  };

  const SET_KEY = 'che_settings_v3';
  const DATA_KEY = 'che_data_v3';

  function loadStorage(key) {
    try {
      if (typeof localStorage === 'undefined') return null;
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch (e) {
      return null;
    }
  }

  function saveStorage(key, value) {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function monthIdx(i) {
    return ((START.m - 1 + i) % 12) + 1;
  }

  function labelIdx(i) {
    const y = START.y + Math.floor((START.m - 1 + i) / 12);
    return monthIdx(i) + '/' + y;
  }

  function inSeason(d, m) {
    return d.months.includes(m);
  }

  function createDefaultSettings() {
    const dish = {};
    const rates = {};
    DISHES.forEach(d => {
      dish[d.name] = { price: d.price, other: 3000 };
      rates[d.name] = {};
      d.rates.forEach(([ingName, qty]) => {
        rates[d.name][ingName] = qty;
      });
    });
    const ing = {};
    ING_NAMES.forEach(n => {
      ing[n] = Object.assign({}, ING_DEF[n]);
    });
    return {
      today: '2026-12-03',
      holdRate: 10,
      dish,
      ing,
      stock: { 'Đường': 1500, 'Sữa đặc': 800, 'Nước cốt dừa': 500 },
      rates
    };
  }

  function normalizeSettings(raw) {
    const def = createDefaultSettings();
    if (!raw || typeof raw !== 'object') return def;
    const out = Object.assign({}, def, raw);
    out.dish = {};
    out.rates = {};
    DISHES.forEach(d => {
      out.dish[d.name] = Object.assign({}, def.dish[d.name], (raw.dish && raw.dish[d.name]) || {});
      out.rates[d.name] = {};
      d.rates.forEach(([ingName, qty]) => {
        const savedVal = raw.rates && raw.rates[d.name] && raw.rates[d.name][ingName];
        out.rates[d.name][ingName] = typeof savedVal === 'number' && !Number.isNaN(savedVal) ? Math.max(0, savedVal) : qty;
      });
    });
    out.ing = {};
    ING_NAMES.forEach(n => {
      out.ing[n] = Object.assign({}, def.ing[n], (raw.ing && raw.ing[n]) || {});
    });
    out.stock = Object.assign({}, def.stock, raw.stock || {});
    return out;
  }

  function genHistory() {
    return DISHES.map((d, k) => {
      const arr = [];
      for (let i = 0; i < 24; i++) {
        const m = monthIdx(i);
        let v = d.base * (1 + d.trend * i / 23) * (1 + d.amp * Math.cos(2 * Math.PI * (m - d.peak) / 12));
        if (m === 1 || m === 2) v *= d.tet;
        if (m === 2 || m === 8 || m === 9) v *= 1.4;
        if (!inSeason(d, m)) v *= 0.2;
        v *= 1 + ((((i * 37 + k * 11) % 7) - 3) * 0.02);
        arr.push(Math.max(1, Math.round(v)));
      }
      return arr;
    });
  }

  function createDefaultData() {
    return {
      history: genHistory(),
      current: DISHES.map(() => 0),
      events: []
    };
  }

  function normalizeData(raw) {
    if (!raw || !Array.isArray(raw.history) || raw.history.length !== DISHES.length || !Array.isArray(raw.history[0])) {
      return createDefaultData();
    }
    return {
      history: raw.history.map(arr => arr.map(v => Math.max(0, Math.round(Number(v) || 0)))),
      current: Array.isArray(raw.current) && raw.current.length === DISHES.length
        ? raw.current.map(v => Math.max(0, Math.round(Number(v) || 0)))
        : DISHES.map(() => 0),
      events: Array.isArray(raw.events) ? raw.events.slice() : []
    };
  }

  function getDishRates(dishObj, settings) {
    const custom = settings && settings.rates && settings.rates[dishObj.name];
    return dishObj.rates.map(([ingName, defQty, unit]) => {
      const qty = custom && typeof custom[ingName] === 'number' ? custom[ingName] : defQty;
      return [ingName, qty, unit];
    });
  }

  function priceOf(dishObj, settings) {
    return +settings.dish[dishObj.name].price || 0;
  }

  function isFresh(ingName, settings) {
    return (+settings.ing[ingName].shelf || 0) <= 7;
  }

  function ingUnitPrice(ingName, settings) {
    return (+settings.ing[ingName].price || 0) / 1000; // đ/g hoặc đ/ml
  }

  function contribOf(k, settings) {
    const d = DISHES[k];
    const rates = getDishRates(d, settings);
    const ingCost = rates.reduce((s, [n, q]) => s + q * ingUnitPrice(n, settings), 0);
    return priceOf(d, settings) - ingCost - (+settings.dish[d.name].other || 0);
  }

  function todayDate(settings) {
    const parts = String((settings && settings.today) || '2026-12-03').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date(2026, 11, 3);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function fmtDateVN(isoDate) {
    const parts = String(isoDate || '').split('-');
    if (parts.length !== 3) return isoDate || '';
    return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
  }

  function fmtMoney(v) {
    return Math.round(v).toLocaleString('vi-VN') + ' đ';
  }

  function fmtNum(v) {
    return Math.round(v).toLocaleString('vi-VN');
  }

  function fmt2(v) {
    return (Math.round(v * 100) / 100).toString().replace('.', ',');
  }

  function fmtUnitMoney(v) {
    if (Math.abs(v) < 100 && Math.abs(v - Math.round(v)) > 0.05) {
      return (Math.round(v * 100) / 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
    }
    return Math.round(v).toLocaleString('vi-VN');
  }

  function fmtQty(v, u) {
    if (u === 'g') return v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' kg' : Math.round(v) + ' g';
    return v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' lít' : Math.round(v) + ' ml';
  }

  function unitWord(u) {
    return u === 'g' ? 'gram' : 'ml';
  }

  /**
   * Chuẩn hóa nhãn tháng về dạng "M/YYYY" từ các định dạng "12/2024", "12-2024", "2024-12", "2024/12".
   */
  function normLabel(s) {
    const text = String(s || '').trim().replace(/^"|"$/g, '');
    let match = text.match(/^(\d{4})\D+(\d{1,2})$/);
    if (match) {
      const y = Number(match[1]);
      const m = Number(match[2]);
      if (m >= 1 && m <= 12) return m + '/' + y;
      return null;
    }
    match = text.match(/^(\d{1,2})\D+(\d{4})$/);
    if (match) {
      const m = Number(match[1]);
      const y = Number(match[2]);
      if (m >= 1 && m <= 12) return m + '/' + y;
      return null;
    }
    return null;
  }

  function buildCsvContent(data) {
    const n = data.history[0].length;
    const lines = [['Tháng', ...DISHES.map(d => d.name), 'Tổng cốc'].join(',')];
    const rowOf = (lab, vals) => [lab, ...vals, vals.reduce((a, b) => a + b, 0)].join(',');
    for (let i = 0; i < n; i++) {
      lines.push(rowOf(labelIdx(i), data.history.map(h => h[i])));
    }
    lines.push(rowOf(labelIdx(n), data.current));
    return '\ufeff' + lines.join('\n');
  }

  function importCsvText(csvText, data) {
    const n = data.history[0].length;
    let ok = 0;
    let skipped = 0;
    const lines = String(csvText || '')
      .replace(/^\ufeff/, '')
      .split(/\r?\n/)
      .filter(l => l.trim())
      .slice(1);

    lines.forEach(line => {
      const cells = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const lab = normLabel(cells[0]);
      const vals = cells.slice(1, 1 + DISHES.length).map(v => Number(v));
      if (!lab || vals.length < DISHES.length || vals.some(v => !Number.isFinite(v) || v < 0)) {
        skipped++;
        return;
      }
      const cleanVals = vals.map(v => Math.max(0, Math.round(v)));
      if (lab === labelIdx(n)) {
        data.current = cleanVals;
        ok++;
        return;
      }
      for (let i = 0; i < n; i++) {
        if (labelIdx(i) === lab) {
          DISHES.forEach((_, k) => {
            data.history[k][i] = cleanVals[k];
          });
          ok++;
          return;
        }
      }
      skipped++;
    });

    return { ok, skipped };
  }

  const exported = {
    START,
    DISHES,
    ING_UNIT,
    ING_NAMES,
    ING_DEF,
    SET_KEY,
    DATA_KEY,
    loadStorage,
    saveStorage,
    monthIdx,
    labelIdx,
    inSeason,
    createDefaultSettings,
    normalizeSettings,
    genHistory,
    createDefaultData,
    normalizeData,
    getDishRates,
    priceOf,
    isFresh,
    ingUnitPrice,
    contribOf,
    todayDate,
    fmtDateVN,
    fmtMoney,
    fmtNum,
    fmt2,
    fmtUnitMoney,
    fmtQty,
    unitWord,
    normLabel,
    buildCsvContent,
    importCsvText
  };

  global.CheData = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
