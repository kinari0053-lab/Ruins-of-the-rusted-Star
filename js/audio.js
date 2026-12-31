/* Web Audio による効果音・BGM */
import {hooks} from './core/store.js';
import {pick, rnd} from './core/util.js';

/* ===== サウンド（Web Audio で全生成） ===== */
const AudioSys={
  ac:null,muted:false,vol:{master:.7,sfx:.8,bgm:.55},last:{},mode:null,step:0,next:0,
  init(){
    if(this.ac){if(this.ac.state==='suspended')this.ac.resume();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    const a=this.ac=new AC();
    this.comp=a.createDynamicsCompressor();this.comp.connect(a.destination);
    this.master=a.createGain();this.master.connect(this.comp);
    this.sfxG=a.createGain();this.sfxG.connect(this.master);
    this.bgmG=a.createGain();this.bgmG.connect(this.master);
    const n=a.sampleRate;this.noiseBuf=a.createBuffer(1,n,n);
    const d=this.noiseBuf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    this.apply();
  },
  apply(){
    if(!this.ac)return;
    this.master.gain.value=this.muted?0:this.vol.master;
    this.sfxG.gain.value=this.vol.sfx;this.bgmG.gain.value=this.vol.bgm;
  },
  tone(f,dur,type='sine',vol=.2,slide=0,when=0,bus){
    const a=this.ac;if(!a)return;const t=when||a.currentTime;
    const o=a.createOscillator(),g=a.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(bus||this.sfxG);o.start(t);o.stop(t+dur+.02);
  },
  noise(dur,vol=.2,freq=1500,type='bandpass',slide=0,when=0,bus){
    const a=this.ac;if(!a)return;const t=when||a.currentTime;
    const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
    s.buffer=this.noiseBuf;f.type=type;f.frequency.setValueAtTime(freq,t);
    if(slide)f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*slide),t+dur);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(f);f.connect(g);g.connect(bus||this.sfxG);s.start(t,Math.random()*.4);s.stop(t+dur+.02);
  },
  play(name){
    if(!this.ac||this.muted)return;
    const now=performance.now();if(now-(this.last[name]||0)<45)return;this.last[name]=now;
    const T=(...p)=>this.tone(...p),N=(...p)=>this.noise(...p),t=this.ac.currentTime;
    switch(name){
      case'scythe':N(.22,.26,1400,'bandpass',.4);T(880,.2,'sawtooth',.05,.45);break;
      case'lance':N(.2,.3,2000,'highpass',.3);T(120,.2,'square',.12,3);break;
      case'bash':N(.14,.34,450,'lowpass');T(330,.16,'square',.09,.5);T(1180,.1,'triangle',.05);break;
      case'throw':N(.18,.18,1200,'bandpass',3);T(520,.14,'square',.05,1.8);break;
      case'mortar':N(.3,.45,500,'lowpass',.25);T(150,.3,'sine',.35,.4);break;
      case'flame':N(.14,.2,700,'lowpass',1.4);break;
      case'tesla':N(.1,.16,5000,'highpass');T(rnd(900,1500),.08,'sawtooth',.06,.4);break;
      case'slash':N(.16,.28,900,'bandpass',5);T(520,.09,'triangle',.06,2);break;
      case'heave':N(.28,.3,420,'bandpass',.4);T(150,.22,'sawtooth',.08,.6);break;
      case'hammer':N(.3,.55,500,'lowpass',.2);T(62,.34,'sine',.5,.35);T(240,.08,'square',.08,.4);break;
      case'spin':N(.3,.2,1800,'bandpass',3);T(700,.28,'triangle',.06,1.5);break;
      case'chain':for(let i=0;i<5;i++)T(1500+i*260,.04,'square',.04,0,t+i*.025);N(.12,.14,3000,'highpass');break;
      case'arrow':N(.1,.2,2200,'bandpass',2);T(420,.1,'triangle',.14,.35);break;
      case'gun':N(.06,.26,1600,'lowpass',.3);T(230,.07,'square',.1,.35);break;
      case'shotgun':N(.28,.6,1100,'lowpass',.15);T(95,.2,'sawtooth',.24,.3);break;
      case'sniper':N(.4,.5,2600,'lowpass',.1);T(1400,.3,'sawtooth',.09,.08);T(80,.3,'sine',.3,.4);break;
      case'cannon':N(.6,.45,700,'lowpass',.3);T(120,.55,'sawtooth',.28,.3);T(900,.5,'sine',.16,.25);break;
      case'saw':T(rnd(92,104),.09,'sawtooth',.11);N(.07,.1,2400,'bandpass',1);break;
      case'overheat':N(.9,.3,3200,'highpass',.3);T(400,.5,'sawtooth',.08,.25);break;
      case'reload':T(700,.04,'square',.07);T(480,.05,'square',.07,0,t+.09);break;
      case'ready':T(880,.09,'triangle',.12);T(1320,.14,'triangle',.1,0,t+.07);break;
      case'charge':T(180+(typeof hooks.G!=='undefined'&&hooks.G.player?hooks.G.player.charge*520:0),.07,'triangle',.06,1.2);break;
      case'shield':T(520,.25,'sine',.14,1.8);T(1040,.2,'sine',.07,1.5);break;
      case'nova':T(200,.5,'sine',.3,4);N(.5,.3,1500,'bandpass',.5);break;
      case'wave':N(.22,.2,2600,'bandpass',2);T(660,.22,'sine',.14,.5);break;
      case'wire':N(.14,.2,3200,'highpass');T(600,.18,'sawtooth',.1,2.6);break;
      case'warp':T(1200,.2,'sine',.18,.25);T(300,.22,'triangle',.12,4,t+.04);N(.18,.14,2000,'bandpass',3);break;
      case'dash':N(.24,.32,700,'bandpass',5);T(160,.18,'sawtooth',.1,2);break;
      case'haste':[440,660,990,1320].forEach((f,i)=>T(f,.25,'triangle',.1,1.3,t+i*.05));break;
      case'perfect':T(1568,.3,'sine',.18);T(2349,.4,'sine',.12,0,t+.06);break;
      case'nope':T(200,.12,'square',.06,.7);break;
      case'clang':[1180,1770,2630,3390].forEach((f,i)=>T(f*rnd(.97,1.03),.22-i*.03,'square',.05));N(.05,.2,5000,'highpass');break;
      case'hit':N(.09,.35,700,'lowpass');T(190,.11,'square',.14,.4);break;
      case'crit':N(.14,.4,2500,'bandpass',.3);T(880,.2,'sawtooth',.12,.25);T(1760,.25,'sine',.14,.5);break;
      case'kill':N(.35,.35,1200,'lowpass',.2);T(330,.3,'sawtooth',.14,.2);T(1300,.18,'square',.05,.4);break;
      case'jump':T(230,.14,'triangle',.18,2.1);break;
      case'land':N(.08,.22,350,'lowpass');T(90,.09,'sine',.2,.5);break;
      case'dodge':N(.2,.2,600,'bandpass',4);break;
      case'hurt':T(260,.25,'sawtooth',.24,.3);N(.15,.3,500,'lowpass');break;
      case'pick':[523,659,784,1047,1319].forEach((f,i)=>T(f,.4,'triangle',.14,0,t+i*.06));break;
      case'bossIn':T(55,2.2,'sawtooth',.35,.6);T(41,2.4,'sine',.45);N(2,.3,180,'lowpass',.4);T(110,1.4,'square',.08,.5,t+.5);break;
      case'bossAtk':T(85,.45,'sawtooth',.3,.45);N(.4,.35,400,'lowpass',.3);break;
      case'warn':T(740,.08,'square',.05);break;
      case'shot':T(900,.12,'square',.08,.3);N(.06,.12,3000,'highpass');break;
      case'boom':N(.55,.55,900,'lowpass',.12);T(70,.5,'sine',.4,.4);break;
      case'zap':N(.18,.3,4000,'highpass');T(1500,.15,'sawtooth',.1,.1);break;
      case'steam':N(.5,.22,3500,'highpass',.4);break;
      case'clear':[392,523,659,784,1047].forEach((f,i)=>{T(f,.7,'triangle',.16,0,t+i*.13);T(f/2,.7,'sine',.1,0,t+i*.13);});break;
      case'over':[330,262,208,156].forEach((f,i)=>T(f,.8,'sawtooth',.12,.9,t+i*.3));break;
    }
  },
  music(m){if(this.mode!==m){this.mode=m;this.step=0;this.next=0;}},
  tick(){
    const a=this.ac;if(!a||!this.mode||this.muted)return;
    const m=this.mode,boss=m==='boss'||m==='final';
    const len=m==='final'?.125:boss?.15:.34;
    if(this.next<a.currentTime)this.next=a.currentTime+.05;
    while(this.next<a.currentTime+.2){
      const s=this.step++,t=this.next,B=this.bgmG;this.next+=len;
      const root=m==='final'?49:boss?55:[55,49,58.3,46.2,61.7][(typeof hooks.G!=='undefined'?hooks.G.stage:0)%5];
      const scale=[1,1.189,1.335,1.498,1.587,2,2.378];
      if(boss){
        if(s%4===0){this.tone(110,.18,'sine',.5,.3,t,B);}
        if(s%8===4){this.noise(.12,.22,1800,'bandpass',0,t,B);}
        if(s%2===1)this.noise(.03,.08,7000,'highpass',0,t,B);
        const prog=[1,1,1.189,.891][Math.floor(s/16)%4];
        if(s%2===0)this.tone(root*prog*(s%16>11?1.5:1),len*1.7,'sawtooth',.16,0,t,B);
        if(Math.floor(s/32)%2===1||m==='final')this.tone(root*4*prog*scale[[0,3,5,3,1,4,6,2][s%8]],len*.9,'square',.045,0,t,B);
      }else{
        if(s%16===0){this.tone(root,len*16,'sine',.22,0,t,B);this.tone(root*1.5,len*15,'triangle',.07,0,t,B);this.noise(len*14,.035,300,'lowpass',2,t,B);}
        if(s%4===2&&Math.random()<.7)this.tone(root*4*pick(scale),1.3,'triangle',.07,0,t,B);
        if(s%8===0)this.tone(70,.25,'sine',.2,.5,t,B);
        if(s%8===5)this.tone(2400,.05,'square',.012,.5,t,B);
      }
    }
  }
};

export {AudioSys};
