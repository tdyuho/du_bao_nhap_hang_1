(function (global) {
  'use strict';

  const Data = typeof module !== 'undefined' && module.exports ? require('./data') : global.CheData;

  const LVL_LABEL = {
    red: 'Cần xử lý ngay',
    yellow: 'Chú ý',
    blue: 'Thông tin',
    green: 'Ổn định'
  };

  const LVL_COLOR = {
    red: '#d63638',
    yellow: '#dba617',
    blue: '#2271b1',
    green: '#00a32a'
  };

  // Ngày âm lịch quy đổi tham khảo (Tết Nguyên Đán & Thất tịch 7/7 âm lịch)
  const TET_DATES = {
    2025: [2025, 0, 29],
    2026: [2026, 1, 17],
    2027: [2027, 1, 6],
    2028: [2028, 0, 26]
  };

  const THAT_TICH_DATES = {
    2025: [2025, 7, 29],
    2026: [2026, 7, 19],
    2027: [2027, 7, 8],
    2028: [2028, 7, 26]
  };

  function buildHolidayDate(tuple) {
    return new Date(tuple[0], tuple[1], tuple[2]);
  }

  function formatHolidayDate(d) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function getUpcomingHolidays(today) {
    const y = today.getFullYear();
    const list = [];
    [y, y + 1].forEach(year => {
      if (TET_DATES[year]) {
        list.push({ name: 'Tết Nguyên Đán', date: buildHolidayDate(TET_DATES[year]) });
      }
      list.push({ name: 'Valentine 14/2', date: new Date(year, 1, 14) });
      const tt = THAT_TICH_DATES[year] || [year, 7, 8];
      list.push({ name: 'Thất tịch (7/7 âm lịch)', date: buildHolidayDate(tt) });
      list.push({ name: 'Quốc khánh 2/9', date: new Date(year, 8, 2) });
    });

    return list
      .map(h => ({
        name: h.name,
        date: h.date,
        dateLabel: formatHolidayDate(h.date),
        days: Math.ceil((h.date - today) / 86400000)
      }))
      .filter(h => h.days >= 0)
      .sort((a, b) => a.days - b.days);
  }

  /**
   * Tổng hợp các thông báo quan trọng theo quy tắc mức Đỏ → Vàng → Xanh dương → Xanh lá.
   */
  function getAlerts(data, models, settings) {
    const out = [];
    const n = data.history[0].length;
    const curM = Data.monthIdx(n);

    Data.DISHES.forEach((d, k) => {
      const M = models[k];
      if (d.months.length < 12) {
        if (Data.inSeason(d, curM)) {
          let j = 1;
          while (j <= 12 && Data.inSeason(d, Data.monthIdx(n + j))) j++;
          if (j <= 2) {
            out.push({
              lvl: 'red',
              text: `${d.name} sắp hết mùa: ${j === 1 ? 'từ tháng sau' : 'trong 2 tháng tới'} sẽ ngừng bán chính thức. Nên chốt đơn nguyên liệu sớm.`
            });
          }
        } else if (Data.inSeason(d, Data.monthIdx(n + 1))) {
          out.push({
            lvl: 'yellow',
            text: `${d.name} sắp vào mùa bán. Nên lên kế hoạch nhập nguyên liệu từ tháng sau.`
          });
        }
      }

      const diff = M.fc[0] - M.lastYear;
      const sig = 1.645 * M.sigma;
      if (diff > sig) {
        out.push({
          lvl: 'red',
          text: `${d.name}: dự báo cao hơn cùng tháng năm trước ${Data.fmtNum(diff)} cốc, vượt mức dao động thường gặp. Nên nhập thêm nguyên liệu của món này.`
        });
      } else if (diff < -sig) {
        out.push({
          lvl: 'yellow',
          text: `${d.name}: dự báo thấp hơn cùng tháng năm trước ${Data.fmtNum(-diff)} cốc. Nên giảm lượng nhập.`
        });
      }

      const outs = data.events.filter(e => e.m === n && e.k === k && e.type === 'out').length;
      if (outs) {
        out.push({
          lvl: 'yellow',
          text: `${d.name} đã hết hàng ${outs} lần trong tháng này. Số cốc bán ra có thể thấp hơn nhu cầu thật.`
        });
      }

      if (M.bt.modelMAE > M.bt.baseMAE) {
        out.push({
          lvl: 'blue',
          text: `${d.name}: với món này, cách "cùng tháng năm trước" đang đoán sát hơn mô hình. Nên tham khảo thêm trước khi quyết định.`
        });
      }
    });

    const upcoming = getUpcomingHolidays(Data.todayDate(settings));
    let nextFarShown = false;
    upcoming.forEach(h => {
      if (h.days <= 30) {
        out.push({
          lvl: 'yellow',
          text: `${h.name} (${h.dateLabel}) còn ${h.days} ngày. Các món bán đắt dịp lễ sẽ tăng, nên nhập thêm nguyên liệu trước khoảng một tuần.`
        });
      } else if (!nextFarShown) {
        nextFarShown = true;
        out.push({
          lvl: 'blue',
          text: `Lễ kế tiếp: ${h.name} (${h.dateLabel}), còn ${h.days} ngày.`
        });
      }
    });

    if (!out.some(a => a.lvl === 'red' || a.lvl === 'yellow')) {
      out.push({ lvl: 'green', text: 'Không có việc gấp. Giữ mức nhập như cũ.' });
    }

    const order = { red: 0, yellow: 1, blue: 2, green: 3 };
    return out.sort((a, b) => order[a.lvl] - order[b.lvl]);
  }

  const exported = {
    LVL_LABEL,
    LVL_COLOR,
    getUpcomingHolidays,
    getAlerts
  };

  global.CheAlerts = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
