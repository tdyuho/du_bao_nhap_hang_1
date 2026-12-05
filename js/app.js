(function () {
  'use strict';

  const Data = window.CheData;
  const Forecast = window.CheForecast;
  const Inventory = window.CheInventory;
  const UI = window.CheUI;
  const $ = UI.$;

  const state = {
    settings: Data.normalizeSettings(Data.loadStorage(Data.SET_KEY)),
    data: Data.normalizeData(Data.loadStorage(Data.DATA_KEY)),
    selectedDish: 0,
    qtyCur: 1,
    cart: [],
    models: [],
    plan: []
  };

  function recompute() {
    state.models = Forecast.computeAllModels(state.data);
    state.plan = Inventory.computeIngPlan(state.models, state.settings);
  }

  function saveSettings() {
    Data.saveStorage(Data.SET_KEY, state.settings);
  }

  function saveData() {
    Data.saveStorage(Data.DATA_KEY, state.data);
  }

  function renderAll() {
    recompute();
    UI.renderTopStatus(state);
    bindDishSelection();
    bindCart();
    UI.renderMonthTable(state);
    UI.renderEvents(state);
    UI.renderHistory(state);
    UI.renderRank(state);
    UI.renderBacktest(state);
    UI.renderDishSelect();
    UI.renderForecastDetailIfOpen(state);
    UI.renderDecision(state);
    UI.renderIngredients(state);
    UI.renderAlerts(state);
    UI.renderSettings(state);
  }

  function bindDishSelection() {
    UI.renderDishGrid(state, k => {
      state.selectedDish = k;
      bindDishSelection();
    });
  }

  function bindCart() {
    UI.renderCart(state, idx => {
      state.cart.splice(idx, 1);
      bindCart();
    });
  }

  // Sự kiện chọn số lượng và thêm vào đơn
  $('minus').onclick = () => {
    state.qtyCur = Math.max(1, state.qtyCur - 1);
    $('qty').value = state.qtyCur;
  };

  $('plus').onclick = () => {
    state.qtyCur += 1;
    $('qty').value = state.qtyCur;
  };

  $('qty').oninput = e => {
    state.qtyCur = Math.max(1, parseInt(e.target.value, 10) || 1);
  };

  $('addItem').onclick = () => {
    const qty = Math.max(1, parseInt($('qty').value, 10) || 1);
    state.qtyCur = qty;
    const existing = state.cart.find(it => it.k === state.selectedDish);
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ k: state.selectedDish, qty });
    }
    UI.hideNotice('payNotice');
    bindCart();
  };

  // Thanh toán (không dùng alert)
  $('pay').onclick = () => {
    if (!state.cart.length) {
      UI.showNotice('payNotice', 'Đơn hiện tại đang trống. Vui lòng chọn món và thêm vào đơn trước khi thanh toán.', 'warn');
      return;
    }
    const n = state.data.history[0].length;
    const now = new Date().toISOString();
    let totalCups = 0;
    state.cart.forEach(it => {
      state.data.current[it.k] += it.qty;
      totalCups += it.qty;
      state.data.events.push({ t: now, m: n, k: it.k, type: 'sale', qty: it.qty });
    });
    state.cart.length = 0;
    saveData();
    renderAll();
    const msg = `Đã thanh toán ${Data.fmtNum(totalCups)} cốc và ghi vào tháng ${Data.labelIdx(n)}.`;
    UI.showNotice('payNotice', msg, 'success');
    UI.showToast(msg, 'success');
  };

  // Ghi hết hàng
  $('outBtn').onclick = () => {
    const k = +$('outDish').value;
    const n = state.data.history[0].length;
    state.data.events.push({ t: new Date().toISOString(), m: n, k, type: 'out', qty: 0 });
    saveData();
    renderAll();
    UI.showToast(`Đã ghi nhận hết hàng: ${Data.DISHES[k].name}.`, 'warn');
  };

  // Chốt tháng (dùng hộp xác nhận trong trang thay cho confirm)
  $('closeMonth').onclick = () => {
    const n = state.data.history[0].length;
    const total = state.data.current.reduce((a, b) => a + b, 0);
    const msg = total === 0
      ? `Tháng ${Data.labelIdx(n)} chưa ghi nhận cốc nào. Bạn vẫn muốn chốt tháng và chuyển sang tháng ${Data.labelIdx(n + 1)}?`
      : `Chốt tháng ${Data.labelIdx(n)} (${Data.fmtNum(total)} cốc) và chuyển sang tháng ${Data.labelIdx(n + 1)}?`;
    $('closeMonthMsg').textContent = msg;
    $('closeMonthConfirm').hidden = false;
  };

  $('confirmCloseNo').onclick = () => {
    $('closeMonthConfirm').hidden = true;
  };

  $('confirmCloseYes').onclick = () => {
    const n = state.data.history[0].length;
    state.data.history.forEach((arr, k) => arr.push(state.data.current[k]));
    state.data.current = Data.DISHES.map(() => 0);
    state.cart.length = 0;
    $('closeMonthConfirm').hidden = true;
    saveData();
    renderAll();
    UI.showToast(`Đã chốt tháng ${Data.labelIdx(n)} và cập nhật dự báo cho tháng ${Data.labelIdx(n + 1)}.`, 'success');
  };

  // Xuất / Nhập CSV
  $('exportCsv').onclick = () => {
    const csv = Data.buildCsvContent(state.data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'so_coc_che.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    UI.showNotice('csvNotice', 'Đã xuất tệp so_coc_che.csv (UTF-8 có BOM).', 'success');
  };

  $('importCsv').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = Data.importCsvText(reader.result, state.data);
      saveData();
      renderAll();
      const msg = `Đã nhập ${res.ok} dòng hợp lệ. Bỏ qua ${res.skipped} dòng không hợp lệ hoặc ngoài phạm vi dữ liệu.`;
      UI.showNotice('csvNotice', msg, res.ok > 0 ? 'success' : 'warn');
      UI.showToast(msg, res.ok > 0 ? 'success' : 'warn');
    };
    reader.readAsText(f);
  };

  // Dự báo chi tiết & biểu đồ
  $('detForecast').addEventListener('toggle', e => {
    if (e.target.open) UI.renderForecastDetail(state);
  });

  $('dishSelect').onchange = () => {
    if ($('detForecast').open) UI.renderForecastDetail(state);
  };

  window.addEventListener('resize', () => {
    if ($('detForecast').open) UI.renderForecastDetail(state);
  });

  // Cập nhật tồn kho ở Menu 5
  $('ingTable').addEventListener('change', e => {
    if (e.target.classList.contains('stock')) {
      state.settings.stock[e.target.dataset.n] = Math.max(0, +e.target.value || 0);
      saveSettings();
      UI.renderIngredients(state);
    }
  });

  // Thiết lập ở Menu 6
  $('t6').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'setToday') {
      if (t.value) state.settings.today = t.value;
    } else if (t.id === 'setHold') {
      state.settings.holdRate = Math.max(0, +t.value || 0);
    } else if (t.dataset.dish) {
      state.settings.dish[t.dataset.dish][t.dataset.f] = Math.max(0, +t.value || 0);
    } else if (t.dataset.rateDish && t.dataset.rateIng) {
      if (!state.settings.rates[t.dataset.rateDish]) state.settings.rates[t.dataset.rateDish] = {};
      state.settings.rates[t.dataset.rateDish][t.dataset.rateIng] = Math.max(0, +t.value || 0);
    } else if (t.dataset.ing) {
      if (t.dataset.f === 'buy') {
        state.settings.ing[t.dataset.ing].buy = t.value;
      } else if (t.dataset.f === 'shelf') {
        state.settings.ing[t.dataset.ing].shelf = Math.max(1, Math.round(+t.value || 1));
      } else {
        state.settings.ing[t.dataset.ing][t.dataset.f] = Math.max(0, +t.value || 0);
      }
    } else {
      return;
    }
    saveSettings();
    renderAll();
  });

  // Khôi phục dữ liệu mẫu
  $('resetSampleBtn').onclick = () => {
    $('resetConfirm').hidden = false;
  };
  $('confirmResetNo').onclick = () => {
    $('resetConfirm').hidden = true;
  };
  $('confirmResetYes').onclick = () => {
    state.settings = Data.createDefaultSettings();
    state.data = Data.createDefaultData();
    state.cart.length = 0;
    $('resetConfirm').hidden = true;
    saveSettings();
    saveData();
    renderAll();
    UI.showToast('Đã khôi phục dữ liệu mẫu và thiết lập mặc định.', 'success');
  };

  // Ẩn / hiện thanh menu
  const MENU_HIDDEN_KEY = 'che_menu_hidden_v1';
  function applyMenuVisibility(hidden) {
    document.body.classList.toggle('menu-hidden', hidden);
    const btn = $('toggleMenu');
    if (btn) {
      btn.setAttribute('aria-expanded', String(!hidden));
      btn.textContent = hidden ? '☰ Hiện menu' : '☰ Ẩn menu';
    }
    UI.renderForecastDetailIfOpen(state);
  }

  const savedMenuHidden = Data.loadStorage(MENU_HIDDEN_KEY) === true;

  $('toggleMenu').onclick = () => {
    const nextHidden = !document.body.classList.contains('menu-hidden');
    Data.saveStorage(MENU_HIDDEN_KEY, nextHidden);
    applyMenuVisibility(nextHidden);
  };

  // Điều hướng menu
  document.querySelectorAll('#menu button').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('#menu button').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('main.content > section').forEach(s => s.classList.toggle('show', s.id === b.dataset.tab));
      window.scrollTo(0, 0);
      renderAll();
    };
  });

  // Khởi tạo
  renderAll();
  applyMenuVisibility(savedMenuHidden);
})();
