/**
 * Bộ hàm kiểm thử (Benchmark Functions) cho bài toán tối ưu hóa liên tục (cực tiểu hóa).
 * Tất cả các hàm hỗ trợ số chiều D >= 2 và trả về giá trị >= 0.
 */
(function (global) {
  'use strict';

  const BENCHMARKS = {
    sphere: {
      id: 'sphere',
      name: 'Sphere',
      formula: 'f(x) = Σ xᵢ²',
      bounds: [-5.12, 5.12],
      optimum: 0,
      optimumPointText: '(0, 0, ..., 0)',
      description: 'Hàm lồi đơn cực (unimodal), trơn và đối xứng — dùng để kiểm tra tốc độ hội tụ.',
      fn(x) {
        let sum = 0;
        for (let i = 0; i < x.length; i++) {
          sum += x[i] * x[i];
        }
        return sum;
      }
    },

    rastrigin: {
      id: 'rastrigin',
      name: 'Rastrigin',
      formula: 'f(x) = 10d + Σ [xᵢ² − 10·cos(2πxᵢ)]',
      bounds: [-5.12, 5.12],
      optimum: 0,
      optimumPointText: '(0, 0, ..., 0)',
      description: 'Hàm đa cực (multimodal) với rất nhiều cực tiểu địa phương dạng lưới sin.',
      fn(x) {
        const d = x.length;
        let sum = 10 * d;
        for (let i = 0; i < d; i++) {
          sum += x[i] * x[i] - 10 * Math.cos(2 * Math.PI * x[i]);
        }
        return sum;
      }
    },

    ackley: {
      id: 'ackley',
      name: 'Ackley',
      formula: 'f(x) = −20·exp(−0.2√(Σxᵢ²/d)) − exp(Σcos(2πxᵢ)/d) + 20 + e',
      bounds: [-5, 5],
      optimum: 0,
      optimumPointText: '(0, 0, ..., 0)',
      description: 'Hàm đa cực có vùng ngoài gần như phẳng và một hố cực tiểu toàn cục sắc ở tâm.',
      fn(x) {
        const d = x.length;
        let sumSq = 0;
        let sumCos = 0;
        for (let i = 0; i < d; i++) {
          sumSq += x[i] * x[i];
          sumCos += Math.cos(2 * Math.PI * x[i]);
        }
        const term1 = -20 * Math.exp(-0.2 * Math.sqrt(sumSq / d));
        const term2 = -Math.exp(sumCos / d);
        return Math.max(0, term1 + term2 + 20 + Math.E);
      }
    },

    rosenbrock: {
      id: 'rosenbrock',
      name: 'Rosenbrock',
      formula: 'f(x) = Σ [100(xᵢ₊₁ − xᵢ²)² + (1 − xᵢ)²]',
      bounds: [-2.048, 2.048],
      optimum: 0,
      optimumPointText: '(1, 1, ..., 1)',
      description: 'Hàm "thung lũng chuối": tìm ra thung lũng dễ nhưng hội tụ về đáy (1,...,1) rất khó.',
      fn(x) {
        let sum = 0;
        for (let i = 0; i < x.length - 1; i++) {
          const a = x[i + 1] - x[i] * x[i];
          const b = 1 - x[i];
          sum += 100 * a * a + b * b;
        }
        return sum;
      }
    },

    griewank: {
      id: 'griewank',
      name: 'Griewank',
      formula: 'f(x) = Σxᵢ²/4000 − Πcos(xᵢ/√(i+1)) + 1',
      bounds: [-10, 10],
      optimum: 0,
      optimumPointText: '(0, 0, ..., 0)',
      description: 'Hàm đa cực có nhiều gợn sóng nhỏ do thành phần tích cosin tạo ra.',
      fn(x) {
        let sumSq = 0;
        let prodCos = 1;
        for (let i = 0; i < x.length; i++) {
          sumSq += x[i] * x[i];
          prodCos *= Math.cos(x[i] / Math.sqrt(i + 1));
        }
        return Math.max(0, sumSq / 4000 - prodCos + 1);
      }
    },

    schwefel222: {
      id: 'schwefel222',
      name: 'Schwefel 2.22',
      formula: 'f(x) = Σ|xᵢ| + Π|xᵢ|',
      bounds: [-10, 10],
      optimum: 0,
      optimumPointText: '(0, 0, ..., 0)',
      description: 'Hàm đơn cực không khả vi tại gốc tọa độ, kiểm tra khả năng khai thác tinh (exploitation).',
      fn(x) {
        let sumAbs = 0;
        let prodAbs = 1;
        for (let i = 0; i < x.length; i++) {
          const a = Math.abs(x[i]);
          sumAbs += a;
          prodAbs *= a;
        }
        return sumAbs + prodAbs;
      }
    }
  };

  global.Benchmarks = BENCHMARKS;
})(window);
