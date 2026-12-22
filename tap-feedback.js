/* Acknowledge physical activation, never the outcome of a request. */
(function(root,install){
  if(typeof module==='object'&&module.exports)module.exports=install;
  else install(root);
})(typeof window==='object'?window:this,function install(w){
  'use strict';
  const doc=w.document,selector='button,input[type=button],input[type=submit],[role=button],summary,a[href]';
  const option=doc.getElementById('tapSound'),key='bus70.tapSound';
  let audio,flash,frame;
  if(option){
    try{option.checked=w.localStorage.getItem(key)!=='off';}catch(_){}
    option.addEventListener('change',()=>{
      try{w.localStorage.setItem(key,option.checked?'on':'off');}catch(_){}
      if(option.checked)tone();
    });
  }
  function tone(){
    const Context=w.AudioContext||w.webkitAudioContext;
    if(!Context||option&&!option.checked)return;
    try{
      if(!audio||audio.state==='closed')audio=new Context();
      if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{});
      const oscillator=audio.createOscillator(),envelope=audio.createGain(),at=audio.currentTime;
      oscillator.type='sine';
      oscillator.frequency.setValueAtTime(880,at);
      oscillator.frequency.exponentialRampToValueAtTime(610,at+.068);
      envelope.gain.setValueAtTime(.0001,at);
      envelope.gain.exponentialRampToValueAtTime(.12,at+.006);
      envelope.gain.exponentialRampToValueAtTime(.0001,at+.078);
      oscillator.connect(envelope);envelope.connect(audio.destination);
      oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};
      oscillator.start(at);oscillator.stop(at+.08);
    }catch(_){/* Muted or unsupported audio must not interfere with a control. */}
  }
  function clear(){
    if(frame!=null)w.cancelAnimationFrame(frame);
    frame=null;
    flash?.cancel();
    flash=null;
  }
  function activate(e){
    if(!e.isTrusted||e.button>0||doc.hidden)return;
    const button=e.target?.closest?.(selector);
    if(!button||button.closest('[inert],[aria-disabled=true]')||button.matches(':disabled'))return;
    const rect=button.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return;
    clear();
    tone();
    // Press feedback belongs to the original control, never to screen coordinates.
    // Let click handlers finish first. Skip a stale or replaced control before paint.
    if(!button.animate||!w.requestAnimationFrame)return;
    const start=w.performance.now();
    frame=w.requestAnimationFrame(()=>{
      frame=null;
      const remaining=180-(w.performance.now()-start);
      if(remaining<=0||doc.hidden||!button.isConnected||button.matches(':disabled'))return;
      const now=button.getBoundingClientRect();
      if(now.left!==rect.left||now.top!==rect.top||now.width!==rect.width||now.height!==rect.height)return;
      if(!button.contains(doc.elementFromPoint(now.left+now.width/2,now.top+now.height/2)))return;
      // A brief static inset preserves keyboard focus and needs no motion or timeout.
      const ring=w.matchMedia?.('(forced-colors: active)').matches
        ? {outline:'3px solid Highlight',outlineOffset:'-4px'}
        : {boxShadow:'inset 0 0 0 3px #ffc13f,inset 0 0 0 5px #043c5c'};
      const effect=button.animate([ring,ring],{id:'bus70-tap-flash',duration:remaining,fill:'none'});
      flash=effect;
      effect.onfinish=()=>{if(flash===effect)flash=null;};
    });
  }
  doc.addEventListener('click',activate,true);
  doc.addEventListener('visibilitychange',clear,true);
  w.addEventListener('scroll',clear,true);
  w.addEventListener('resize',clear,true);
  w.addEventListener('pagehide',()=>{clear();if(audio){audio.close().catch(()=>{});audio=null;}});
});
