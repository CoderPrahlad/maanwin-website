// Synthesize short cues locally. Audio starts only after the browser allows playback.
export function flightAudio(button){
  let ctx,master,noise,previous='';
  const effects=document.querySelector('#pref-sound'),tune=document.querySelector('#pref-music');
  const music=new Audio('/flight/music.mp3');
  music.loop=true;
  music.volume=.90;
  function playMusic(){
    if(tune.checked && music.paused)music.play().catch(()=>{});
  }
  function sync(){
    const playing=effects.checked;
    button.setAttribute('aria-pressed',String(!!playing));
    button.title=playing?'Mute sound effects':'Enable sound effects';
    button.setAttribute('aria-label',button.title);
  }
  function unlock(){
    playMusic();
    if(!effects.checked||!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();
      master=ctx.createGain();
      master.gain.value=effects.checked ? .45 : 0;
      master.connect(ctx.destination);
      ctx.onstatechange=sync;
      noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*2),ctx.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(ctx.state!=='running')ctx.resume().then(sync).catch(sync);
    sync();
  }
  function gesture(event){
    if(button.contains(event.target))playMusic();
    else unlock();
  }
  music.addEventListener('playing',sync);
  music.addEventListener('pause',sync);
  window.addEventListener('pagehide',()=>music.pause());
  window.addEventListener('pageshow',playMusic);
  document.addEventListener('pointerup',gesture);
  document.addEventListener('pointerdown',gesture);
  document.addEventListener('keydown',gesture);
  button.onclick=()=>{
    effects.checked=!effects.checked;
    effects.dispatchEvent(new Event('change'));
  };
  effects.onchange=()=>{
    if(master)master.gain.setTargetAtTime(effects.checked ? .45 : 0,ctx.currentTime,.012);
    if(effects.checked)unlock();
    sync();
  };
  tune.onchange=()=>{
    if(tune.checked)playMusic();
    else music.pause();
  };
  // This module loads after authentication, often after the initial pageshow.
  playMusic();
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)playMusic();
  });
  function sweep(type,from,to,length,level,delay=0){
    const start=ctx.currentTime+delay,end=start+length;
    const wind=type==='bandpass'||type==='lowpass';
    const source=wind?ctx.createBufferSource():ctx.createOscillator();
    const stage=wind?ctx.createBiquadFilter():source;
    if(wind){
      source.buffer=noise;
      source.connect(stage);
      stage.Q.value=.85;
    }
    stage.type=type;
    stage.frequency.setValueAtTime(from,start);
    stage.frequency.exponentialRampToValueAtTime(to,end);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(level,start+length*.16);
    amp.gain.exponentialRampToValueAtTime(.0001,end);
    stage.connect(amp).connect(master);
    source.start(start);
    source.stop(end);
  }
  sync();
  return {update(phase,seconds){
    const cue=phase==='waiting'?phase+seconds:phase;
    if(!effects.checked||ctx?.state!=='running'||document.hidden||cue===previous)return;
    previous=cue;
    if(phase==='waiting'){
      sweep('sine',seconds===1?990:660,520,.24,.24);
    }else if(phase==='flying'){
      sweep('triangle',100,540,1.15,.23);
      sweep('bandpass',260,2000,1.4,.45);
    }else{
      sweep('lowpass',1400,85,1.6,.85);
      sweep('triangle',285,45,.95,.36);
      sweep('bandpass',4200,250,1.85,.72,.08);
    }
  }};
}
