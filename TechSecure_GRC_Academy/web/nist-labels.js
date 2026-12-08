export const nistLabels = Object.freeze({
  GV: 'Govern',
  ID: 'Identify',
  PR: 'Protect',
  DE: 'Detect',
  RS: 'Respond',
  RC: 'Recover',
});

export const nistFunctionLabel = code => nistLabels[code] ?? code ?? 'Função não informada';
