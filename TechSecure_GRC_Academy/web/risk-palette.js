import { classifyRiskScore, DEFAULT_CRITERIA } from '../src/grc-calculations.mjs';

const bands = {
  low: { light:'#72E399', strong:'#20B86D', mark:'●' },
  moderate: { light:'#FFEE8D', strong:'#EFBD27', mark:'▲' },
  high: { light:'#FFBD7B', strong:'#F18430', mark:'◆' },
  critical: { light:'#D22B20', strong:'#A8130B', mark:'◉', ink:'#FFFFFF', mutedBase:'#A59185', mutedMix:.42 },
  unknown: { light:'#E4EBF1', strong:'#D3DEE7', mark:'○' },
};

// Rampa do tema escuro (MODERNIZAÇÃO 1.3): tons profundos com texto claro, contraste de pelo menos 5,2:1 em todas
// as faixas. Só a tela usa esta rampa; Excel, PDF e DOCX continuam com a rampa clara, que é a de impressão.
const darkBands = {
  low: { light:'#257449', strong:'#17512F' },
  moderate: { light:'#86620F', strong:'#634707' },
  high: { light:'#A04A16', strong:'#7A330B' },
  critical: { light:'#B0262E', strong:'#7A0F17' },
  unknown: { light:'#3C4D5C', strong:'#2F3E4C' },
};
export const darkInk = '#F4F8FB';
const darkEmptyBase = '#1B2D3C';

const ink = '#141C29';
const emptyBase = '#F3F6F9';
const levels = [1, 2, 3, 4, 5];
const products = [...new Set(levels.flatMap(p => levels.map(i => p*i)))].sort((a,b)=>a-b);
export const riskColorNote = 'Cor forte = há riscos na célula; cor suave = sem riscos';

function limits(criteria) {
  return [
    [1,criteria.low], [criteria.low+1,criteria.moderate],
    [criteria.moderate+1,criteria.high], [criteria.high+1,25],
  ];
}

const keys = ['low','moderate','high','critical'];
const toneLimits = Object.fromEntries(limits(DEFAULT_CRITERIA).map((range,index)=>[keys[index],range]));
const ratio = (value, minimum, maximum) => Math.max(0,Math.min(1,(value-minimum)/(maximum-minimum)));

function mix(first, second, weight) {
  const channel = offset => {
    const light = parseInt(first.slice(offset,offset+2),16);
    const dark = parseInt(second.slice(offset,offset+2),16);
    return Math.round(light+(dark-light)*weight).toString(16).padStart(2,'0');
  };
  return ('#'+channel(1)+channel(3)+channel(5)).toUpperCase();
}

export function riskBandTone(key, score, {empty=false,dark=false} = {}) {
  const {light,strong,mark,ink:foreground=ink,mutedBase=emptyBase,mutedMix=.55} = dark
    ? { ...bands[key], ...darkBands[key], ink:darkInk, mutedBase:darkEmptyBase, mutedMix:.55 } : bands[key];
  // Os critérios definem a faixa. A posição na rampa depende da pontuação e se mantém
  // entre as superfícies, inclusive quando os limites são editados na planilha.
  const [minimum,maximum] = toneLimits[key] ?? [1,25];
  const position = score == null ? 0 : .76 * ratio(score,minimum,maximum) + .24 * ratio(score,1,25);
  const solid = mix(light,strong,position);
  return { fill:empty?mix(solid,mutedBase,mutedMix):solid, solid, ink:foreground, mark };
}

export function riskTone(score, criteria = DEFAULT_CRITERIA, options) {
  const level = classifyRiskScore(Number.isFinite(score)?score:null,criteria);
  return { ...level, ...riskBandTone(level.key,level.score,options) };
}

export function riskLegend(criteria = DEFAULT_CRITERIA) {
  return limits(criteria).map(([min,max]) => {
    const scores = products.filter(score=>score>=min && score<=max);
    const samples = (scores.length?scores:[min]).map(score=>riskTone(score,criteria));
    const representative = samples[Math.floor(samples.length/2)];
    return { ...representative, min, max, lowFill:samples[0].fill, highFill:samples.at(-1).fill, samples };
  });
}

export function riskPaletteCss() {
  const declarations = riskLegend().flatMap(({key,score,solid,ink})=>[
    '--risk-'+key+'-solid:'+solid,
    '--risk-'+key+'-soft:'+riskBandTone(key,score,{empty:true}).fill,
    '--risk-'+key+'-ink:'+ink,
  ]);
  const dark = riskLegend().map(({key,score})=>{
    const soft = riskBandTone(key,score,{empty:true,dark:true}).fill;
    return 'body.theme-dark .pill.'+key+',body.theme-dark .risk-cell.risk-'+key+'{background:'+soft+';color:'+darkInk+'}';
  });
  return ':root{'+['--risk-palette-ink:'+ink,...declarations].join(';')+'}'+dark.join('');
}
