/* Short menu sound from a public soundboard; synthesized fallback if the external audio is unavailable. */
(function(){
  'use strict';
  const Audio=window.AudioContext||window.webkitAudioContext;
  const toggle=document.getElementById('storeSoundToggle');
  if(!toggle)return;
  const key='boleiro-ui-sound-v1';
  let enabled=true,ctx=null,last=-Infinity;
  const menuSound=new window.Audio('https://www.myinstants.com/media/sounds/gta-sa-menu.mp3');
  const confirmSound=new window.Audio('https://www.myinstants.com/media/sounds/gta-san-andreas-menu-sound-1.mp3');
  for(const sound of [menuSound,confirmSound]){sound.preload='auto';sound.volume=.32;}
  let activeSound=null,playSequence=0;
  try{enabled=localStorage.getItem(key)!=='off';}catch{}
  function update(){
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.querySelector('span').textContent='Som das seleções: '+(enabled?'ligado':'desligado');
  }
  async function fallback(confirm){
    if(!enabled||!Audio)return;
    try{
      if(!ctx)ctx=new Audio();
      if(ctx.state==='suspended')await ctx.resume();
      if(!enabled||ctx.state!=='running')return;
      const start=ctx.currentTime;
      const osc=ctx.createOscillator(), gain=ctx.createGain(), filter=ctx.createBiquadFilter();
      const duration=confirm ? .105 : .075;
      osc.type='triangle';
      osc.frequency.setValueAtTime(confirm?520:390,start);
      osc.frequency.exponentialRampToValueAtTime(confirm?780:235,start+.037);
      osc.frequency.exponentialRampToValueAtTime(confirm?580:180,start+duration);
      filter.type='lowpass';filter.frequency.value=1900;filter.Q.value=.6;
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(.055,start+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
      osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();};
      osc.start(start);osc.stop(start+duration+.008);
    }catch{/* Audio restrictions must never interfere with purchases. */}
  }
  function play(confirm){
    if(!enabled)return;
    const now=performance.now();
    if(now-last<95)return;
    last=now;
    const sequence=++playSequence;
    try{
      if(activeSound){activeSound.pause();activeSound.currentTime=0;}
      const sound=confirm?confirmSound:menuSound;
      activeSound=sound;
      sound.currentTime=0;
      const playing=sound.play();
      if(playing)playing.catch(()=>{if(enabled&&sequence===playSequence)fallback(confirm);});
    }catch{fallback(confirm);}
  }
  toggle.hidden=false;update();
  toggle.addEventListener('click',()=>{
    enabled=!enabled;
    try{localStorage.setItem(key,enabled?'on':'off');}catch{}
    update();if(enabled){last=-Infinity;play(true);}else{playSequence++;if(activeSound)activeSound.pause();}
  });
  const selector='button,a[href],[data-open],[role="button"],summary';
  document.addEventListener('click',e=>{
    if(!e.isTrusted||!(e.target instanceof Element))return;
    const target=e.target.closest(selector);
    if(!target||target===toggle||target.closest('[disabled],[aria-disabled="true"]'))return;
    if(e.target.closest('input,select,textarea,label'))return;
    play(target.matches('#modalAddButton,[data-open],.product-shipping'));
  },true);
  document.addEventListener('change',e=>{
    if(e.isTrusted&&e.target instanceof Element&&e.target.matches('select,input[type="checkbox"],input[type="radio"]')&&!e.target.disabled)play(false);
  },true);
  document.addEventListener('keydown',e=>{
    if(!e.isTrusted||e.repeat||!['Enter',' '].includes(e.key)||!(e.target instanceof Element))return;
    if(e.target.matches('[role="button"]:not(button):not(a)')&&!e.target.closest('[aria-disabled="true"]'))play(true);
  },true);
})();
