/* Exact Myinstants selections: 4 = hover, 5 = select, 1 = back. */
(function(){
  'use strict';
  const Audio=window.AudioContext||window.webkitAudioContext;
  const direct={"hover":"https://www.myinstants.com/media/sounds/gta-sa-menu.mp3","select":"https://www.myinstants.com/media/sounds/gta-menu.mp3","back":"https://www.myinstants.com/media/sounds/menu_click.mp3"};
  const buffers={},media={};
  let ctx=null,master=null,voice=null,activeMedia=null,resuming=null,pending=null,sequence=0,hoverBlocked=false;
  let lastHover=-Infinity,lastAction=-Infinity,lastKind='',lastTime=-Infinity;
  try{
    if(Audio){ctx=new Audio({latencyHint:'interactive'});master=ctx.createGain();master.gain.value=1;master.connect(ctx.destination);}
  }catch{ctx=null;}
  // Start all three downloads and decoding as soon as the page script is loaded.
  for(const kind of Object.keys(direct)){
    const path='/api/menu-sounds/'+kind;
    const audio=new window.Audio();audio.preload='auto';audio.volume=1;
    audio.addEventListener('error',()=>{if(audio.getAttribute('src')!==direct[kind]){audio.src=direct[kind];audio.load();}});
    audio.src=path;audio.load();media[kind]=audio;
    if(ctx)fetch(path,{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{buffers[kind]=buffer;}).catch(()=>{});
  }
  function stopVoice(){
    if(voice){try{voice.stop();}catch{}voice=null;}
    if(activeMedia){try{activeMedia.pause();activeMedia.currentTime=0;}catch{}activeMedia=null;}
  }
  function emit(kind){
    const id=++sequence;
    stopVoice();
    if(ctx?.state==='running'&&buffers[kind]){
      try{const src=ctx.createBufferSource();src.buffer=buffers[kind];src.connect(master);voice=src;src.onended=()=>{src.disconnect();if(voice===src)voice=null;};src.start();return;}catch{}
    }
    const audio=media[kind];
    // Do not enqueue a sound that would play late if the file has not loaded.
    if(!audio||(kind==='hover'&&audio.readyState<2))return;
    try{activeMedia=audio;audio.currentTime=0;const result=audio.play();if(result)result.catch(error=>{if(id===sequence&&activeMedia===audio)activeMedia=null;if(kind==='hover'&&error?.name==='NotAllowedError')hoverBlocked=true;});}catch{}
  }
  function unlock(){
    hoverBlocked=false;
    if(!ctx||ctx.state==='running'||resuming)return;
    try{resuming=ctx.resume().then(()=>{resuming=null;if(pending){const next=pending;pending=null;if(performance.now()-next.time<400)emit(next.kind);}},()=>{resuming=null;pending=null;});}catch{}
  }
  function play(kind){
    const now=performance.now();
    if(kind==='hover'){
      if((hoverBlocked&&ctx?.state!=='running')||now-lastHover<65||now-lastAction<150)return;
      lastHover=now;
    }else{
      if(kind===lastKind&&now-lastTime<40)return;
      lastAction=now;
    }
    lastKind=kind;lastTime=now;
    if(ctx&&ctx.state!=='running'&&buffers[kind]&&kind!=='hover'){
      pending={kind,time:now};unlock();return;
    }
    emit(kind);
  }
  // Respect browsers that already allow audible autoplay; no artificial click gate.
  if(ctx?.state==='running'||navigator.getAutoplayPolicy?.('audiocontext')==='allowed')unlock();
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
  document.addEventListener('pointerdown',e=>{if(e.isTrusted)unlock();},true);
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
