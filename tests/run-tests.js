'use strict';

const assert = require('assert');
const Data = require('../js/data');
const MathLib = require('../js/math');
const Forecast = require('../js/forecast');
const Inventory = require('../js/inventory');
const Alerts = require('../js/alerts');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('✓', name);
}

// 1. Giải hệ tuyến tính
test('solve() giải đúng hệ 3x3 có hoán vị hàng', () => {
  const A = [
    [0, 2, 1],
    [1, -2, -3],
    [-1, 1, 2]
  ];
  const b = [-8, 0, 3];
  const x = MathLib.solve(A, b);
  assert(Math.abs(x[0] - (-4)) < 1e-9);
  assert(Math.abs(x[1] - (-5)) < 1e-9);
  assert(Math.abs(x[2] - 2) < 1e-9);
});

// 2. Phi và invPhi
test('Phi() và invPhi() nhất quán và chính xác', () => {
  assert(Math.abs(MathLib.Phi(0) - 0.5) < 1e-6);
  assert(Math.abs(MathLib.invPhi(0.5)) < 1e-6);
  const z95 = MathLib.invPhi(0.95);
  assert(Math.abs(z95 - 1.64485) < 1e-3);
  const z25 = MathLib.invPhi(0.25);
  assert(Math.abs(MathLib.Phi(z25) - 0.25) < 1e-5);
});

// 3. partsAt kỳ vọng dư / thiếu
test('partsAt() thỏa đẳng thức E[Q - D] = E[(Q-D)+] - E[(D-Q)+] khi D >= 0', () => {
  const mu = 1000;
  const sd = 120;
  const Q = 1050;
  const { over, under } = MathLib.partsAt(Q, mu, sd);
  assert(over > 0 && under > 0);
  assert(Math.abs((over - under) - (Q - mu)) < 1e-6);
});

// 4. Dữ liệu mẫu & quy luật mùa/lễ
test('Dữ liệu mẫu có 24 tháng, không bằng 0 và tháng lễ cao hơn tháng thường', () => {
  const data = Data.createDefaultData();
  assert.strictEqual(data.history.length, 7);
  data.history.forEach(arr => {
    assert.strictEqual(arr.length, 24);
    arr.forEach(v => assert(v >= 1));
  });
  // Chè dừa non lạnh (index 0): T5 (i=5) trong mùa vs T11 (i=11) trái mùa ~ 20%
  const inSeasonMay = data.history[0][5];
  const offSeasonNov = data.history[0][11];
  assert(offSeasonNov > 0 && offSeasonNov < inSeasonMay * 0.4);
  // Tháng 8 (i=8) và 9 (i=9) cao hơn tháng 7 (i=7) ở món quanh năm (Chè đậu đỏ, index 5)
  assert(data.history[5][8] > data.history[5][7]);
  assert(data.history[5][9] > data.history[5][7]);
});

// 5. Mô hình dự báo và backtest
test('Dự báo 7 món đều không âm, nguyên và có backtest', () => {
  const data = Data.createDefaultData();
  const models = Forecast.computeAllModels(data);
  assert.strictEqual(models.length, 7);
  models.forEach(m => {
    assert.strictEqual(m.fc.length, 3);
    m.fc.forEach(v => {
      assert(Number.isInteger(v) && v >= 0);
    });
    assert.strictEqual(m.bt.rows.length, 6);
    assert(m.bt.relRMSE >= 0.08);
    assert(m.sigma >= 1);
  });
});

// 6. Kế hoạch nhập hàng: nhãn nhiều/ít, chu kỳ mua, phản ứng khi đổi thiết lập
test('Kế hoạch nhập đúng quy tắc chu kỳ mua, nhãn nhiều/ít và nhạy với Thiết lập', () => {
  const data = Data.createDefaultData();
  const settings = Data.createDefaultSettings();
  const models = Forecast.computeAllModels(data);
  const plan = Inventory.computeIngPlan(models, settings);
  assert.strictEqual(plan.length, 13);

  plan.forEach(p => {
    if (p.fresh) {
      assert(p.c >= 1 && p.c <= 7);
      assert(Math.abs(p.np - 30 / p.c) < 1e-9);
    } else {
      assert.strictEqual(p.c, 30);
      assert.strictEqual(p.np, 1);
    }
    assert.strictEqual(p.more, p.qM > p.mu + 1e-9);
    assert.strictEqual(p.more, p.Cu > p.Co);
  });

  // Thay đổi chi phí khác khiến lợi nhuận giảm -> Cu giảm -> lượng nhập giảm
  const settings2 = Data.createDefaultSettings();
  settings2.dish['Chè dừa non lạnh'].other = 15000;
  const plan2 = Inventory.computeIngPlan(models, settings2);
  const dua1 = plan.find(x => x.n === 'Dừa non');
  const dua2 = plan2.find(x => x.n === 'Dừa non');
  assert(dua2.Cu < dua1.Cu);
  assert(dua2.qM < dua1.qM);
});

// 7. Xuất/nhập CSV & chuẩn hóa ngày tháng
test('CSV hỗ trợ xuất và nhập lại nhiều dạng ngày tháng (12/2024, 12-2024, 2024-12)', () => {
  assert.strictEqual(Data.normLabel('12/2024'), '12/2024');
  assert.strictEqual(Data.normLabel('12-2024'), '12/2024');
  assert.strictEqual(Data.normLabel('2024-12'), '12/2024');
  assert.strictEqual(Data.normLabel('2025-01'), '1/2025');
  assert.strictEqual(Data.normLabel('13/2025'), null);

  const data1 = Data.createDefaultData();
  data1.current = [10, 20, 30, 40, 50, 60, 70];
  const csv = Data.buildCsvContent(data1);

  const data2 = Data.createDefaultData();
  const res = Data.importCsvText(csv, data2);
  assert.strictEqual(res.ok, 25);
  assert.strictEqual(res.skipped, 0);
  assert.deepStrictEqual(data2.current, [10, 20, 30, 40, 50, 60, 70]);

  const mixedCsv = [
    'Tháng,D1,D2,D3,D4,D5,D6,D7,Tổng',
    '2024-12,100,101,102,103,104,105,106,721',
    '12-2026,5,6,7,8,9,10,11,56',
    'invalid-row,1,2,3'
  ].join('\n');
  const res2 = Data.importCsvText(mixedCsv, data2);
  assert.strictEqual(res2.ok, 2);
  assert.strictEqual(res2.skipped, 1);
  assert.strictEqual(data2.history[0][0], 100);
  assert.deepStrictEqual(data2.current, [5, 6, 7, 8, 9, 10, 11]);
});

// 8. Cảnh báo hết hàng & đếm ngược ngày lễ
test('Cảnh báo ghi nhận hết hàng và đếm ngược lễ theo ngày Thiết lập', () => {
  const data = Data.createDefaultData();
  const settings = Data.createDefaultSettings();
  const n = data.history[0].length;
  data.events.push({ t: new Date().toISOString(), m: n, k: 0, type: 'out', qty: 0 });
  settings.today = '2027-02-01'; // Valentine 14/2 còn 13 ngày, Tết 6/2 còn 5 ngày

  const models = Forecast.computeAllModels(data);
  const alerts = Alerts.getAlerts(data, models, settings);
  assert(alerts.some(a => a.lvl === 'yellow' && a.text.includes('hết hàng 1 lần')));
  assert(alerts.some(a => a.lvl === 'yellow' && a.text.includes('Valentine 14/2')));
});

console.log(`\nTất cả ${passed} bài kiểm thử đều đạt.`);
