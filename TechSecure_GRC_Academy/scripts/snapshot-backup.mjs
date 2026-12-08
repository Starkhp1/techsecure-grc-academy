import {DatabaseSync,backup} from 'node:sqlite';
import {existsSync,mkdirSync} from 'node:fs';
import path from 'node:path';
const target=path.resolve(process.argv[2]||'.');
const databasePath=path.join(target,'.data','academy.sqlite');
if(existsSync(databasePath)){
 const directory=path.join(target,'.data','backups');mkdirSync(directory,{recursive:true});
 const db=new DatabaseSync(databasePath,{readOnly:true});
 try{const result=db.prepare('PRAGMA quick_check').get();if(result.quick_check!=='ok')throw new Error('O banco precisa ser verificado antes da atualização.');const name='antes-atualizacao-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite';await backup(db,path.join(directory,name));console.log('Backup dos seus dados criado antes da atualização.')}finally{db.close()}
}else console.log('Nenhum banco anterior encontrado nesta pasta.');
