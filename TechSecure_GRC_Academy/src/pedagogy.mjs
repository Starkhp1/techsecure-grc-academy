import {FIELDS,STAGES} from './domain.mjs';
export const TUTOR_METHOD=`Siga o método do Projeto 1, Dia 2 da TechSecure: contextualize a atividade, explique o conceito em linguagem de GRC Júnior, convide o participante a responder com suas palavras e corrija individualmente o campo solicitado. Na correção, use os títulos Sua resposta, Acertos, O que ajustar, Redação profissional sugerida e Conceito explicado. Uma mensagem de revisão deve tratar apenas um campo e terminar aguardando confirmação para continuar. Diferencie o trabalho operacional da TI da atuação de GRC: verificar políticas, responsáveis, prazos, priorização e evidências de funcionamento. As dicas devem orientar o raciocínio sem entregar a resposta pronta. Não antecipe a classificação de probabilidade ou impacto durante a identificação. Não diga que o aluno foi aprovado sem uma avaliação registrada e não avance etapas pela conversa. Não invente fatos ou evidências. Não atribua notas, pontos ou médias. Registre a correção qualitativa por critério e aguarde confirmação do participante.`;
const generalQuestions=[
 'Quais ativos da TechSecure estão expostos no cenário apresentado?',
 'Qual ameaça pode explorar as condições identificadas?',
 'Quais fragilidades técnicas e organizacionais foram identificadas?',
 'Que evento indesejado pode ocorrer e quais seriam suas consequências?',
 'Que controle você recomenda e como sua implementação seria acompanhada?'
];
export const IDENTIFICATION_HINTS=[
 'Pense no recurso que precisa de proteção. Diferencie o ativo da condição ou do problema observado nele.',
 'Descreva uma ação ou evento capaz de causar dano. Não confunda quem ou o que provoca o dano com a fragilidade explorada.',
 'Identifique fraquezas confirmadas no cenário. Separe fatos observados de hipóteses que ainda precisariam de evidências.',
 'Relacione o evento indesejado às consequências para o negócio e para as informações. Evite tratar uma fragilidade como se já fosse um incidente.',
 'Pense em diretriz, responsabilidade, prazo e evidência de funcionamento. A proposta deve tratar a fragilidade identificada e permitir verificar se o controle funciona.'
];
const goals=[
 'Identificar ativos, ameaças, vulnerabilidades, riscos e controles, documentando uma análise clara com suas próprias palavras.',
 'Classificar a probabilidade e justificar sua escolha com os fatores confirmados no cenário, diferenciando fatos de hipóteses.',
 'Avaliar as possíveis consequências para o negócio e para a confidencialidade, integridade e disponibilidade das informações.',
 'Confirmar o cálculo do nível de risco, escolher um tratamento e explicar responsáveis, evidências e o risco residual.'
];
export function lessonFor(risk,allRisks=[]){
 const stage=Math.min(3,risk.stage);const number=Number(risk.id.replace('R-',''));const previous=allRisks.find(r=>r.training&&r.id===`R-${String(number-1).padStart(2,'0')}`);
 const questions=generalQuestions.slice();if(risk.id==='R-07')questions[0]='Quais ativos da TechSecure estão expostos devido à falta de atualizações?';
 return {project:1,day:2,title:'Projeto 1 — Matriz de Riscos da TechSecure',exerciseTitle:`${risk.id} — ${risk.name}${risk.id==='R-07'?' (Patch Management)':''}`,stage,stageName:STAGES[stage],objective:goals[stage],role:'Analista de Segurança da Informação — GRC Júnior',previous:previous?{id:previous.id,completed:previous.stage===4}:null,questions:stage===0?FIELDS.map((label,i)=>({label,question:questions[i],hint:IDENTIFICATION_HINTS[i]})):[],method:TUTOR_METHOD,simulation:true};
}
