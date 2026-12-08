import {readFileSync} from 'node:fs';
import {uid,now} from './domain.mjs';
import {CONTENT_ORIGINS} from './content-origin.mjs';

export const project1Source='Relatório final informado pelo participante — 18/11/2026';
const entries=[
 ['R-01','Permissões excessivas em documentos corporativos',12,'Aplicar o menor privilégio, segregação de funções, revisão de permissões e procedimentos de gestão de acessos.'],
 ['R-02','Acesso não autorizado por ausência ou insuficiência de MFA',20,'Implementar MFA no escopo; revisar caminhos de autenticação; governar exceções; testar eficácia e monitorar.'],
 ['R-03','Ransomware e indisponibilidade de informações',12,'Fortalecer backups, realizar testes periódicos de recuperação, proteger endpoints, conscientizar e revisar procedimentos de resposta.'],
 ['R-04','Vazamento acidental de dados pessoais',16,'Classificar informações, conferir destinatários, compartilhar com segurança, treinar e avaliar controles de prevenção de perda de dados.'],
 ['R-05','Indisponibilidade de serviços e conectividade',12,'Implementar redundância de conectividade, contingência, planejamento de recuperação e testes de continuidade.'],
 ['R-06','Permanência de acessos de ex-funcionários',16,'Formalizar revogação de acessos, integração entre RH e TI, revisões periódicas e automação do offboarding.'],
 ['R-07','Vulnerabilidades decorrentes de falhas no Patch Management',12,'Estabelecer política de atualizações, inventário de ativos, priorização de correções, automatização e verificação periódica.'],
 ['R-08','Fragilidades na gestão de fornecedores e terceiros',16,'Avaliar riscos de terceiros, definir critérios de contratação e requisitos de segurança, acompanhar obrigações e revisar periodicamente.'],
 ['R-09','Engenharia social e phishing',16,'Conscientizar, treinar, proteger canais corporativos, reforçar autenticação e comunicar eventos suspeitos.'],
 ['R-10','Insuficiência de monitoramento e resposta a incidentes',16,'Centralizar registros, definir alertas, procedimentos de resposta, responsabilidades, escalonamento e exercícios de validação.']
];
export function project1Scenarios() {
 return entries.map(([id,name,score,controls])=>({id,name,score,controls}));
}
export function importProject1(store,owner){
 const id='project1-final-'+owner;
 if(store.one('SELECT id FROM documents WHERE owner_id=? AND id=?',owner,id))return false;
 const content=readFileSync(new URL('./project1-report.md',import.meta.url),'utf8');
 const data={title:'Relatório final — Projeto 1',content,source:project1Source,sourceDate:'2026-11-18',simulation:true,educationallyCompleted:true,implementationVerified:false};
 const apply=()=>{
  store.run('INSERT INTO documents VALUES(?,?,?,?,?,?)',id,owner,'project1-final',JSON.stringify(data),1,now());
  store.run('INSERT INTO document_versions VALUES(?,?,?,?,?,?)',uid(),id,owner,JSON.stringify(data),1,now());
  for(const [riskId,name,score,controls] of entries){
   const row=store.one('SELECT data,revision FROM risks WHERE owner_id=? AND id=?',owner,riskId);if(!row)continue;
   const r=JSON.parse(row.data),before=structuredClone(r);
   r.name=name;r.reportedScore=score;r.reportedScoreSource=project1Source;
   if(r.probability!=null&&r.impact!=null&&r.probability*r.impact!==score){r.previousAssessmentBeforeConsolidation={probability:r.probability,impact:r.impact};r.probability=null;r.impact=null}
   r.educationalCompletion={source:project1Source,confirmed:true,date:'2026-11-18'};
   r.previousStageBeforeConsolidation=r.stage;r.stage=4;r.status='Concluído';
   if(!r.controls)r.controls=controls;
   r.consolidation={source:project1Source,score,controls,implementationVerified:false};r.probabilityResidual=null;r.impactResidual=null;
   // A total of 12 does not identify its two factors. Never infer them.
   if(riskId==='R-02'){r.probability=4;r.impact=5;r.probabilityResidual=null;r.impactResidual=null;r.residualJustification='Não avaliado. H-02 é uma hipótese didática e não constitui avaliação residual oficial.'}
   store.run('UPDATE risks SET data=?,revision=revision+1 WHERE owner_id=? AND id=?',JSON.stringify(r),owner,riskId);
   store.log(owner,riskId,'Conclusão educacional incorporada do relatório final',before,r);
   const planId='project1-plan-'+owner+'-'+riskId;
   const participant=['R-02','R-04','R-06','R-09','R-10'].includes(riskId);
   const plan={title:'Tratamento — '+name,strategy:'Mitigar',owner:'',deadline:'',status:'Pendente',controls,evidence:'',elaborationStatus:'Elaborado',implementationStatus:'Não comprovada',authorSource:participant?CONTENT_ORIGINS.author:CONTENT_ORIGINS.reference,source:project1Source,updatedAt:now()};
   store.run('INSERT INTO plans VALUES(?,?,?,?)',planId,owner,riskId,JSON.stringify(plan));
  }
  store.log(owner,'Projeto 1','Relatório final e dez planos incorporados',null,{source:project1Source,simulation:true,implementationVerified:false,nextProjectStarted:false});
 };
 // seed() already runs inside the user-creation transaction.
 if(store.db.isTransaction)apply();else store.transaction(apply);
 return true;
}
