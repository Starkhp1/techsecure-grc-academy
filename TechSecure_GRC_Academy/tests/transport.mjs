import {Readable} from 'node:stream';
// Transporte em memória: exercita o mesmo handler HTTP sem abrir sockets no sandbox.
export function localRequest(app,pathname,{method='GET',headers={},body,remoteAddress='127.0.0.1'}={}){
 return new Promise((resolve,reject)=>{const req=Readable.from(body?[body]:[]);req.url=pathname;req.method=method;req.headers={host:'127.0.0.1:4387',...Object.fromEntries(Object.entries(headers).map(([k,v])=>[k.toLowerCase(),v]))};req.socket={remoteAddress};const res={headersSent:false,writeHead(status,h){this.status=status;this.headers=h;this.headersSent=true},end(value){const data=String(value);resolve({status:this.status,headers:{get:name=>Object.entries(this.headers).find(([k])=>k.toLowerCase()===name.toLowerCase())?.[1]},text:async()=>data,json:async()=>JSON.parse(data)})}};try{app.server.emit('request',req,res)}catch(e){reject(e)}})
}
