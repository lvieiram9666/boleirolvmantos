/* 4: hover; 5: select; uploaded Sample Focus MP3: back ONLY. */
(function(){
  'use strict';
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  const paths={hover:'/api/menu-sounds/hover?v=10',select:'/api/menu-sounds/select?v=10',back:'/assets/audio/gta-menu-back.mp3'};
  const media={},buffers={};
  let ctx=null,master=null,active=null,hoverVoice=null,actionVoice=null,actionUntil=0,lastHover=0,lastAction=0,lastKind='';
  try{if(AudioContextClass){ctx=new AudioContextClass({latencyHint:'interactive'});master=ctx.createGain();master.gain.value=1;master.connect(ctx.destination);}}catch{}
  for(const [kind,path] of Object.entries(paths)){
    const audio=new Audio();audio.preload='auto';audio.volume=1;audio.src=path;audio.load();media[kind]=audio;
    if(ctx)fetch(path,{cache:'force-cache',credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{buffers[kind]=b;}).catch(err=>console.warn('[Boleiro audio]',kind,err.message));
  }
  function unlock(){if(ctx&&ctx.state!=='running')try{ctx.resume().catch(()=>{});}catch{}}
  function stop(source){if(source)try{source.stop();}catch{}}
  function play(kind){
    const now=performance.now(),hover=kind==='hover';
    if(hover){if(now<actionUntil||now-lastHover<45)return;lastHover=now;}
    else{if(kind===lastKind&&now-lastAction<35)return;lastKind=kind;lastAction=now;unlock();stop(hoverVoice);stop(actionVoice);if(active){active.pause();active=null;}}
    if(ctx&&buffers[kind]&&(ctx.state==='running'||!hover)){
      try{
        const source=ctx.createBufferSource();source.buffer=buffers[kind];source.connect(master);
        if(hover){stop(hoverVoice);hoverVoice=source;}else{actionVoice=source;actionUntil=now+source.buffer.duration*1000;}
        source.onended=()=>{source.disconnect();if(hoverVoice===source)hoverVoice=null;if(actionVoice===source)actionVoice=null;};
        source.start(0);return;
      }catch{}
    }
    const audio=media[kind];if(!audio)return;
    if(hover&&audio.readyState<2)return;
    if(active&&active!==audio)active.pause();
    try{
      active=audio;audio.currentTime=0;
      if(!hover)actionUntil=now+(Number.isFinite(audio.duration)?audio.duration*1000:350);
      const start=audio.play();
      if(start)start.catch(()=>{if(active===audio)active=null;});
    }catch{}
  }
  const selector='button,a[href],[data-open],[role="button"],summary,select,input[type="radio"],input[type="checkbox"]';
  const backSelector='#closeProductModal,#closeCart,#clearCart,[data-remove-index],#highlightPrev,[data-cancel],[data-back],[data-close]';
  function control(node){if(!(node instanceof Element))return null;const target=node.closest(selector);return target&&!target.closest('[disabled],[aria-disabled="true"]')?target:null;}
  function isBack(target){
    if(target.matches(backSelector))return true;
    if(target.matches('#clubMenuToggle,#menuToggle')&&target.getAttribute('aria-expanded')==='true')return true;
    if(target.matches('[data-page]')){const current=document.querySelector('#catalogPagination .page-number.active');return Boolean(current&&Number(target.dataset.page)<Number(current.dataset.page));}
    const text=(target.getAttribute('aria-label')||target.textContent||'').trim();
    return /^(voltar|cancelar|fechar|anterior|remover)(\s|$)/i.test(text);
  }
  document.addEventListener('pointerdown',e=>{if(e.isTrusted)unlock();},true);
  document.addEventListener('pointerup',e=>{if(e.isTrusted)unlock();},true);
  document.addEventListener('pointerover',e=>{
    if(!e.isTrusted||e.pointerType!=='mouse')return;
    const target=control(e.target);if(target&&control(e.relatedTarget)!==target)play('hover');
  },true);
  document.addEventListener('click',e=>{
    if(!e.isTrusted||!(e.target instanceof Element))return;unlock();
    if(e.target.matches('#drawerBackdrop,#productModalBackdrop')){if(e.target.classList.contains('open'))play('back');return;}
    const target=control(e.target);
    if(!target||target.matches('select,input[type="radio"],input[type="checkbox"]')||e.target.closest('input,textarea,select,label'))return;
    play(isBack(target)?'back':'select');
  },true);
  document.addEventListener('change',e=>{if(e.isTrusted&&e.target instanceof Element&&e.target.matches('select,input[type="radio"],input[type="checkbox"]')&&!e.target.disabled)play('select');},true);
  document.addEventListener('keydown',e=>{
    if(!e.isTrusted||e.repeat)return;unlock();
    if(e.key==='Escape'&&document.querySelector('#productModalBackdrop.open,#drawerBackdrop.open,#clubMenu.open,#mainNav.open')){play('back');return;}
    if(['Enter',' '].includes(e.key)){const target=control(e.target);if(target?.matches('[role="button"]:not(button):not(a)'))play(isBack(target)?'back':'select');}
  },true);
  window.addEventListener('popstate',()=>{if(ctx?.state==='running')play('back');});
})();
