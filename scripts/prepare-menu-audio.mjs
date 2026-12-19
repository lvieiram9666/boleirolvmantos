import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
const sources={"hover":"https://www.myinstants.com/media/sounds/gta-sa-menu.mp3","select":"https://www.myinstants.com/media/sounds/gta-menu.mp3"};
const dir=new URL('../assets/audio/',import.meta.url);
await mkdir(dir,{recursive:true});
const isMp3=b=>b.length>16&&b.length<2097152&&((b[0]===73&&b[1]===68&&b[2]===51)||(b[0]===255&&(b[1]&224)===224));
await Promise.all(Object.entries(sources).map(async ([kind,url])=>{
  const dest=new URL('gta-menu-'+kind+'.mp3',dir);
  try{const existing=await readFile(dest);if(isMp3(existing)){console.log('Audio local:',kind,existing.length);return;}}catch{}
  try{
    const res=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error('HTTP '+res.status);
    const bytes=Buffer.from(await res.arrayBuffer());
    if(!isMp3(bytes))throw Error('Resposta não é MP3');
    const temp=new URL('gta-menu-'+kind+'.tmp',dir);
    await writeFile(temp,bytes);await rename(temp,dest);
    console.log('Audio preparado:',kind,bytes.length);
  }catch(err){console.warn('Audio '+kind+' indisponível no build; fallback HTTP:',err.message);}
}));
