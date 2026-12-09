/**
 * Cài đặt hai thuật toán tối ưu hóa metaheuristic:
 * 1. SCA - Sine Cosine Algorithm (Mirjalili, 2016)
 * 2. BOA - Butterfly Optimization Algorithm (Arora & Singh, 2019)
 */
(function (global) {
  'use strict';

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  /**
   * Bộ sinh số giả ngẫu nhiên Mulberry32 để hỗ trợ chạy lặp lại cùng điểm khởi tạo khi so sánh.
   */
  function createRng(seed) {
    if (seed === null || seed === undefined || seed === '') {
      return Math.random;
    }
    let a = Number(seed) >>> 0;
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createInitialPopulation(popSize, dim, lb, ub, rng) {
    const pop = [];
    for (let i = 0; i < popSize; i++) {
      const vec = new Array(dim);
      for (let d = 0; d < dim; d++) {
        vec[d] = lb + rng() * (ub - lb);
      }
      pop.push(vec);
    }
    return pop;
  }

  /**
   * Lớp cơ sở quản lý trạng thái chạy từng bước cho thuật toán tối ưu hóa.
   */
  class OptimizerBase {
    constructor(config) {
      this.benchmark = config.benchmark;
      this.popSize = Math.max(4, Math.floor(config.popSize || 30));
      this.maxIter = Math.max(1, Math.floor(config.maxIter || 100));
      this.dim = Math.max(2, Math.floor(config.dim || 2));
      this.rng = createRng(config.seed);

      const [lb, ub] = this.benchmark.bounds;
      this.lb = lb;
      this.ub = ub;

      this.iter = 0;
      this.population = createInitialPopulation(this.popSize, this.dim, this.lb, this.ub, this.rng);
      this.prevPopulation = this.population.map((v) => v.slice());
      this.fitness = new Array(this.popSize);
      this.bestPos = new Array(this.dim).fill(0);
      this.bestFitness = Infinity;
      this.history = [];
      this.meanHistory = [];
      this.lastStats = {};

      this._evaluateInitial();
    }

    _evaluateInitial() {
      let sum = 0;
      for (let i = 0; i < this.popSize; i++) {
        const f = this.benchmark.fn(this.population[i]);
        this.fitness[i] = f;
        sum += f;
        if (f < this.bestFitness) {
          this.bestFitness = f;
          this.bestPos = this.population[i].slice();
        }
      }
      this.history.push(this.bestFitness);
      this.meanHistory.push(sum / this.popSize);
    }

    isFinished() {
      return this.iter >= this.maxIter;
    }
  }

  /**
   * SCA: Sine Cosine Algorithm (Mirjalili, 2016)
   */
  class SCAOptimizer extends OptimizerBase {
    constructor(config) {
      super(config);
      this.a = Number.isFinite(config.scaA) ? config.scaA : 2.0;
      this.lastStats = {
        r1: this.a,
        sineCount: 0,
        cosineCount: 0
      };
    }

    step() {
      if (this.isFinished()) return false;

      this.iter += 1;
      const t = this.iter;
      const T = this.maxIter;
      const r1 = this.a - t * (this.a / T);

      this.prevPopulation = this.population.map((v) => v.slice());
      const dest = this.bestPos.slice();

      let sineCount = 0;
      let cosineCount = 0;

      for (let i = 0; i < this.popSize; i++) {
        for (let d = 0; d < this.dim; d++) {
          const r2 = 2 * Math.PI * this.rng();
          const r3 = 2 * this.rng();
          const r4 = this.rng();
          const dist = Math.abs(r3 * dest[d] - this.population[i][d]);

          if (r4 < 0.5) {
            this.population[i][d] = this.population[i][d] + r1 * Math.sin(r2) * dist;
            sineCount++;
          } else {
            this.population[i][d] = this.population[i][d] + r1 * Math.cos(r2) * dist;
            cosineCount++;
          }
          this.population[i][d] = clamp(this.population[i][d], this.lb, this.ub);
        }
      }

      let sum = 0;
      for (let i = 0; i < this.popSize; i++) {
        const f = this.benchmark.fn(this.population[i]);
        this.fitness[i] = f;
        sum += f;
        if (f < this.bestFitness) {
          this.bestFitness = f;
          this.bestPos = this.population[i].slice();
        }
      }

      this.history.push(this.bestFitness);
      this.meanHistory.push(sum / this.popSize);
      this.lastStats = {
        r1,
        sineCount,
        cosineCount
      };
      return true;
    }
  }

  /**
   * BOA: Butterfly Optimization Algorithm (Arora & Singh, 2019)
   */
  class BOAOptimizer extends OptimizerBase {
    constructor(config) {
      super(config);
      this.c = Number.isFinite(config.boaC) ? config.boaC : 0.1;
      this.a = Number.isFinite(config.boaA) ? config.boaA : 0.1;
      this.p = Number.isFinite(config.boaP) ? config.boaP : 0.8;
      this.fragrances = new Array(this.popSize).fill(0);
      this._updateFragrances();
      this.lastStats = {
        avgFragrance: this._avgFragrance(),
        globalCount: 0,
        localCount: 0
      };
    }

    _updateFragrances() {
      for (let i = 0; i < this.popSize; i++) {
        const intensity = Math.max(this.fitness[i], 1e-12);
        this.fragrances[i] = this.c * Math.pow(intensity, this.a);
      }
    }

    _avgFragrance() {
      let s = 0;
      for (let i = 0; i < this.fragrances.length; i++) s += this.fragrances[i];
      return s / this.fragrances.length;
    }

    step() {
      if (this.isFinished()) return false;

      this.iter += 1;
      this._updateFragrances();
      this.prevPopulation = this.population.map((v) => v.slice());

      const snapshot = this.population.map((v) => v.slice());
      const gBest = this.bestPos.slice();

      let globalCount = 0;
      let localCount = 0;

      for (let i = 0; i < this.popSize; i++) {
        const f = this.fragrances[i];
        const r = this.rng();

        if (r < this.p) {
          // Tìm kiếm toàn cục (Global Search) hướng về con bướm tốt nhất g*
          globalCount++;
          for (let d = 0; d < this.dim; d++) {
            this.population[i][d] = clamp(
              snapshot[i][d] + (r * r * gBest[d] - snapshot[i][d]) * f,
              this.lb,
              this.ub
            );
          }
        } else {
          // Tìm kiếm cục bộ (Local Search) ngẫu nhiên giữa hai con bướm j, k
          localCount++;
          let j = Math.floor(this.rng() * this.popSize);
          let k = Math.floor(this.rng() * this.popSize);
          if (this.popSize >= 3) {
            while (j === i) j = Math.floor(this.rng() * this.popSize);
            while (k === i || k === j) k = Math.floor(this.rng() * this.popSize);
          }
          for (let d = 0; d < this.dim; d++) {
            this.population[i][d] = clamp(
              snapshot[i][d] + (r * r * snapshot[j][d] - snapshot[k][d]) * f,
              this.lb,
              this.ub
            );
          }
        }
      }

      let sum = 0;
      for (let i = 0; i < this.popSize; i++) {
        const fit = this.benchmark.fn(this.population[i]);
        this.fitness[i] = fit;
        sum += fit;
        if (fit < this.bestFitness) {
          this.bestFitness = fit;
          this.bestPos = this.population[i].slice();
        }
      }

      this._updateFragrances();
      this.history.push(this.bestFitness);
      this.meanHistory.push(sum / this.popSize);
      this.lastStats = {
        avgFragrance: this._avgFragrance(),
        globalCount,
        localCount
      };
      return true;
    }
  }

  const ALGORITHM_META = {
    sca: {
      id: 'sca',
      shortName: 'SCA',
      fullName: 'Sine Cosine Algorithm',
      vnName: 'Thuật toán Sin - Cosin',
      author: 'Seyedali Mirjalili (2016)',
      agentLabel: 'Cá thể nghiệm',
      summary:
        'SCA khởi tạo quần thể các nghiệm ngẫu nhiên và cập nhật vị trí dao động xung quanh nghiệm tốt nhất hiện tại (Destination) bằng hàm lượng giác sin và cosin. Tham số r₁ giảm tuyến tính để chuyển dần từ thăm dò (exploration) sang khai thác (exploitation).',
      formulas: [
        'r₁ = a − t · (a / T)   (biên độ giảm tuyến tính từ a về 0)',
        'r₂ ∈ [0, 2π],   r₃ ∈ [0, 2],   r₄ ∈ [0, 1]',
        'Nếu r₄ < 0.5:  Xᵢᵗ⁺¹ = Xᵢᵗ + r₁ · sin(r₂) · |r₃ · Pᵢᵗ − Xᵢᵗ|',
        'Nếu r₄ ≥ 0.5:  Xᵢᵗ⁺¹ = Xᵢᵗ + r₁ · cos(r₂) · |r₃ · Pᵢᵗ − Xᵢᵗ|'
      ],
      pseudocode: [
        '1. Khởi tạo quần thể X₁, X₂, ..., Xₙ trong miền [lb, ub]',
        '2. Đánh giá fitness và xác định nghiệm tốt nhất P',
        '3. Lặp t = 1 đến MaxIter:',
        '     Tính r₁ = a - t * (a / MaxIter)',
        '     Với mỗi cá thể i và mỗi chiều d:',
        '       Sinh ngẫu nhiên r₂, r₃, r₄',
        '       Nếu r₄ < 0.5: cập nhật bằng sin(r₂)',
        '       Ngược lại:   cập nhật bằng cos(r₂)',
        '     Tính lại fitness và cập nhật P nếu tốt hơn',
        '4. Trả về nghiệm tối ưu P'
      ]
    },
    boa: {
      id: 'boa',
      shortName: 'BOA',
      fullName: 'Butterfly Optimization Algorithm',
      vnName: 'Thuật toán Tối ưu hóa Bướm',
      author: 'Sankalap Arora & Satvir Singh (2019)',
      agentLabel: 'Cá thể bướm',
      summary:
        'BOA mô phỏng hành vi tìm kiếm thức ăn và bạn tình của loài bướm thông qua mùi hương (fragrance). Mỗi con bướm tỏa ra mùi hương tỷ lệ với độ thích nghi; xác suất chuyển đổi p quyết định bướm bay theo con tốt nhất (tìm kiếm toàn cục) hay bay ngẫu nhiên quanh bầy (tìm kiếm cục bộ).',
      formulas: [
        'fᵢ = c · Iᵢᵃ   (mùi hương: c là độ nhạy giác quan, a là số mũ, Iᵢ là cường độ)',
        'Với r ∈ [0, 1) và xác suất chuyển p:',
        'Nếu r < p (Toàn cục):  xᵢᵗ⁺¹ = xᵢᵗ + (r² · g* − xᵢᵗ) · fᵢ',
        'Nếu r ≥ p (Cục bộ):   xᵢᵗ⁺¹ = xᵢᵗ + (r² · xⱼᵗ − xₖᵗ) · fᵢ'
      ],
      pseudocode: [
        '1. Khởi tạo quần thể bướm X₁, X₂, ..., Xₙ và thông số c, a, p',
        '2. Đánh giá độ thích nghi Iᵢ và xác định bướm tốt nhất g*',
        '3. Lặp t = 1 đến MaxIter:',
        '     Với mỗi bướm i: tính mùi hương fᵢ = c * (Iᵢ ^ a)',
        '     Với mỗi bướm i:',
        '       Sinh r ∈ [0, 1)',
        '       Nếu r < p: bay về g* (Global search)',
        '       Ngược lại: bay theo 2 bướm ngẫu nhiên j, k (Local search)',
        '     Đánh giá lại fitness và cập nhật g* nếu tốt hơn',
        '4. Trả về nghiệm tối ưu g*'
      ]
    }
  };

  function createOptimizer(algoId, config) {
    if (algoId === 'boa') {
      return new BOAOptimizer(config);
    }
    return new SCAOptimizer(config);
  }

  global.Algorithms = {
    SCAOptimizer,
    BOAOptimizer,
    ALGORITHM_META,
    createOptimizer,
    createRng
  };
})(window);
