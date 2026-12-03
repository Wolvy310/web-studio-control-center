// Restricted ZIP reader: central directory, CRC32, bounded streaming inflation.
export async function readZip(buf){
 const a=new Uint8Array(buf),v=new DataView(buf); if(a.length<22||a.length>250000)throw Error('ZIP trop volumineux ou invalide.');
 const u=(p)=>v.getUint16(p,true),d=(p)=>v.getUint32(p,true);let e=-1;for(let p=a.length-22;p>=Math.max(0,a.length-65557);p--)if(d(p)===0x06054b50&&p+22+u(p+20)===a.length){e=p;break;}if(e<0||u(e+4)||u(e+6)||u(e+8)!==u(e+10))throw Error('ZIP non pris en charge.');
 const n=u(e+10),off=d(e+16),size=d(e+12);if(n<1||n>8||off+size!==e)throw Error('1 à 8 fichiers HTML attendus.');
 let p=off,total=0;const files=[],seen=new Set();const decoder=new TextDecoder('utf-8',{fatal:true});
 const crc=(b)=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 for(let k=0;k<n;k++){
 if(p+46>e||d(p)!==0x02014b50)throw Error('Répertoire ZIP invalide.');const flag=u(p+8),method=u(p+10),check=d(p+16),compressed=d(p+20),plain=d(p+24),nl=u(p+28),xl=u(p+30),cl=u(p+32),pos=d(p+42),end=p+46+nl+xl+cl;
 if(end>e||u(p+34)||flag&~(0x800|0x8|0x6)||![0,8].includes(method)||((d(p+38)>>>16)&0xf000)===0xa000)throw Error('ZIP non pris en charge.');
 const name=decoder.decode(a.slice(p+46,p+46+nl));if(!/^[a-z0-9][a-z0-9_-]{0,60}\.html$/.test(name)||seen.has(name))throw Error('Seules les pages HTML à la racine sont acceptées.');seen.add(name);total+=plain;if(total>180000)throw Error('Décompression limitée à 180 Ko.');
 if(pos+30>off||d(pos)!==0x04034b50||u(pos+6)!==flag||u(pos+8)!==method)throw Error('En-tête ZIP invalide.');const start=pos+30+u(pos+26)+u(pos+28);if(start+compressed>off||decoder.decode(a.slice(pos+30,pos+30+u(pos+26)))!==name)throw Error('Fichier ZIP incohérent.');
 let bytes=a.slice(start,start+compressed);if(method===8){const r=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],len=0;while(true){const {done,value}=await r.read();if(done)break;len+=value.length;if(len>plain){await r.cancel();throw Error('Décompression incohérente.');}parts.push(value);}bytes=new Uint8Array(len);let j=0;for(const part of parts){bytes.set(part,j);j+=part.length;}}
 if(bytes.length!==plain||crc(bytes)!==check)throw Error('Fichier ZIP corrompu.');files.push({name,html:decoder.decode(bytes)});p=end;
 }
 if(p!==e)throw Error('Répertoire ZIP incohérent.');return files;
}
