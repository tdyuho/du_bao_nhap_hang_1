(function (global) {
  'use strict';

  const Data = global.CheData;
  const Forecast = global.CheForecast;
  const Alerts = global.CheAlerts;

  const $ = id => document.getElementById(id);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showNotice(elId, message, kind) {
    const el = $(elId);
    if (!el) return;
    el.textContent = message;
    el.className = 'inline-notice' + (kind ? ' ' + kind : '');
    el.hidden = false;
  }

  function hideNotice(elId) {
    const el = $(elId);
    if (!el) return;
    el.hidden = true;
    el.textContent = '';
  }

  function showToast(message, kind) {
    const area = $('toastArea');
    if (!area) return;
    const item = document.createElement('div');
    item.className = 'inline-notice' + (kind ? ' ' + kind : '');
    item.textContent = message;
    area.innerHTML = '';
    area.appendChild(item);
    window.clearTimeout(area._timer);
    area._timer = window.setTimeout(() => {
      if (area.contains(item)) area.removeChild(item);
    }, 5000);
  }

  function renderTopStatus(state) {
    const n = state.data.history[0].length;
    const status = $('topStatus');
    if (status) {
      status.textContent = `Hôm nay: ${Data.fmtDateVN(state.settings.today)} · Tháng đang bán: ${Data.labelIdx(n)}`;
    }
  }

  function renderDishGrid(state, onSelectDish) {
    $('dishGrid').innerHTML = Data.DISHES.map((d, k) =>
      `<button type="button" class="dish-btn ${k === state.selectedDish ? 'sel' : ''}" data-k="${k}">${esc(d.name)}<small>Mùa bán: ${esc(d.season)} · ${Data.fmtMoney(Data.priceOf(d, state.settings))}</small></button>`
    ).join('');
    document.querySelectorAll('#dishGrid .dish-btn').forEach(b => {
      b.onclick = () => onSelectDish(+b.dataset.k);
    });
  }

  function renderCart(state, onRemoveItem) {
    const el = $('cart');
    if (!state.cart.length) {
      el.innerHTML = 'Chưa có món nào.';
      $('cartTotal').textContent = 'Tổng: 0 đ';
      return;
    }
    let total = 0;
    el.innerHTML = state.cart.map((it, i) => {
      const s = it.qty * Data.priceOf(Data.DISHES[it.k], state.settings);
      total += s;
      return `<div class="row" style="justify-content:space-between;margin-top:6px"><span>${esc(Data.DISHES[it.k].name)} × ${it.qty} cốc</span><span>${Data.fmtMoney(s)} <button type="button" class="button button-sm" data-i="${i}">Xóa</button></span></div>`;
    }).join('');
    el.querySelectorAll('button[data-i]').forEach(b => {
      b.onclick = () => onRemoveItem(+b.dataset.i);
    });
    $('cartTotal').textContent = 'Tổng: ' + Data.fmtMoney(total);
  }

  function renderMonthTable(state) {
    const n = state.data.history[0].length;
    const cur = state.data.current;
    const total = cur.reduce((a, b) => a + b, 0);
    $('monthTitle').textContent = 'Số cốc đã bán trong tháng ' + Data.labelIdx(n);
    $('monthTable').innerHTML = '<table class="wp"><tr><th>Số cốc</th>' +
      Data.DISHES.map(d => `<th>${esc(d.short)}</th>`).join('') + '<th>Tổng</th></tr>' +
      '<tr><td>Đã bán</td>' + cur.map(v => `<td>${Data.fmtNum(v)}</td>`).join('') +
      `<td><b>${Data.fmtNum(total)}</b></td></tr></table>`;

    const outSel = $('outDish');
    const prevVal = outSel.value;
    outSel.innerHTML = Data.DISHES.map((d, k) => `<option value="${k}">${esc(d.name)}</option>`).join('');
    if (prevVal !== '' && Number(prevVal) < Data.DISHES.length) outSel.value = prevVal;
  }

  function renderEvents(state) {
    const n = state.data.history[0].length;
    const list = state.data.events.filter(e => e.m === n).slice().reverse();
    $('eventLog').innerHTML = list.length
      ? '<table class="wp"><tr><th>Giờ</th><th>Món</th><th>Ghi nhận</th></tr>' + list.map(e => {
          const dt = new Date(e.t);
          const dateStr = dt.toLocaleDateString('vi-VN');
          const timeStr = dt.toLocaleTimeString('vi-VN');
          const detail = e.type === 'sale'
            ? 'Bán ' + Data.fmtNum(e.qty) + ' cốc'
            : '<span class="tag short">Hết hàng</span>';
          return `<tr><td>${esc(timeStr)} (${esc(dateStr)})</td><td>${esc(Data.DISHES[e.k].name)}</td><td>${detail}</td></tr>`;
        }).join('') + '</table>'
      : '<div class="note">Chưa có ghi nhận nào trong tháng này.</div>';
  }

  function renderHistory(state) {
    const n = state.data.history[0].length;
    let html = '<table class="wp"><tr><th>Tháng</th>' +
      Data.DISHES.map(d => `<th>${esc(d.short)}</th>`).join('') + '<th>Tổng cốc</th></tr>';
    for (let i = 0; i < n; i++) {
      const row = state.data.history.map(h => h[i]);
      const tot = row.reduce((a, b) => a + b, 0);
      const hol = [1, 2, 8, 9].includes(Data.monthIdx(i));
      html += `<tr class="${hol ? 'hol' : ''}"><td>${Data.labelIdx(i)}</td>` +
        row.map(v => `<td>${Data.fmtNum(v)}</td>`).join('') + `<td><b>${Data.fmtNum(tot)}</b></td></tr>`;
    }
    const ct = state.data.current.reduce((a, b) => a + b, 0);
    html += `<tr class="chosen"><td>${Data.labelIdx(n)} (đang bán)</td>` +
      state.data.current.map(v => `<td>${Data.fmtNum(v)}</td>`).join('') +
      `<td><b>${Data.fmtNum(ct)}</b></td></tr></table>`;
    $('histTable').innerHTML = html;
  }

  function renderRank(state) {
    const n = state.data.history[0].length;
    const rows = Data.DISHES.map((d, k) => ({
      n: d.name,
      s: d.season,
      f: state.models[k].fc
    })).sort((a, b) => b.f[0] - a.f[0]);

    $('rankTable').innerHTML = '<table class="wp"><tr><th>Món</th><th>Mùa bán</th>' +
      [0, 1, 2].map(j => `<th>${Data.labelIdx(n + j)}</th>`).join('') + '</tr>' +
      rows.map(r => `<tr><td>${esc(r.n)}</td><td>${esc(r.s)}</td>` +
        r.f.map((v, j) => j === 0 ? `<td><b>${Data.fmtNum(v)}</b></td>` : `<td>${Data.fmtNum(v)}</td>`).join('') + '</tr>').join('') +
      '</table>';
  }

  function renderBacktest(state) {
    $('btTable').innerHTML = '<table class="wp"><tr><th>Món</th><th>Sai lệch của mô hình</th><th>Sai lệch "cùng tháng năm trước"</th><th>Cách nào sát hơn</th></tr>' +
      Data.DISHES.map((d, k) => {
        const b = state.models[k].bt;
        const better = b.modelMAE <= b.baseMAE;
        return `<tr><td>${esc(d.name)}</td><td>${Data.fmt2(b.modelMAE)} cốc</td><td>${Data.fmt2(b.baseMAE)} cốc</td><td>${better ? '<span class="tag up">Mô hình</span>' : '<span class="tag waste">Cùng tháng năm trước</span>'}</td></tr>`;
      }).join('') + '</table><div class="note">Chỉ có 6 tháng để so sánh, nên kết luận cho từng món còn yếu.</div>';
  }

  function renderCalc(state, k) {
    const n = state.data.history[0].length;
    const d = Data.DISHES[k];
    const M = state.models[k];
    const x = Forecast.feat(n + 1, d);
    const b = M.beta;
    const terms = b.map((bb, i) => bb * x[i]);
    const total = terms.reduce((s, v) => s + v, 0);

    $('calcTable').innerHTML = '<table class="wp"><tr>' +
      Forecast.FEAT_NAMES.map(nm => `<th>${esc(nm)}</th>`).join('') +
      '<th>Tổng (logarit)</th><th>Dự báo</th></tr><tr>' +
      terms.map(v => `<td>${Data.fmt2(v)}</td>`).join('') +
      `<td>${Data.fmt2(total)}</td><td><b>${Data.fmtNum(M.fc[0])}</b></td></tr></table>`;

    $('formulaBox').textContent = `ln(số cốc) = a + b·t + c·sin(2πm/12) + d·cos(2πm/12) + e·[Tết] + f·[Valentine] + g·[lễ 8, 9] + h·[trong mùa]

Số cốc = e^(ln số cốc), làm tròn, không âm.
t = số thứ tự tháng (tháng đầu tiên = 1), m = tháng dương lịch.

Hệ số của ${d.name}: ${b.map((v, i) => Forecast.FEAT_NAMES[i].split('·')[0] + ' = ' + Data.fmt2(v)).join(', ')}

Kiểm tra trên 6 tháng gần nhất (học lại trước mỗi tháng):
  Sai lệch của mô hình: ${Data.fmt2(M.bt.modelMAE)} cốc
  Sai lệch của "cùng tháng năm trước": ${Data.fmt2(M.bt.baseMAE)} cốc
Dao động dự báo (σ) = ${Data.fmt2(M.bt.relRMSE)} × dự báo, dựa trên sai số thử ở trên.`;
  }

  function drawChart(actual, fc) {
    const cv = $('chart');
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth;
    const H = 240;
    if (W <= 0) return;
    cv.width = W * dpr;
    cv.height = H * dpr;

    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    const all = [...actual, ...fc];
    const max = Math.max(...all, 1) * 1.15;
    const padL = 42;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const n = all.length;
    const x = i => padL + (W - padL - padR) * i / Math.max(1, n - 1);
    const y = v => H - padB - (H - padT - padB) * v / max;

    // Lưới ngang và trục
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1;
    g.fillStyle = '#646970';
    g.font = '11px sans-serif';
    g.textAlign = 'right';
    const rawStep = max / 4;
    const step = Math.max(10, Math.ceil(rawStep / 50) * 50);
    for (let v = 0; v <= max; v += step) {
      const yy = y(v);
      g.beginPath();
      g.moveTo(padL, yy);
      g.lineTo(W - padR, yy);
      g.stroke();
      g.fillText(Math.round(v), padL - 6, yy + 3);
    }

    g.strokeStyle = '#8c8f94';
    g.beginPath();
    g.moveTo(padL, padT);
    g.lineTo(padL, H - padB);
    g.lineTo(W - padR, H - padB);
    g.stroke();

    // Vạch phân cách thực tế và dự báo
    const splitX = x(actual.length - 1);
    g.save();
    g.setLineDash([3, 3]);
    g.strokeStyle = '#a7aaad';
    g.beginPath();
    g.moveTo(splitX, padT);
    g.lineTo(splitX, H - padB);
    g.stroke();
    g.restore();

    // Đường thực tế (xanh)
    g.strokeStyle = '#2271b1';
    g.lineWidth = 2;
    g.beginPath();
    actual.forEach((v, i) => (i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))));
    g.stroke();

    // Đường dự báo (đỏ nét đứt)
    g.setLineDash([6, 4]);
    g.strokeStyle = '#d63638';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x(actual.length - 1), y(actual[actual.length - 1]));
    fc.forEach((v, j) => g.lineTo(x(actual.length + j), y(v)));
    g.stroke();
    g.setLineDash([]);

    // Điểm đầu cuối dự báo
    g.fillStyle = '#d63638';
    fc.forEach((v, j) => {
      const px = x(actual.length + j);
      const py = y(v);
      g.beginPath();
      g.arc(px, py, 3, 0, Math.PI * 2);
      g.fill();
    });

    // Nhãn trục X
    g.fillStyle = '#646970';
    g.textAlign = 'center';
    all.forEach((_, i) => {
      if (i % 6 === 0 || i === n - 1) {
        g.fillText(Data.labelIdx(i), x(i), H - 12);
      }
    });
  }

  function renderDishSelect() {
    const sel = $('dishSelect');
    const prev = sel.value;
    sel.innerHTML = Data.DISHES.map((d, k) => `<option value="${k}">${esc(d.name)}</option>`).join('');
    sel.value = prev !== '' && Number(prev) < Data.DISHES.length ? prev : '0';
  }

  function renderForecastDetail(state) {
    const k = +$('dishSelect').value || 0;
    const M = state.models[k];
    $('kMae').textContent = Data.fmt2(M.bt.modelMAE) + ' cốc';
    $('kBase').textContent = Data.fmt2(M.bt.baseMAE) + ' cốc';
    $('kF1').textContent = Data.fmtNum(M.fc[0]) + ' cốc';
    renderCalc(state, k);
    drawChart(state.data.history[k], M.fc);
  }

  function renderForecastDetailIfOpen(state) {
    if ($('detForecast').open) renderForecastDetail(state);
  }

  function renderDecision(state) {
    const P = state.plan;
    const rows = P.map(p => {
      const pct = p.mu > 0 ? Math.round((p.qM / p.mu - 1) * 100) : 0;
      const advice = p.more
        ? '<span class="tag short">Nhập nhiều hơn nhu cầu</span>'
        : '<span class="tag waste">Nhập ít hơn nhu cầu</span>';
      const w = Data.unitWord(p.unit);
      const reason = p.more
        ? `1 ${w} thiếu mất ${Data.fmtUnitMoney(p.Cu)} đ, còn 1 ${w} dư chỉ tốn ${Data.fmtUnitMoney(p.Co)} đ. Vì thiếu tốn hơn nên nhập đệm thêm.`
        : `1 ${w} dư tốn ${Data.fmtUnitMoney(p.Co)} đ, còn 1 ${w} thiếu chỉ mất ${Data.fmtUnitMoney(p.Cu)} đ. Vì dư tốn hơn nên nhập sát và ít hơn nhu cầu.`;
      const how = p.fresh
        ? `Mua mỗi ${p.c} ngày, khoảng ${Data.fmt2(p.np)} lần/tháng, mỗi lần ${Data.fmtQty(p.qC, p.unit)}`
        : 'Hàng khô: mua 1 lần/tháng';

      return `<tr>
        <td>${esc(p.n)}</td>
        <td>${Data.fmtQty(p.mu, p.unit)}</td>
        <td><b>${Data.fmtQty(p.qM, p.unit)}</b></td>
        <td>${pct > 0 ? '+' : ''}${pct}%</td>
        <td>${Data.fmtMoney(p.over)}</td>
        <td>${Data.fmtMoney(p.under)}</td>
        <td>${advice}</td>
        <td class="wrap">${esc(how)}</td>
        <td class="wrap">${esc(reason)}</td>
      </tr>`;
    }).join('');

    const formulaRow = `<tr class="frow">
      <td>Tên nguyên liệu</td>
      <td>μ = Σ(dự báo × định mức)</td>
      <td>Qm = Qc × (30 / c)</td>
      <td>(Qm / μ − 1) × 100%</td>
      <td>Co × E[(Qc − D)+] × np</td>
      <td>Cu × E[(D − Qc)+] × np</td>
      <td>Qm &gt; μ (Cu &gt; Co)</td>
      <td>Theo hạn dùng c ngày</td>
      <td>So sánh Cu và Co thực tế</td>
    </tr>`;

    $('decisionTable').innerHTML = '<table class="wp">' +
      '<tr><th>Nguyên liệu</th><th>Nhu cầu tháng</th><th>Nên nhập tháng</th><th>So với nhu cầu</th>' +
      '<th>Tiền bỏ đi nếu nhập dư (kỳ vọng)</th><th>Lợi nhuận mất nếu thiếu (kỳ vọng)</th>' +
      '<th>Nhập nhiều hay ít</th><th class="wrap">Cách mua</th><th class="wrap">Lý do</th></tr>' +
      formulaRow + rows + '</table>';

    const to = P.reduce((s, p) => s + p.over, 0);
    const tu = P.reduce((s, p) => s + p.under, 0);
    $('decisionNote').innerHTML = `Tổng tiền bỏ đi kỳ vọng nếu nhập dư: <b>${Data.fmtMoney(to)}</b>. Tổng lợi nhuận mất kỳ vọng nếu thiếu: <b>${Data.fmtMoney(tu)}</b>. Đây là ước tính, phụ thuộc vào giá, định mức và chi phí khác trong mục Thiết lập.`;

    $('calcDecision').innerHTML = '<table class="wp">' +
      '<tr><th>Nguyên liệu</th><th>μ tháng</th><th>σ tháng</th><th>Số ngày mỗi lần</th><th>μ mỗi lần</th><th>σ mỗi lần</th><th>Co (đ/đv)</th><th>Cu (đ/đv)</th><th>Z</th><th>Nhập mỗi lần</th><th>Nhập cả tháng</th></tr>' +
      P.map(p => `<tr>
        <td>${esc(p.n)}</td>
        <td>${Data.fmtQty(p.mu, p.unit)}</td>
        <td>${Data.fmtQty(p.sdM, p.unit)}</td>
        <td>${p.c}</td>
        <td>${Data.fmtQty(p.muC, p.unit)}</td>
        <td>${Data.fmtQty(p.sdC, p.unit)}</td>
        <td>${Data.fmtUnitMoney(p.Co)}</td>
        <td>${Data.fmtUnitMoney(p.Cu)}</td>
        <td>${Data.fmt2(p.z)}</td>
        <td>${Data.fmtQty(p.qC, p.unit)}</td>
        <td><b>${Data.fmtQty(p.qM, p.unit)}</b></td>
      </tr>`).join('') + '</table>';
  }

  function renderIngredients(state) {
    const P = state.plan.slice().sort((a, b) => b.qM - a.qM);
    $('ingTable').innerHTML = '<table class="wp">' +
      '<tr><th>Nguyên liệu</th><th>Nên nhập tháng</th><th>Tồn còn dùng được</th><th>Cần mua thêm</th><th class="wrap">Cách mua</th></tr>' +
      P.map(p => {
        const have = +state.settings.stock[p.n] || 0;
        const buy = Math.max(0, p.qM - have);
        const how = p.fresh ? `Mỗi ${p.c} ngày, ${Data.fmtQty(p.qC, p.unit)}` : '1 lần/tháng';
        return `<tr>
          <td>${esc(p.n)}</td>
          <td>${Data.fmtQty(p.qM, p.unit)}</td>
          <td><input type="number" class="num stock" min="0" step="10" value="${have}" data-n="${esc(p.n)}"> ${esc(p.unit)}</td>
          <td><b>${Data.fmtQty(buy, p.unit)}</b></td>
          <td class="wrap">${esc(how)}</td>
        </tr>`;
      }).join('') + '</table>';
  }

  function renderAlerts(state) {
    const list = Alerts.getAlerts(state.data, state.models, state.settings);
    $('alerts').innerHTML = list.map(a =>
      `<div class="acard" style="border-top-color:${Alerts.LVL_COLOR[a.lvl]}"><span class="badge" style="background:${Alerts.LVL_COLOR[a.lvl]}">${esc(Alerts.LVL_LABEL[a.lvl])}</span><p>${esc(a.text)}</p></div>`
    ).join('');
  }

  function renderSettings(state) {
    $('setGeneral').innerHTML = `<div class="row" style="margin-top:0">
      <label>Ngày hôm nay: <input type="date" id="setToday" class="txt" value="${esc(state.settings.today)}"></label>
      <label>Chi phí giữ hàng khô (% giá mỗi tháng): <input type="number" id="setHold" class="num" min="0" max="100" value="${state.settings.holdRate}"></label>
    </div><div class="note">Ngày hôm nay hiển thị theo định dạng dd/mm/yyyy (${Data.fmtDateVN(state.settings.today)}) và dùng để đếm ngày đến các dịp lễ.</div>`;

    $('setDish').innerHTML = '<table class="wp"><tr><th>Món</th><th>Giá bán (đ)</th><th>Chi phí khác mỗi cốc (đ)</th><th>Lợi nhuận mỗi cốc (đ)</th></tr>' +
      Data.DISHES.map((d, k) => `<tr>
        <td>${esc(d.name)}</td>
        <td><input type="number" class="num" min="0" step="1000" data-dish="${esc(d.name)}" data-f="price" value="${Data.priceOf(d, state.settings)}"></td>
        <td><input type="number" class="num" min="0" step="500" data-dish="${esc(d.name)}" data-f="other" value="${state.settings.dish[d.name].other}"></td>
        <td><b>${Data.fmtNum(Data.contribOf(k, state.settings))}</b></td>
      </tr>`).join('') + '</table>';

    $('setRates').innerHTML = '<table class="wp"><tr><th>Món</th><th class="wrap">Định mức nguyên liệu cho mỗi cốc</th></tr>' +
      Data.DISHES.map(d => {
        const rates = Data.getDishRates(d, state.settings);
        const items = rates.map(([ingName, qty, unit]) =>
          `<label class="rate-item"><span>${esc(ingName)}</span><input type="number" class="num-sm" min="0" step="5" data-rate-dish="${esc(d.name)}" data-rate-ing="${esc(ingName)}" value="${qty}"><span>${esc(unit)}</span></label>`
        ).join('');
        return `<tr><td>${esc(d.name)}</td><td class="wrap"><div class="rate-row">${items}</div></td></tr>`;
      }).join('') + '</table>';

    $('setIng').innerHTML = '<table class="wp"><tr><th>Nguyên liệu</th><th>Giá (đ/kg hoặc đ/lít)</th><th>Hạn dùng (ngày)</th><th>Loại</th><th class="wrap">Nơi mua</th></tr>' +
      Data.ING_NAMES.map(n => `<tr>
        <td>${esc(n)}</td>
        <td><input type="number" class="num" min="0" step="1000" data-ing="${esc(n)}" data-f="price" value="${state.settings.ing[n].price}"></td>
        <td><input type="number" class="num" min="1" step="1" data-ing="${esc(n)}" data-f="shelf" value="${state.settings.ing[n].shelf}"></td>
        <td>${Data.isFresh(n, state.settings) ? 'Tươi' : 'Khô'}</td>
        <td class="wrap"><input type="text" class="txt" data-ing="${esc(n)}" data-f="buy" value="${esc(state.settings.ing[n].buy || '')}" placeholder="Ghi tên nơi mua"></td>
      </tr>`).join('') + '</table>';
  }

  global.CheUI = {
    $,
    showNotice,
    hideNotice,
    showToast,
    renderTopStatus,
    renderDishGrid,
    renderCart,
    renderMonthTable,
    renderEvents,
    renderHistory,
    renderRank,
    renderBacktest,
    renderDishSelect,
    renderForecastDetail,
    renderForecastDetailIfOpen,
    renderDecision,
    renderIngredients,
    renderAlerts,
    renderSettings,
    drawChart
  };
})(window);
