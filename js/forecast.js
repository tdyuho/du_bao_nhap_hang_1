(function (global) {
  'use strict';

  const Data = typeof module !== 'undefined' && module.exports ? require('./data') : global.CheData;
  const MathLib = typeof module !== 'undefined' && module.exports ? require('./math') : global.CheMath;

  const FEAT_NAMES = [
    'a',
    'b·t',
    'c·sin(2πm/12)',
    'd·cos(2πm/12)',
    'e·[Tết]',
    'f·[Valentine]',
    'g·[lễ 8, 9]',
    'h·[trong mùa]'
  ];

  /**
   * Tạo vector đặc trưng cho tháng thứ t (t = 1 ứng với 12/2024).
   */
  function feat(t, d) {
    const m = Data.monthIdx(t - 1);
    const partial = d.months.length < 12;
    return [
      1,
      t,
      Math.sin(2 * Math.PI * m / 12),
      Math.cos(2 * Math.PI * m / 12),
      (m === 1 || m === 2) ? 1 : 0,
      m === 2 ? 1 : 0,
      (m === 8 || m === 9) ? 1 : 0,
      partial && Data.inSeason(d, m) ? 1 : 0
    ];
  }

  /**
   * Học hồi quy log-tuyến tính trên t = 1..n với ridge 1e-4 trên đường chéo XᵀX.
   */
  function fitLog(d, y, n) {
    const p = 8;
    const A = Array.from({ length: p }, () => Array(p).fill(0));
    const b = Array(p).fill(0);
    for (let t = 1; t <= n; t++) {
      const x = feat(t, d);
      const yy = Math.log(Math.max(y[t - 1], 1));
      for (let a = 0; a < p; a++) {
        b[a] += x[a] * yy;
        for (let c = 0; c < p; c++) {
          A[a][c] += x[a] * x[c];
        }
      }
    }
    for (let a = 0; a < p; a++) {
      A[a][a] += 1e-4;
    }
    return MathLib.solve(A, b);
  }

  function toCount(v) {
    return Math.max(0, Math.round(Math.exp(v)));
  }

  /**
   * Kiểm tra ngoài mẫu trên 6 tháng gần nhất (học lại trước mỗi tháng).
   */
  function backtest(k, data) {
    const d = Data.DISHES[k];
    const y = data.history[k];
    const n = y.length;
    const count = Math.min(6, Math.max(1, n - 12));
    let se = 0;
    let sb = 0;
    let rr = 0;
    const rows = [];

    for (let t = n - count + 1; t <= n; t++) {
      const beta = fitLog(d, y, t - 1);
      const p = toCount(MathLib.dot(beta, feat(t, d)));
      const actual = y[t - 1];
      const base = t >= 13 ? y[t - 13] : y[0];
      se += Math.abs(actual - p);
      sb += Math.abs(actual - base);
      rr += Math.pow((actual - p) / Math.max(p, 1), 2);
      rows.push({ t, actual, p, base });
    }

    return {
      rows,
      modelMAE: se / rows.length,
      baseMAE: sb / rows.length,
      relRMSE: Math.max(0.08, Math.sqrt(rr / rows.length))
    };
  }

  /**
   * Tính mô hình dự báo cho toàn bộ 7 món.
   */
  function computeAllModels(data) {
    return Data.DISHES.map((d, k) => {
      const y = data.history[k];
      const n = y.length;
      const bt = backtest(k, data);
      const beta = fitLog(d, y, n);
      let inS = 0;
      for (let t = 1; t <= n; t++) {
        inS += Math.abs(y[t - 1] - toCount(MathLib.dot(beta, feat(t, d))));
      }
      const fc = [1, 2, 3].map(j => toCount(MathLib.dot(beta, feat(n + j, d))));
      return {
        bt,
        beta,
        fc,
        fitMAE: inS / n,
        sigma: Math.max(1, bt.relRMSE * fc[0]),
        lastYear: n >= 12 ? y[n - 12] : y[n - 1]
      };
    });
  }

  const exported = {
    FEAT_NAMES,
    feat,
    fitLog,
    toCount,
    backtest,
    computeAllModels
  };

  global.CheForecast = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
