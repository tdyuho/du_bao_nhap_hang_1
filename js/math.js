(function (global) {
  'use strict';

  /**
   * Giải hệ phương trình tuyến tính A·x = b bằng khử Gauss có chọn phần tử trụ.
   */
  function solve(A, b) {
    const n = b.length;
    const M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) {
        if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      }
      [M[c], M[p]] = [M[p], M[c]];
      if (Math.abs(M[c][c]) < 1e-12) {
        throw new Error('Ma trận suy biến tại cột ' + c);
      }
      for (let r = 0; r < n; r++) {
        if (r !== c) {
          const f = M[r][c] / M[c][c];
          for (let k = c; k <= n; k++) {
            M[r][k] -= f * M[c][k];
          }
        }
      }
    }
    return M.map((r, i) => r[n] / r[i]);
  }

  function dot(a, b) {
    return a.reduce((s, x, i) => s + x * b[i], 0);
  }

  // Lưới 161 điểm từ -4 đến 4 với bước 0.05 để tính kỳ vọng dư/thiếu
  const ZS = [];
  for (let z = -4; z <= 4.0001; z += 0.05) {
    ZS.push(Number(z.toFixed(4)));
  }
  const WPHI = ZS.map(z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI));
  const WSUM = WPHI.reduce((a, b) => a + b, 0);
  const WN = WPHI.map(w => w / WSUM);

  /**
   * Tính lượng dư kỳ vọng E[(Q - D)+] và lượng thiếu kỳ vọng E[(D - Q)+].
   */
  function partsAt(Q, mu, sd) {
    let over = 0;
    let under = 0;
    for (let j = 0; j < ZS.length; j++) {
      const D = Math.max(0, mu + sd * ZS[j]);
      over += WN[j] * Math.max(Q - D, 0);
      under += WN[j] * Math.max(D - Q, 0);
    }
    return { over, under };
  }

  /**
   * Xấp xỉ hàm phân phối chuẩn tích lũy Φ(z) theo Abramowitz–Stegun.
   */
  function Phi(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z >= 0 ? 1 - p : p;
  }

  /**
   * Hàm nghịch đảo Φ⁻¹(p) bằng phương pháp chia đôi 100 vòng lặp trên [-8, 8].
   */
  function invPhi(p) {
    const clamped = Math.max(0, Math.min(1, p));
    if (clamped <= 0) return -8;
    if (clamped >= 1) return 8;
    let lo = -8;
    let hi = 8;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (Phi(mid) < clamped) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  const exported = {
    solve,
    dot,
    ZS,
    WN,
    partsAt,
    Phi,
    invPhi
  };

  global.CheMath = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
