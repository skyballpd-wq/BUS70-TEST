/* Acknowledge physical activation, never the outcome of a request. */
(function(root,install){
  if(typeof module==='object'&&module.exports)module.exports=install;
  else install(root);
})(typeof window==='object'?window:this,function install(w){
  'use strict';
  const doc=w.document,selector='button,input[type=button],input[type=submit],[role=button],summary,a[href]';
  const option=doc.getElementById('tapSound'),key='bus70.tapSound';
  let audio,flash,expiry;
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
    w.clearTimeout(expiry);flash?.remove();flash=null;
  }
  function activate(e){
    if(!e.isTrusted||e.button>0||doc.hidden)return;
    const button=e.target?.closest?.(selector);
    if(!button||button.closest('[inert],[aria-disabled=true]')||button.matches(':disabled'))return;
    const rect=button.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return;
    clear();
    // A driver may tap the already-selected trip, or the handler may redraw it.
    // Paint once independently of the target. No second click, vibration or TTS.
    flash=doc.createElement('div');
    flash.className='bus70-tap-flash';
    flash.setAttribute('aria-hidden','true');
    Object.assign(flash.style,{top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',
      borderRadius:w.getComputedStyle(button).borderRadius});
    (button.closest('dialog[open]')||doc.body).append(flash);
    expiry=w.setTimeout(clear,520);
    tone();
  }
  doc.addEventListener('click',activate,true);
  w.addEventListener('scroll',clear,true);
  w.addEventListener('pagehide',()=>{clear();if(audio){audio.close().catch(()=>{});audio=null;}});
});
