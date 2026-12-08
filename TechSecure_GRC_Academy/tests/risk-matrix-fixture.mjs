export const matrixSample = [
  ['R-01', 4, 3], ['R-02', 4, 5], ['R-03', 3, 4], ['R-04', 4, 4], ['R-05', 3, 4],
  ['R-06', 4, 4], ['R-07', 3, 4], ['R-08', 4, 4], ['R-09', 4, 4], ['R-10', 4, 4],
].map(([id, probability, impact]) => ({ id, name: `Risco ${id}`, probability, impact }));
