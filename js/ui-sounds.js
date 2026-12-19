/* Original arcade-style interface sound; no game audio or external files. */
(function(){
  'use strict';
  const Audio=window.AudioContext||window.webkitAudioContext;
  const toggle=document.getElementById('storeSoundToggle');
  if(!Audio||!toggle)return;
  const key='boleiro-ui-sound-v1';
  let enabled=true,ctx=null,last=0;
  try{enabled=localStorage.getItem(key)!=='off';}catch{}
  function update(){
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.querySelector('span').textContent='Som das seleções: '+(enabled?'ligado':'desligado');
  }
  async function play(confirm){
    if(!enabled)return;
    const now=performance.now();
    if(now-last<90)return;
    last=now;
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
  toggle.hidden=false;update();
  toggle.addEventListener('click',()=>{
    enabled=!enabled;
    try{localStorage.setItem(key,enabled?'on':'off');}catch{}
    update();if(enabled)play(true);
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
