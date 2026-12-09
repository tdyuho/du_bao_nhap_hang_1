/**
 * Bộ điều khiển giao diện, trực quan hóa 2D heatmap, đồ thị hội tụ
 * và cơ chế chuyển đổi qua lại SCA / BOA / So sánh qua menu đứng bên phải.
 */
(function (global) {
  'use strict';

  const { Benchmarks, Algorithms } = global;

  const state = {
    mode: 'sca', // 'sca' | 'boa' | 'compare'
    running: false,
    timerId: null,
    optimizer: null,
    cmpSca: null,
    cmpBoa: null,
    heatmapCache: {}
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    body: document.body,
    algoBadge: $('algoBadge'),
    algoHeading: $('algoHeading'),
    algoSubheading: $('algoSubheading'),
    statusText: $('statusText'),
    iterText: $('iterText'),
    bestFitnessText: $('bestFitnessText'),

    benchmarkSelect: $('benchmarkSelect'),
    popSizeInput: $('popSizeInput'),
    maxIterInput: $('maxIterInput'),
    dimInput: $('dimInput'),
    seedInput: $('seedInput'),
    speedRange: $('speedRange'),
    speedValue: $('speedValue'),

    scaParamsGroup: $('scaParamsGroup'),
    boaParamsGroup: $('boaParamsGroup'),
    scaAInput: $('scaAInput'),
    scaLiveParam: $('scaLiveParam'),
    boaCInput: $('boaCInput'),
    boaAInput: $('boaAInput'),
    boaPInput: $('boaPInput'),
    boaLiveParam: $('boaLiveParam'),

    btnStartPause: $('btnStartPause'),
    btnStep: $('btnStep'),
    btnFastRun: $('btnFastRun'),
    btnReset: $('btnReset'),

    singleView: $('singleView'),
    compareView: $('compareView'),

    spaceCanvas: $('spaceCanvas'),
    convergenceCanvas: $('convergenceCanvas'),
    benchmarkFormulaText: $('benchmarkFormulaText'),
    legendAgentText: $('legendAgentText'),
    dimNotice: $('dimNotice'),
    dimNoticeVal: $('dimNoticeVal'),
    telemetryPhase: $('telemetryPhase'),
    bestCoordText: $('bestCoordText'),
    logScaleToggle: $('logScaleToggle'),

    algoSummaryText: $('algoSummaryText'),
    algoFormulas: $('algoFormulas'),
    benchmarkDescText: $('benchmarkDescText'),
    algoPseudocode: $('algoPseudocode'),
    agentCountLabel: $('agentCountLabel'),
    agentsTableBody: $('agentsTableBody'),

    cmpScaBest: $('cmpScaBest'),
    cmpScaMean: $('cmpScaMean'),
    cmpScaPos: $('cmpScaPos'),
    cmpBoaBest: $('cmpBoaBest'),
    cmpBoaMean: $('cmpBoaMean'),
    cmpBoaPos: $('cmpBoaPos'),
    cmpWinnerText: $('cmpWinnerText'),
    cmpScaCanvas: $('cmpScaCanvas'),
    cmpBoaCanvas: $('cmpBoaCanvas'),
    cmpChartCanvas: $('cmpChartCanvas'),
    cmpLogToggle: $('cmpLogToggle'),

    navItems: document.querySelectorAll('.right-menu .nav-item'),
    tabBtns: document.querySelectorAll('.tab-btn'),
    tabTheory: $('tabTheory'),
    tabPseudocode: $('tabPseudocode'),
    tabAgents: $('tabAgents')
  };

  function formatNumber(num) {
    if (!Number.isFinite(num)) return '—';
    const abs = Math.abs(num);
    if (abs === 0) return '0';
    if (abs < 1e-4 || abs >= 1e5) return num.toExponential(4);
    return num.toFixed(6).replace(/\.?0+$/, '');
  }

  function formatVector(vec, maxShow = 4) {
    if (!vec || !vec.length) return '—';
    const parts = vec.slice(0, maxShow).map((v) => v.toFixed(3));
    if (vec.length > maxShow) parts.push('...');
    return `(${parts.join(', ')})`;
  }

  function getConfig() {
    const benchId = els.benchmarkSelect.value || 'sphere';
    const benchmark = Benchmarks[benchId];
    const popSize = Math.max(5, Math.min(200, Number(els.popSizeInput.value) || 30));
    const maxIter = Math.max(10, Math.min(1000, Number(els.maxIterInput.value) || 100));
    const dim = Math.max(2, Math.min(30, Number(els.dimInput.value) || 2));
    const rawSeed = els.seedInput.value.trim();
    const seed = rawSeed === '' ? Math.floor(Math.random() * 1000000) : Number(rawSeed);

    return {
      benchmark,
      popSize,
      maxIter,
      dim,
      seed,
      scaA: parseFloat(els.scaAInput.value) || 2.0,
      boaC: parseFloat(els.boaCInput.value) || 0.1,
      boaA: parseFloat(els.boaAInput.value) || 0.1,
      boaP: parseFloat(els.boaPInput.value) || 0.8
    };
  }

  /**
   * Tạo bảng màu mượt cho bản đồ địa hình hàm mục tiêu (tối -> sáng xanh/vàng).
   */
  function sampleHeatmapColor(t) {
    // t in [0, 1], 0 = giá trị thấp (tốt), 1 = giá trị cao
    const stops = [
      [11, 25, 48],     // 0.00: xanh đen sâu (đáy tối ưu)
      [22, 78, 128],    // 0.25: xanh dương đậm
      [20, 148, 152],   // 0.50: xanh ngọc
      [212, 185, 68],   // 0.78: vàng ấm
      [252, 238, 168]   // 1.00: vàng sáng
    ];
    const clamped = Math.max(0, Math.min(1, t));
    const scaled = clamped * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const c0 = stops[idx];
    const c1 = stops[idx + 1];
    return [
      Math.round(c0[0] + (c1[0] - c0[0]) * frac),
      Math.round(c0[1] + (c1[1] - c0[1]) * frac),
      Math.round(c0[2] + (c1[2] - c0[2]) * frac)
    ];
  }

  /**
   * Tính và cache ảnh nền 2D heatmap cho hàm benchmark tại (width x height).
   */
  function getHeatmapCanvas(benchmark, width, height) {
    const key = `${benchmark.id}_${width}x${height}`;
    if (state.heatmapCache[key]) {
      return state.heatmapCache[key];
    }

    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const ctx = off.getContext('2d');
    const img = ctx.createImageData(width, height);
    const [lb, ub] = benchmark.bounds;
    const values = new Float32Array(width * height);

    let minVal = Infinity;
    let maxVal = -Infinity;

    for (let py = 0; py < height; py++) {
      const y = ub - (py / (height - 1)) * (ub - lb);
      for (let px = 0; px < width; px++) {
        const x = lb + (px / (width - 1)) * (ub - lb);
        const v = benchmark.fn([x, y]);
        const logV = Math.log1p(Math.max(0, v));
        const idx = py * width + px;
        values[idx] = logV;
        if (logV < minVal) minVal = logV;
        if (logV > maxVal) maxVal = logV;
      }
    }

    const span = maxVal - minVal || 1;
    for (let i = 0; i < values.length; i++) {
      const norm = (values[i] - minVal) / span;
      const [r, g, b] = sampleHeatmapColor(norm);
      const p = i * 4;
      img.data[p] = r;
      img.data[p + 1] = g;
      img.data[p + 2] = b;
      img.data[p + 3] = 255;
    }

    ctx.putImageData(img, 0, 0);

    // Vẽ lưới tọa độ nhẹ
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    const gridSteps = 4;
    for (let i = 1; i < gridSteps; i++) {
      const gx = (width / gridSteps) * i;
      const gy = (height / gridSteps) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }

    state.heatmapCache[key] = off;
    return off;
  }

  function worldToPixel(x, y, lb, ub, width, height) {
    const px = ((x - lb) / (ub - lb)) * width;
    const py = ((ub - y) / (ub - lb)) * height;
    return [px, py];
  }

  /**
   * Vẽ biểu tượng con bướm nhỏ cho BOA hoặc chấm tròn cho SCA.
   */
  function drawAgentMarker(ctx, px, py, algoId, isBest) {
    if (algoId === 'boa') {
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = isBest ? '#ef4444' : '#fbbf24';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      const s = isBest ? 6.5 : 4.6;
      // Hai cánh bướm đối xứng
      ctx.beginPath();
      ctx.ellipse(-s * 0.55, -s * 0.15, s * 0.58, s * 0.38, -0.45, 0, Math.PI * 2);
      ctx.ellipse(s * 0.55, -s * 0.15, s * 0.58, s * 0.38, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.arc(px, py, isBest ? 5.5 : 4.2, 0, Math.PI * 2);
    ctx.fillStyle = isBest ? '#ef4444' : '#38bdf8';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }

  /**
   * Vẽ không gian tìm kiếm 2D + vị trí quần thể + quỹ đạo dịch chuyển.
   */
  function renderSearchSpace(canvas, optimizer, algoId) {
    if (!canvas || !optimizer) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const bg = getHeatmapCanvas(optimizer.benchmark, w, h);
    ctx.drawImage(bg, 0, 0);

    const { lb, ub } = optimizer;

    // Điểm cực tiểu lý thuyết
    const optVal = optimizer.benchmark.id === 'rosenbrock' ? 1 : 0;
    const [ox, oy] = worldToPixel(optVal, optVal, lb, ub, w, h);
    ctx.save();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox - 8, oy);
    ctx.lineTo(ox + 8, oy);
    ctx.moveTo(ox, oy - 8);
    ctx.lineTo(ox, oy + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox, oy, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Đường dịch chuyển bước gần nhất
    ctx.lineWidth = 1;
    ctx.strokeStyle = algoId === 'boa' ? 'rgba(251, 191, 36, 0.45)' : 'rgba(56, 189, 248, 0.45)';
    for (let i = 0; i < optimizer.population.length; i++) {
      const prev = optimizer.prevPopulation[i];
      const curr = optimizer.population[i];
      const [x1, y1] = worldToPixel(prev[0], prev[1], lb, ub, w, h);
      const [x2, y2] = worldToPixel(curr[0], curr[1], lb, ub, w, h);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Vẽ từng cá thể
    for (let i = 0; i < optimizer.population.length; i++) {
      const [px, py] = worldToPixel(optimizer.population[i][0], optimizer.population[i][1], lb, ub, w, h);
      drawAgentMarker(ctx, px, py, algoId, false);
    }

    // Vẽ nghiệm tốt nhất hiện tại (g* / P)
    const [bx, by] = worldToPixel(optimizer.bestPos[0], optimizer.bestPos[1], lb, ub, w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx, h);
    ctx.moveTo(0, by);
    ctx.lineTo(w, by);
    ctx.stroke();
    ctx.restore();
    drawAgentMarker(ctx, bx, by, algoId, true);

    // Nhãn góc biên
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(8, 8, 128, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '11px Consolas, monospace';
    ctx.fillText(`[${lb}, ${ub}]²`, 14, 23);
  }

  /**
   * Vẽ biểu đồ hội tụ cho 1 hoặc nhiều chuỗi dữ liệu.
   */
  function renderConvergenceChart(canvas, seriesList, useLog) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const pad = { top: 20, right: 20, bottom: 32, left: 66 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const transform = (v) => (useLog ? Math.log10(Math.max(v, 1e-16)) : v);

    let maxLen = 1;
    let yMin = Infinity;
    let yMax = -Infinity;

    seriesList.forEach((s) => {
      if (s.data.length > maxLen) maxLen = s.data.length;
      s.data.forEach((val) => {
        const tv = transform(val);
        if (tv < yMin) yMin = tv;
        if (tv > yMax) yMax = tv;
      });
    });

    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      yMin = -2;
      yMax = 2;
    }
    if (Math.abs(yMax - yMin) < 1e-9) {
      yMin -= 1;
      yMax += 1;
    } else {
      const margin = (yMax - yMin) * 0.08;
      yMin -= margin;
      yMax += margin;
    }

    // Lưới ngang & nhãn trục Y
    ctx.font = '11px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
      const frac = i / yTicks;
      const py = pad.top + plotH - frac * plotH;
      const val = yMin + frac * (yMax - yMin);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      const label = useLog ? `1e${val.toFixed(1)}` : formatNumber(val);
      ctx.fillText(label, pad.left - 8, py);
    }

    // Trục X & Y
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    // Nhãn trục X
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xTicks = 5;
    const maxIterIdx = Math.max(1, maxLen - 1);
    for (let i = 0; i <= xTicks; i++) {
      const iterIdx = Math.round((i / xTicks) * maxIterIdx);
      const px = pad.left + (iterIdx / maxIterIdx) * plotW;
      ctx.fillStyle = '#475569';
      ctx.fillText(String(iterIdx), px, pad.top + plotH + 8);
    }

    // Vẽ các đường hội tụ
    seriesList.forEach((s) => {
      if (!s.data.length) return;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width || 2.2;
      if (s.dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i < s.data.length; i++) {
        const px = pad.left + (i / maxIterIdx) * plotW;
        const tv = transform(s.data[i]);
        const py = pad.top + plotH - ((tv - yMin) / (yMax - yMin)) * plotH;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Chú thích nhỏ trên biểu đồ
    let lx = pad.left + 10;
    const ly = pad.top + 8;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '11.5px Segoe UI, sans-serif';
    seriesList.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(lx, ly - 3, 14, 3);
      ctx.fillStyle = '#334155';
      ctx.fillText(s.label, lx + 18, ly);
      lx += ctx.measureText(s.label).width + 34;
    });
  }

  function updateAgentsTable(optimizer) {
    if (!optimizer) return;
    els.agentCountLabel.textContent = String(optimizer.popSize);
    const indexed = optimizer.population.map((pos, idx) => ({
      idx: idx + 1,
      pos,
      fit: optimizer.fitness[idx]
    }));
    indexed.sort((a, b) => a.fit - b.fit);

    const top = indexed.slice(0, 15);
    els.agentsTableBody.innerHTML = top
      .map(
        (item, rank) => `
        <tr class="${rank === 0 ? 'best-row' : ''}">
          <td>#${item.idx}</td>
          <td>${rank + 1}</td>
          <td class="mono">${formatVector(item.pos, 3)}</td>
          <td class="mono">${formatNumber(item.fit)}</td>
        </tr>`
      )
      .join('');
  }

  function updateStatusBadge(modeStatus) {
    els.statusText.classList.remove('status-idle', 'status-running', 'status-paused', 'status-done');
    if (modeStatus === 'running') {
      els.statusText.textContent = 'Đang chạy';
      els.statusText.classList.add('status-running');
      els.btnStartPause.textContent = '⏸ Tạm dừng';
    } else if (modeStatus === 'paused') {
      els.statusText.textContent = 'Tạm dừng';
      els.statusText.classList.add('status-paused');
      els.btnStartPause.textContent = '▶ Tiếp tục';
    } else if (modeStatus === 'done') {
      els.statusText.textContent = 'Hoàn thành';
      els.statusText.classList.add('status-done');
      els.btnStartPause.textContent = '▶ Chạy lại';
    } else {
      els.statusText.textContent = 'Sẵn sàng';
      els.statusText.classList.add('status-idle');
      els.btnStartPause.textContent = '▶ Chạy';
    }
  }

  function refreshUI() {
    const bench = Benchmarks[els.benchmarkSelect.value || 'sphere'];
    els.benchmarkFormulaText.textContent = `${bench.name}: ${bench.formula} • Min lý thuyết = ${bench.optimum} tại ${bench.optimumPointText}`;
    els.benchmarkDescText.textContent = `${bench.name}: ${bench.description}`;

    if (state.mode === 'compare') {
      const sca = state.cmpSca;
      const boa = state.cmpBoa;
      if (!sca || !boa) return;

      els.iterText.textContent = `${sca.iter} / ${sca.maxIter}`;
      const bestBoth = Math.min(sca.bestFitness, boa.bestFitness);
      els.bestFitnessText.textContent = formatNumber(bestBoth);

      els.cmpScaBest.textContent = formatNumber(sca.bestFitness);
      els.cmpScaMean.textContent = formatNumber(sca.meanHistory[sca.meanHistory.length - 1]);
      els.cmpScaPos.textContent = formatVector(sca.bestPos);

      els.cmpBoaBest.textContent = formatNumber(boa.bestFitness);
      els.cmpBoaMean.textContent = formatNumber(boa.meanHistory[boa.meanHistory.length - 1]);
      els.cmpBoaPos.textContent = formatVector(boa.bestPos);

      if (sca.iter === 0) {
        els.cmpWinnerText.textContent = 'Đã khởi tạo cùng quần thể ban đầu. Nhấn "Chạy" hoặc "Chạy hết" để đối chiếu.';
      } else if (Math.abs(sca.bestFitness - boa.bestFitness) < 1e-15) {
        els.cmpWinnerText.textContent = `Hai thuật toán đang hòa nhau (${formatNumber(sca.bestFitness)}).`;
      } else if (sca.bestFitness < boa.bestFitness) {
        els.cmpWinnerText.textContent = `SCA đang dẫn trước (tốt hơn BOA với Best = ${formatNumber(sca.bestFitness)}).`;
      } else {
        els.cmpWinnerText.textContent = `BOA đang dẫn trước (tốt hơn SCA với Best = ${formatNumber(boa.bestFitness)}).`;
      }

      renderSearchSpace(els.cmpScaCanvas, sca, 'sca');
      renderSearchSpace(els.cmpBoaCanvas, boa, 'boa');
      renderConvergenceChart(
        els.cmpChartCanvas,
        [
          { label: 'SCA Best', data: sca.history, color: '#2563eb', width: 2.5 },
          { label: 'BOA Best', data: boa.history, color: '#d97706', width: 2.5 }
        ],
        els.cmpLogToggle.checked
      );
      return;
    }

    const opt = state.optimizer;
    if (!opt) return;

    els.iterText.textContent = `${opt.iter} / ${opt.maxIter}`;
    els.bestFitnessText.textContent = formatNumber(opt.bestFitness);
    els.bestCoordText.textContent = `Tọa độ g*: ${formatVector(opt.bestPos)}`;

    if (opt.dim > 2) {
      els.dimNotice.classList.remove('hidden');
      els.dimNoticeVal.textContent = String(opt.dim);
    } else {
      els.dimNotice.classList.add('hidden');
    }

    if (state.mode === 'sca') {
      const r1 = opt.lastStats.r1 ?? opt.a;
      els.scaLiveParam.textContent = `r₁ hiện tại: ${r1.toFixed(4)}`;
      els.telemetryPhase.textContent =
        opt.iter === 0
          ? 'Chưa chạy vòng lặp nào'
          : `Vòng ${opt.iter}: sin=${opt.lastStats.sineCount} lượt | cos=${opt.lastStats.cosineCount} lượt`;
    } else {
      const avgF = opt.lastStats.avgFragrance ?? 0;
      els.boaLiveParam.textContent = `Mùi hương TB: ${formatNumber(avgF)}`;
      els.telemetryPhase.textContent =
        opt.iter === 0
          ? 'Chưa chạy vòng lặp nào'
          : `Vòng ${opt.iter}: Toàn cục=${opt.lastStats.globalCount} | Cục bộ=${opt.lastStats.localCount}`;
    }

    renderSearchSpace(els.spaceCanvas, opt, state.mode);
    renderConvergenceChart(
      els.convergenceCanvas,
      [
        {
          label: 'Best Fitness',
          data: opt.history,
          color: state.mode === 'boa' ? '#d97706' : '#2563eb',
          width: 2.5
        },
        {
          label: 'Mean Fitness',
          data: opt.meanHistory,
          color: '#64748b',
          width: 1.6,
          dashed: true
        }
      ],
      els.logScaleToggle.checked
    );
    updateAgentsTable(opt);
  }

  function stopSimulation(nextStatus) {
    state.running = false;
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
    updateStatusBadge(nextStatus || 'idle');
  }

  function resetSimulation() {
    stopSimulation('idle');
    const cfg = getConfig();

    if (state.mode === 'compare') {
      state.cmpSca = Algorithms.createOptimizer('sca', cfg);
      state.cmpBoa = Algorithms.createOptimizer('boa', cfg);
    } else {
      state.optimizer = Algorithms.createOptimizer(state.mode, cfg);
    }
    refreshUI();
  }

  function advanceOneStep() {
    if (state.mode === 'compare') {
      const s1 = state.cmpSca.step();
      const s2 = state.cmpBoa.step();
      refreshUI();
      return s1 || s2;
    }
    const stepped = state.optimizer.step();
    refreshUI();
    return stepped;
  }

  function scheduleTick() {
    if (!state.running) return;
    const progressed = advanceOneStep();
    const finished =
      state.mode === 'compare' ? state.cmpSca.isFinished() : state.optimizer.isFinished();

    if (!progressed || finished) {
      stopSimulation('done');
      return;
    }

    const delay = Number(els.speedRange.value) || 60;
    state.timerId = setTimeout(scheduleTick, delay);
  }

  function toggleStartPause() {
    if (state.running) {
      stopSimulation('paused');
      return;
    }

    const isDone =
      state.mode === 'compare'
        ? state.cmpSca && state.cmpSca.isFinished()
        : state.optimizer && state.optimizer.isFinished();

    if (isDone) {
      resetSimulation();
    }

    state.running = true;
    updateStatusBadge('running');
    scheduleTick();
  }

  function runToCompletion() {
    stopSimulation('idle');
    const isDone =
      state.mode === 'compare'
        ? state.cmpSca && state.cmpSca.isFinished()
        : state.optimizer && state.optimizer.isFinished();

    if (isDone) {
      resetSimulation();
    }

    if (state.mode === 'compare') {
      while (!state.cmpSca.isFinished()) {
        state.cmpSca.step();
        state.cmpBoa.step();
      }
    } else {
      while (!state.optimizer.isFinished()) {
        state.optimizer.step();
      }
    }
    refreshUI();
    updateStatusBadge('done');
  }

  /**
   * Chuyển qua lại giữa SCA, BOA (và chế độ So sánh) thông qua menu đứng bên phải.
   */
  function switchMode(newMode) {
    if (!['sca', 'boa', 'compare'].includes(newMode)) return;
    stopSimulation('idle');
    state.mode = newMode;
    els.body.setAttribute('data-algo', newMode);

    els.navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === newMode);
    });

    if (newMode === 'compare') {
      els.singleView.classList.add('hidden');
      els.compareView.classList.remove('hidden');
      els.scaParamsGroup.classList.remove('hidden');
      els.boaParamsGroup.classList.remove('hidden');

      els.algoBadge.textContent = 'VS';
      els.algoHeading.textContent = 'So sánh SCA & BOA';
      els.algoSubheading.textContent = 'Đối chiếu hiệu năng hội tụ trên cùng tập khởi tạo';
    } else {
      els.compareView.classList.add('hidden');
      els.singleView.classList.remove('hidden');

      const meta = Algorithms.ALGORITHM_META[newMode];
      els.algoBadge.textContent = meta.shortName;
      els.algoHeading.textContent = `${meta.fullName} (${meta.shortName})`;
      els.algoSubheading.textContent = `${meta.vnName} • ${meta.author}`;
      els.legendAgentText.textContent = meta.agentLabel;

      els.scaParamsGroup.classList.toggle('hidden', newMode !== 'sca');
      els.boaParamsGroup.classList.toggle('hidden', newMode !== 'boa');

      els.algoSummaryText.textContent = meta.summary;
      els.algoFormulas.innerHTML = meta.formulas.map((line) => `<div>${line}</div>`).join('');
      els.algoPseudocode.textContent = meta.pseudocode.join('\n');
    }

    resetSimulation();
  }

  function switchInfoTab(tabName) {
    els.tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    els.tabTheory.classList.toggle('hidden', tabName !== 'theory');
    els.tabPseudocode.classList.toggle('hidden', tabName !== 'pseudocode');
    els.tabAgents.classList.toggle('hidden', tabName !== 'agents');
  }

  function populateBenchmarks() {
    const keys = Object.keys(Benchmarks);
    els.benchmarkSelect.innerHTML = keys
      .map((k) => {
        const b = Benchmarks[k];
        return `<option value="${b.id}">${b.name} (${b.bounds[0]} .. ${b.bounds[1]})</option>`;
      })
      .join('');
    els.benchmarkSelect.value = 'rastrigin';
  }

  function bindEvents() {
    // Menu đứng ở bên phải
    els.navItems.forEach((btn) => {
      btn.addEventListener('click', () => {
        switchMode(btn.dataset.mode);
      });
    });

    // Tabs lý thuyết / mã giả / bảng cá thể
    els.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchInfoTab(btn.dataset.tab));
    });

    // Nút điều khiển
    els.btnStartPause.addEventListener('click', toggleStartPause);
    els.btnStep.addEventListener('click', () => {
      if (state.running) stopSimulation('paused');
      const progressed = advanceOneStep();
      const finished =
        state.mode === 'compare' ? state.cmpSca.isFinished() : state.optimizer.isFinished();
      updateStatusBadge(!progressed || finished ? 'done' : 'paused');
    });
    els.btnFastRun.addEventListener('click', runToCompletion);
    els.btnReset.addEventListener('click', resetSimulation);

    // Thay đổi cấu hình -> đặt lại mô phỏng
    [
      els.benchmarkSelect,
      els.popSizeInput,
      els.maxIterInput,
      els.dimInput,
      els.seedInput,
      els.scaAInput,
      els.boaCInput,
      els.boaAInput,
      els.boaPInput
    ].forEach((input) => {
      input.addEventListener('change', resetSimulation);
    });

    els.speedRange.addEventListener('input', () => {
      els.speedValue.textContent = `${els.speedRange.value} ms`;
    });

    els.logScaleToggle.addEventListener('change', refreshUI);
    els.cmpLogToggle.addEventListener('change', refreshUI);

    // Phím tắt 1, 2, 3, Space
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === '1') switchMode('sca');
      else if (e.key === '2') switchMode('boa');
      else if (e.key === '3') switchMode('compare');
      else if (e.code === 'Space') {
        e.preventDefault();
        toggleStartPause();
      }
    });
  }

  function init() {
    populateBenchmarks();
    bindEvents();
    switchMode('sca');
  }

  init();
})(window);
