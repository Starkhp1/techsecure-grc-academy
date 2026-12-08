// Situação do prazo dos planos de tratamento, calculada só na exibição com a data de hoje
// (fuso de São Paulo). O status gravado do plano não muda.
const isoDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' });

export const todayKey = (now = new Date()) => isoDay.format(now);

export const deadlineStates = ['Atrasado', 'No prazo', 'Concluído', 'Sem prazo'];

export function deadlineState(plan, today = todayKey()) {
  const deadline = typeof plan?.deadline === 'string' ? plan.deadline.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return 'Sem prazo';
  if (plan.status === 'Concluído') return 'Concluído';
  return deadline < today ? 'Atrasado' : 'No prazo';
}

export const isOpenPlan = plan => plan?.status === 'Pendente' || plan?.status === 'Em andamento';

export const overduePlans = (plans = [], today = todayKey()) => plans.filter(plan => deadlineState(plan, today) === 'Atrasado');
