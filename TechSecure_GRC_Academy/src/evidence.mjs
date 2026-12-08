import {createHash} from 'node:crypto';
import {check,text,uid,now} from './domain.mjs';
export function hasSubstantiveEvidence(value) {
  if (typeof value !== 'string' || value.trim().length < 5) return false;
  const normalized = value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  return !/^(?:(?:sem|nenhuma|nao ha|ausencia de)\s+evidencias?\b|evidencias?\s+insuficientes?\b|nao\s+(?:apresentad[ao]|informad[ao]|disponivel)\b|pendente\s*[.!]?\s*$)/.test(normalized);
}

export function validateEvidenceFile({filename,mime,base64}){
 const name=text(filename,200);
 check(/^[^\x00-\x1f\\/]{1,200}$/.test(name),'Nome de arquivo inválido.');
 check(typeof base64==='string'&&base64.length<2_800_000&&/^[A-Za-z0-9+/]*={0,2}$/.test(base64),'Arquivo inválido ou muito grande.');
 const data=Buffer.from(base64,'base64');
 check(data.length>0&&data.length<=2*1024*1024,'O arquivo deve ter no máximo 2 MB.');
 const types={
  'application/pdf':{ext:/\.pdf$/i,valid:()=>data.subarray(0,5).toString()==='%PDF-'},
  'image/png':{ext:/\.png$/i,valid:()=>data.subarray(0,8).toString('hex')==='89504e470d0a1a0a'},
  'image/jpeg':{ext:/\.jpe?g$/i,valid:()=>data.subarray(0,3).toString('hex')==='ffd8ff'},
  'text/plain':{ext:/\.txt$/i,valid:()=>{try{new TextDecoder('utf-8',{fatal:true}).decode(data);return !data.includes(0)}catch{return false}}},
 };
 const rule=Object.hasOwn(types,mime)?types[mime]:null;
 check(rule&&rule.ext.test(name)&&rule.valid(),'Use PDF, PNG, JPEG ou TXT com extensão e conteúdo válidos.');
 return {filename:name,mime,data,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
}

export function saveEvidence(store,owner,p){
 store.risk(owner,p.riskId);
 const file=validateEvidenceFile(p),id=uid();
 store.transaction(()=>{
  store.run('INSERT INTO evidence_files VALUES(?,?,?,?,?,?,?,?,?)',id,owner,p.riskId,file.filename,file.mime,file.bytes,file.sha256,file.data,now());
  store.log(owner,p.riskId,'Evidência anexada',null,{fileId:id,filename:file.filename,sha256:file.sha256,bytes:file.bytes});
 });
 return {message:'Evidência simulada anexada.',id};
}
