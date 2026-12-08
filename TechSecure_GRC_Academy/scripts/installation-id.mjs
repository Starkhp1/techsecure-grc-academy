import {installationId} from '../src/installation.mjs';
if(!process.argv[2])throw new Error('Diretório de dados não informado.');
console.log(installationId(process.argv[2]));
