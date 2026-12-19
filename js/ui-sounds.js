/* Three short interface cues; game-menu audio references with distinct synthesized fallbacks. */
(function(){
  'use strict';
  const Audio=window.AudioContext||window.webkitAudioContext;
  const urls={
    hover:'https://www.myinstants.com/media/sounds/gta-sa-menu.mp3',
    select:'https://www.myinstants.com/media/sounds/gta-san-andreas-menu-sound-1.mp3',
    back:'https://www.myinstants.com/media/sounds/gta-menu.mp3'
  };
  const volume={hover:.18,select:.32,back:.26};
  const sounds={};
  for(const [kind,url] of Object.entries(urls)){
    const audio=new window.Audio(url);audio.preload='auto';audio.volume=volume[kind];sounds[kind]=audio;
  }
  let unlocked=false,ctx=null,active=null,timer=null,sequence=0,lastHover=-Infinity,lastAction=-Infinity;
  const selector='button,a[href],[data-open],[role="button"],summary,select,input[type="radio"],input[type="checkbox"]';
  const backSelector='#closeProductModal,#closeCart,#clearCart,[data-remove-index],#highlightPrev,.footer-top-float,[data-cancel],[data-back],[data-close]';
  function unlock(){
    unlocked=true;
    try{if(Audio&&!ctx)ctx=new Audio();if(ctx?.state==='suspended')ctx.resume().catch(()=>{});}catch{}
  }
  function fallback(kind){
    if(!ctx||ctx.state!=='running')return;
    try{
      const settings={hover:[420,290,200,.065,.035],select:[470,800,650,.13,.075],back:[530,220,115,.15,.06]}[kind];
      const [from,mid,to,duration,level]=settings;
      const start=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
      osc.type='triangle';osc.frequency.setValueAtTime(from,start);osc.frequency.exponentialRampToValueAtTime(mid,start+duration*.4);osc.frequency.exponentialRampToValueAtTime(to,start+duration);
      filter.type='lowpass';filter.frequency.value=1800;
      gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(level,start+.005);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();};osc.start();osc.stop(start+duration+.008);
    }catch{}
  }
  function play(kind){
    if(!unlocked)return;
    const now=performance.now();
    if(kind==='hover'){
      if(now-lastHover<130||now-lastAction<260)return;
      lastHover=now;
    }else{
      if(now-lastAction<95)return;
      lastAction=now;
    }
    const id=++sequence;
    if(timer)clearTimeout(timer);
    try{
      if(active){active.pause();active.currentTime=0;}
      active=sounds[kind];active.currentTime=0;
      const result=active.play();
      if(result)result.then(()=>{
        if(id!==sequence)return;
        timer=setTimeout(()=>{if(id===sequence)active.pause();},kind==='hover'?230:420);
      }).catch(()=>{if(id===sequence)fallback(kind);});
    }catch{fallback(kind);}
  }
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
  document.addEventListener('pointerdown',e=>{if(e.isTrusted)unlock();},true);
  document.addEventListener('pointerover',e=>{
    if(!e.isTrusted||e.pointerType!=='mouse')return;
    const target=control(e.target);
    if(!target||control(e.relatedTarget)===target)return;
    play('hover');
  },true);
  document.addEventListener('click',e=>{
    if(!e.isTrusted||!(e.target instanceof Element))return;
    unlock();
    if(e.target.matches('#drawerBackdrop,#productModalBackdrop')){if(e.target.classList.contains('open'))play('back');return;}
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
      const target=control(e.target);
      if(target?.matches('[role="button"]:not(button):not(a)')){unlock();play(isBack(target)?'back':'select');}
    }
  },true);
  window.addEventListener('popstate',()=>play('back'));
})();
