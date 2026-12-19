/* Preload each chosen sound once; play directly on the first genuine interaction. */
(function(){
  'use strict';
  const Audio=window.AudioContext||window.webkitAudioContext;
  const kinds=['hover','select','back'];
  const buffers={},media={};
  let ctx=null,master=null,voice=null,activeMedia=null,pressed=null;
  let lastHover=-Infinity,lastAction=-Infinity,lastKind='',lastTime=-Infinity;
  let resumeRequest=null,hoverBlocked=false,scheduledAt=0;
  try{if(Audio){ctx=new Audio({latencyHint:'interactive'});master=ctx.createGain();master.gain.value=1;master.connect(ctx.destination);}}catch{ctx=null;}
  // One early fetch per cue. Reuse its bytes for both decoded PCM and HTMLAudio fallback.
  for(const kind of kinds){
    const path=kind==='back'?'/assets/audio/gta-menu-back.mp3':'/api/menu-sounds/'+kind;
    fetch(path,{cache:'force-cache',credentials:'same-origin'}).then(async response=>{
      if(!response.ok)throw Error('Sound unavailable: '+kind);
      const bytes=await response.arrayBuffer();
      if(!bytes.byteLength)throw Error('Empty sound');
      const audio=new window.Audio();
      audio.preload='auto';audio.volume=1;
      audio.src=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
      audio.load();media[kind]=audio;
      if(ctx){
        try{buffers[kind]=await ctx.decodeAudioData(bytes);}catch{}
      }
    }).catch(error=>console.warn('[Boleiro audio]',kind,error.message));
  }
  function unlock(){
    hoverBlocked=false;
    if(!ctx||ctx.state==='running')return;
    // Retry resume from every genuine user activation, rather than holding a stale pending promise.
    try{
      const request=ctx.resume();
      resumeRequest=request;
      request.then(()=>{if(resumeRequest===request)resumeRequest=null;},()=>{if(resumeRequest===request)resumeRequest=null;});
    }catch{}
  }
  function stopVoice(){
    if(voice){try{voice.stop();}catch{}voice=null;}
    if(activeMedia){try{activeMedia.pause();activeMedia.currentTime=0;}catch{}activeMedia=null;}
  }
  function play(kind){
    const now=performance.now();
    if(kind==='hover'){
      if((hoverBlocked&&ctx?.state!=='running')||now-lastHover<60||now-lastAction<120)return;
      lastHover=now;
      if(ctx&&ctx.state!=='running'){hoverBlocked=true;return;}
    }else{
      if(kind===lastKind&&now-lastTime<40)return;
      lastAction=now;
      unlock();
    }
    if(!buffers[kind]&&!media[kind])return;
    lastKind=kind;lastTime=now;
    stopVoice();
    if(ctx&&buffers[kind]){
      try{
        const src=ctx.createBufferSource();
        src.buffer=buffers[kind];src.connect(master);voice=src;
        src.onended=()=>{src.disconnect();if(voice===src)voice=null;};
        scheduledAt=performance.now();
        // Scheduling synchronously inside pointerdown/click allows the first gesture to sound,
        // even when the browser resumes the context asynchronously.
        src.start(0);
        if(ctx.state!=='running'){
          setTimeout(()=>{if(voice===src&&ctx.state!=='running'){try{src.stop();}catch{}voice=null;}},300);
        }
        return;
      }catch{}
    }
    const audio=media[kind];
    if(!audio)return;
    try{
      activeMedia=audio;audio.currentTime=0;
      audio.play().catch(error=>{if(activeMedia===audio)activeMedia=null;if(kind==='hover'&&error?.name==='NotAllowedError')hoverBlocked=true;});
    }catch{}
  }
  if(ctx&&navigator.getAutoplayPolicy?.('audiocontext')==='allowed')unlock();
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
  // Unlock on the earliest permitted physical gesture.
  // The first intentional action also unlocks audio. Do not consume it silently.
  document.addEventListener('pointerdown',e=>{
    if(!e.isTrusted)return;
    unlock();
    if(e.pointerType!=='mouse'||e.button!==0)return;
    const target=control(e.target);
    if(!target||target.matches('select,input[type="radio"],input[type="checkbox"]')||e.target.closest('input,textarea,select,label'))return;
    const kind=isBack(target)?'back':'select';
    pressed={target,kind,time:performance.now()};
    play(kind);
  },true);
  document.addEventListener('pointerup',e=>{if(e.isTrusted&&e.pointerType!=='mouse')unlock();},true);
  document.addEventListener('keydown',e=>{if(e.isTrusted&&!e.repeat&&e.key!=='Escape')unlock();},true);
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
    const kind=isBack(target)?'back':'select';
    if(pressed&&pressed.target===target&&performance.now()-pressed.time<800){pressed=null;return;}
    pressed=null;
    play(kind);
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
