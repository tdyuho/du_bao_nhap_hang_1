(function (global) {
  'use strict';

  const Data = typeof module !== 'undefined' && module.exports ? require('./data') : global.CheData;
  const MathLib = typeof module !== 'undefined' && module.exports ? require('./math') : global.CheMath;

  /**
   * Tính kế hoạch nhập nguyên liệu theo mô hình Newsvendor cho từng nguyên liệu.
   */
  function computeIngPlan(models, settings) {
    const next = models.map(m => m.fc[0]);
    const out = [];

    Data.ING_NAMES.forEach(n => {
      let mu = 0;
      let v = 0;
      let contribNum = 0;
      let qtyDen = 0;
      const users = [];

      Data.DISHES.forEach((d, k) => {
        const rates = Data.getDishRates(d, settings);
        const r = rates.find(x => x[0] === n);
        if (!r || r[1] <= 0) return;
        const qty = r[1];
        mu += next[k] * qty;
        v += Math.pow(models[k].sigma * qty, 2);
        qtyDen += next[k] * qty;
        contribNum += next[k] * Data.contribOf(k, settings);
        users.push(d.short + ': ' + Data.fmtNum(next[k]) + ' cốc');
      });

      if (mu <= 0) return;

      const fresh = Data.isFresh(n, settings);
      const shelfVal = Math.round(+settings.ing[n].shelf || 1);
      const c = fresh ? Math.max(1, Math.min(30, shelfVal)) : 30;
      const pricePer = Data.ingUnitPrice(n, settings);
      const Co = fresh ? pricePer : pricePer * (+settings.holdRate || 0) / 100;
      const Cu = qtyDen > 0 ? Math.max(0, contribNum) / qtyDen : 0;
      const np = 30 / c;
      const sdM = Math.sqrt(v);
      const muC = mu * c / 30;
      const sdC = sdM * Math.sqrt(c / 30);
      const ratio = (Cu + Co) > 0 ? Cu / (Cu + Co) : 0.5;
      const z = MathLib.invPhi(ratio);
      const qC = Math.max(0, muC + sdC * z);
      const qM = qC * np;
      const p = MathLib.partsAt(qC, muC, sdC);

      out.push({
        n,
        unit: Data.ING_UNIT[n],
        mu,
        sdM,
        c,
        fresh,
        np,
        muC,
        sdC,
        Co,
        Cu,
        z,
        qC,
        qM,
        more: qM > mu + 1e-9,
        over: Co * p.over * np,
        under: Cu * p.under * np,
        users
      });
    });

    return out;
  }

  const exported = {
    computeIngPlan
  };

  global.CheInventory = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
