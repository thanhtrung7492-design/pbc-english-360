// Serve only publishable portal assets to an isolated local test browser.
// No checkout or filesystem copy is needed for the reference revision.
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',['--no-optional-locks',...args],{cwd:root,maxBuffer:128*1024*1024,windowsHide:true,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
const before='25a719a3267e4b87883fa16331bad17a6f307934';
const mime={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',ico:'image/x-icon',svg:'image/svg+xml',woff2:'font/woff2',woff:'font/woff',mp3:'audio/mpeg',wav:'audio/wav',mp4:'video/mp4',webm:'video/webm',json:'application/json',vtt:'text/vtt',glb:'model/gltf-binary'};
const additions=['exhibition.css','exhibition.js','campus-only.js','rooms-clean.js','room-9-4-clean.webp','room-9-6-clean.webp','room-9-4-detail.webp','room-9-6-detail.webp','story-media.js','story-media.css','festival-01.webp','festival-02.webp','festival-03.webp','english-club.webp','fashion-show.webp','story-q1.mp3','story-q2.mp3','club-since.mp3'].map(x=>'assets/v6_5/'+x);
export async function preview({baseline=false}={}){
  const names=baseline?git('ls-tree','--name-only','-r','-z',before):git('ls-files','-z');
  const allow=new Set(names.toString().split('\0').filter(Boolean));
  if(!baseline)for(const n of additions)allow.add(n);
  const prefix='/'+randomUUID()+'/';
  const server=createServer((req,res)=>{
    const end=code=>{res.writeHead(code);res.end()};
    try{
      if(!['GET','HEAD'].includes(req.method)||!req.url.startsWith(prefix))return end(404);
      let relative=decodeURIComponent(req.url.split('?')[0].slice(prefix.length));
      if(!allow.has(relative)||relative.includes('..')||relative.includes('\\')||relative.includes(':'))return end(404);
      const type=mime[relative.split('.').at(-1).toLowerCase()];
      if(!type)return end(404);
      const file=path.join(root,relative);
      let size,bytes;
      if(baseline){bytes=git('show',before+':'+relative);size=bytes.length}
      else{
        let p=root;
        for(const part of relative.split('/')){
          p=path.join(p,part);
          if(fs.lstatSync(p).isSymbolicLink())return end(403);
        }
        assert(fs.realpathSync.native(file)===file && file.startsWith(root));
        size=fs.statSync(file).size;
      }
      let start=0,stop=size-1;
      const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
      const headers={'Content-Type':type,'Cache-Control':'no-store','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'};
      if(match){
        start=Number(match[1]);if(match[2])stop=Math.min(stop,Number(match[2]));
        if(start>stop)return end(416);
        headers['Content-Range']='bytes '+start+'-'+stop+'/'+size;
      }
      headers['Content-Length']=stop-start+1;
      res.writeHead(match?206:200,headers);
      if(req.method==='HEAD')res.end();
      else if(bytes)res.end(bytes.subarray(start,stop+1));
      else {
        const stream=fs.createReadStream(file,{start,end:stop});
        res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);
      }
    }catch{if(!res.headersSent)end(404);else res.destroy()}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port+'/';
  return {origin,base:origin+prefix.slice(1),close(){server.closeAllConnections();server.close()}};
}
