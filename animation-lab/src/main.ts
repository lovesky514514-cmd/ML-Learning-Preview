import {Player, Stage, Vector2} from '@motion-canvas/core';
import project from './project?project';
import {beats,DURATION} from './model';
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const stageHost=$('stage'),start=$<HTMLButtonElement>('start'),play=$<HTMLButtonElement>('play'),restart=$<HTMLButtonElement>('restart'),seek=$<HTMLInputElement>('seek'),speed=$<HTMLSelectElement>('speed'),subtitle=$('subtitle'),loading=$('loading'),voice=$<HTMLButtonElement>('narrate');
const isPortrait=window.matchMedia("(max-width: 640px) and (orientation: portrait)").matches;
if(isPortrait)document.body.dataset.portrait="true";
const settings={size:isPortrait?new Vector2(720,1000):new Vector2(1280,720),resolutionScale:1,fps:30,range:[0,Infinity] as [number,number],audioOffset:0};
const stage=new Stage();
stage.configure({...settings,background:'#fbf9f1'});
stage.finalBuffer.setAttribute('aria-label','反向传播动态图形');
stage.finalBuffer.setAttribute('role','img');
stageHost.prepend(stage.finalBuffer);
const player=new Player(project,settings,{loop:false,muted:true},0);
let ready=false,playing=false,current=0,duration=DURATION,enabled=true,spoken=-1,active:SpeechSynthesisUtterance|null=null,started=false;
const status=$('voice-status');
function stopVoice(){if(active&&window.speechSynthesis)window.speechSynthesis.cancel();active=null;spoken=-1;}
function speak(index:number){
 if(!enabled||!playing||spoken===index||!window.speechSynthesis)return;
 stopVoice();spoken=index;
 const choices=speechSynthesis.getVoices(),zh=choices.find(v=>/^zh[-_]CN$/i.test(v.lang))??choices.find(v=>/^zh/i.test(v.lang));
 if(!zh){status.hidden=false;status.textContent='设备未提供中文语音，仍可观看完整字幕。';return;}
 status.hidden=true;
 const u=new SpeechSynthesisUtterance(beats[index][2]);u.lang='zh-CN';u.voice=zh;u.rate=Math.min(2,Number(speed.value)*1.07);active=u;
 u.onend=()=>{if(active===u)active=null;};u.onerror=()=>{if(active===u)active=null;};
 speechSynthesis.speak(u);
}
function timeStr(t:number){const s=Math.floor(t);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function renderControls(){
 const index=beats.findIndex(b=>current<b[1]);const cue=index<0?beats.length-1:index;
 if(subtitle.dataset.cue!==String(cue)){subtitle.textContent=beats[cue][2];subtitle.dataset.cue=String(cue);}
 seek.value=String(current);
 $('time').textContent=timeStr(current)+' / '+timeStr(duration);
 document.querySelectorAll<HTMLButtonElement>('.moments button').forEach((b,i,all)=>b.setAttribute('aria-current',String(current>=Number(b.dataset.time)&&(i===all.length-1||current<Number(all[i+1].dataset.time)))));
 start.hidden=started||current>.05;play.textContent=playing?'Ⅱ 暂停':current>=duration-.1?'▶ 重播':'▶ 播放';document.body.dataset.playing=String(playing);document.body.dataset.elapsed=current.toFixed(2);
 if(playing)speak(cue);
}
player.onRender.subscribe(async()=>{
 await stage.render(player.playback.currentScene,player.playback.previousScene);
 if(!ready){ready=true;loading.hidden=true;start.disabled=play.disabled=restart.disabled=seek.disabled=false;document.body.dataset.ready='true';}
});
player.onDurationChanged.subscribe(frames=>{if(frames>0){duration=frames/settings.fps;seek.max=String(duration);renderControls();}});
player.onFrameChanged.subscribe(frame=>{current=Math.min(duration,frame/settings.fps);renderControls();});
player.onStateChanged.subscribe(s=>{playing=!s.paused;if(!playing)stopVoice();renderControls();});
function toggle(force?:boolean){if(!ready)return;if(force??!playing){started=true;player.togglePlayback(true);}else player.togglePlayback(false);renderControls();}
function jump(t:number){if(!ready)return;stopVoice();player.requestSeek(Math.round(Math.max(0,Math.min(duration,t))*settings.fps));}
start.addEventListener('click',()=>toggle(true));play.addEventListener('click',()=>toggle());restart.addEventListener('click',()=>{jump(0);toggle(true);});seek.addEventListener('input',()=>jump(Number(seek.value)));stage.finalBuffer.addEventListener('click',()=>toggle());
speed.addEventListener('change',()=>{stopVoice();player.setSpeed(Number(speed.value));});
voice.addEventListener('click',()=>{enabled=!enabled;voice.setAttribute('aria-pressed',String(enabled));voice.textContent=enabled?'旁白：开':'旁白：关';stopVoice();renderControls();});
$('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('theater').requestFullscreen)await $('theater').requestFullscreen();else{status.hidden=false;status.textContent='当前浏览器不支持元素全屏，可以旋转手机横屏观看。';}}catch{status.hidden=false;status.textContent='当前浏览器未允许全屏。';}});
document.querySelectorAll<HTMLButtonElement>('.moments button').forEach(b=>b.addEventListener('click',()=>jump(Number(b.dataset.time))));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)player.togglePlayback(false);});
window.addEventListener('pagehide',()=>{stopVoice();player.deactivate();});
renderControls();
