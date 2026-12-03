// Test fixture only. In-memory database, loopback only, known fictitious key.
import {createServer} from 'node:http';
import worker from '../src/index.js';
import {env} from './adapter.js';
const e=env();
const server=createServer(async(req,res)=>{
 try{
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>2000000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
 const body=chunks.length?Buffer.concat(chunks):undefined;
 const r=await worker.fetch(new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,body}),e);
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Test server error');}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
