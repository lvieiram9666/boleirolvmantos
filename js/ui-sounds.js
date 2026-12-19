/* Three distinct original arcade-style cues. PCM is generated locally, never downloaded. */
(function(){
  'use strict';
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  const rate=44100, tau=Math.PI*2;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const env=(t,d,a=.002)=>clamp(t/a,0,1)*Math.pow(clamp(1-t/d,0,1),2);
  function chirp(t,start,end,d){return Math.sin(tau*(start*t+(end-start)*t*t/(2*d)));}
  function tone(t,f,d){return (Math.sin(tau*f*t)+.24*Math.sin(tau*f*2*t))*env(t,d);}
  function make(kind,d){
    const arr=new Float32Array(Math.ceil(rate*d));
    let noise=0,seed=23017,peak=0;
    for(let i=0;i<arr.length;i++){
      const t=i/rate;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const white=seed/2147483648-1;
      const previous=noise;noise=.72*noise+.28*white;
      let y=0;
      if(kind==='hover'){
        // Dry, metallic tick: a single short downward click.
        y=(.72*chirp(t,1120,540,d)+.36*(noise-previous)*Math.exp(-t*100))*env(t,d,.001);
      }else if(kind==='select'){
        // Bright, two-stage ascending confirmation, with an initial sharp attack.
        y=.60*tone(t,540,.075)+.16*chirp(t,900,1550,.055)*env(t,.04);
        if(t>=.037)y+=.68*tone(t-.037,940,.105);
      }else{
        // Low hollow falling pulse, clearly distinct from both other cues.
        const phase=tau*(350*t+(115-350)*t*t/(2*d));
        y=(.72*Math.sin(phase)+.20*Math.sin(phase*2)+.08*noise)*env(t,d,.003);
        if(t>=.048)y+=.20*chirp(t-.048,210,95,.08)*env(t-.048,.08);
      }
      arr[i]=y;peak=Math.max(peak,Math.abs(y));
    }
    if(peak)for(let i=0;i<arr.length;i++)arr[i]*=.88/peak;
    return arr;
  }
  const pcm={hover:make('hover',.055),select:make('select',.142),back:make('back',.16)};
  let ctx=null,master=null,buffers=null,voice=null,pending=null,resuming=null,lastHover=-Infinity,lastAction=-Infinity,lastKind='',lastTime=-Infinity;
  function init(){
    if(ctx)return;
    try{ctx=new Audio({latencyHint:'interactive'});}catch{ctx=new Audio();}
    master=ctx.createGain();
    master.gain.value=.5;
    master.connect(ctx.destination);
    buffers={};
    for(const [kind,samples] of Object.entries(pcm)){
      const b=ctx.createBuffer(1,samples.length,rate);
      b.getChannelData(0).set(samples);buffers[kind]=b;
    }
  }
  function emit(kind){
    if(!ctx||ctx.state!=='running')return;
    try{
      if(voice){try{voice.stop();}catch{}}
      const src=ctx.createBufferSource();src.buffer=buffers[kind];src.connect(master);
      voice=src;src.onended=()=>{src.disconnect();if(voice===src)voice=null;};
      src.start(0);
    }catch{}
  }
  function unlock(){
    try{
      init();
      if(ctx.state==='running'){if(pending){const kind=pending;pending=null;emit(kind);}return;}
      if(resuming)return;
      resuming=ctx.resume().then(()=>{
        resuming=null;
        if(pending&&ctx.state==='running'){const kind=pending;pending=null;emit(kind);}
      },()=>{resuming=null;pending=null;});
    }catch{}
  }
  function play(kind){
    const now=performance.now();
    if(kind==='hover'){
      if(!ctx||ctx.state!=='running'||now-lastHover<65||now-lastAction<150)return;
      lastHover=now;
    }else{
      if(kind===lastKind&&now-lastTime<40)return;
      lastAction=now;
    }
    lastKind=kind;lastTime=now;
    if(ctx?.state==='running'){emit(kind);return;}
    if(kind!=='hover'){pending=kind;unlock();}
  }
  const selector='button,a[href],[data-open],[role="button"],summary,select,input[type="radio"],input[type="checkbox"]';
  const backSelector='#closeProductModal,#closeCart,#clearCart,[data-remove-index],#highlightPrev,.footer-top-float,[data-cancel],[data-back],[data-close],a[href="#vitrine"]';
  function control(node){
    if(!(node instanceof Element))return null;
    const target=node.closest(selector);
    return target&&!target.closest('[disabled],[aria-disabled="true"]')?target:null;
  }
  function isBack(target){
    if(target.matches(backSelector))return true;
    if(target.matches('#clubMenuToggle,#menuToggle')&&target.getAttribute('aria-expanded')==='true')return true;
    if(target.matches('[data-page]')){
      const current=document.querySelector('#catalogPagination .page-number.active');
      return Boolean(current&&Number(target.dataset.page)<Number(current.dataset.page));
    }
    const text=(target.getAttribute('aria-label')||target.textContent||'').trim();
    return /^(voltar|cancelar|fechar|anterior|remover)(\s|$)/i.test(text);
  }
  // Unlock at the earliest permitted physical gesture; no fetch, decode, timer or remote audio on selection.
  document.addEventListener('pointerdown',e=>{if(e.isTrusted)unlock();},true);
  document.addEventListener('pointerover',e=>{
    if(!e.isTrusted||e.pointerType!=='mouse')return;
    const target=control(e.target);
    if(target&&control(e.relatedTarget)!==target)play('hover');
  },true);
  document.addEventListener('click',e=>{
    if(!e.isTrusted||!(e.target instanceof Element))return;
    unlock();
    if(e.target.matches('#drawerBackdrop,#productModalBackdrop')){
      if(e.target.classList.contains('open'))play('back');
      return;
    }
    const target=control(e.target);
    if(!target||target.matches('select,input[type="radio"],input[type="checkbox"]')||e.target.closest('input,textarea,select,label'))return;
    play(isBack(target)?'back':'select');
  },true);
  document.addEventListener('change',e=>{
    if(e.isTrusted&&e.target instanceof Element&&e.target.matches('select,input[type="radio"],input[type="checkbox"]')&&!e.target.disabled){unlock();play('select');}
  },true);
  document.addEventListener('keydown',e=>{
    if(!e.isTrusted||e.repeat)return;
    if(e.key==='Escape'&&document.querySelector('#productModalBackdrop.open,#drawerBackdrop.open,#clubMenu.open,#mainNav.open')){unlock();play('back');return;}
    if(['Enter',' '].includes(e.key)){
      unlock();
      const target=control(e.target);
      if(target?.matches('[role="button"]:not(button):not(a)'))play(isBack(target)?'back':'select');
    }
  },true);
  window.addEventListener('popstate',()=>{if(ctx?.state==='running'&&performance.now()-lastAction>120)play('back');});
})();
