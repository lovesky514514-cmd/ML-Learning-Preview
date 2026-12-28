import {Player, Stage, Vector2} from '@motion-canvas/core';
import project from './project?project';
import {beats,DURATION} from './model';
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const stageHost=$('stage'),start=$<HTMLButtonElement>('start'),play=$<HTMLButtonElement>('play'),restart=$<HTMLButtonElement>('restart'),seek=$<HTMLInputElement>('seek'),speed=$<HTMLSelectElement>('speed'),subtitle=$('subtitle'),loading=$('loading'),voice=$<HTMLButtonElement>('narrate');
const embedded=window.parent!==window&&new URLSearchParams(location.search).get("embed")==="1";
if(embedded)document.body.dataset.embedded="true";
const isPortrait=window.matchMedia("(max-width: 640px) and (orientation: portrait)").matches;
const narration=$<HTMLAudioElement>("narration-track");
if(isPortrait)document.body.dataset.portrait="true";
const settings={size:isPortrait?new Vector2(720,1000):new Vector2(1280,720),resolutionScale:1,fps:30,range:[0,Infinity] as [number,number],audioOffset:0};
const stage=new Stage();
stage.configure({...settings,background:'#fbf9f1'});
stage.finalBuffer.setAttribute('aria-label','反向传播动态图形');
stage.finalBuffer.setAttribute('role','img');
stageHost.prepend(stage.finalBuffer);
const player=new Player(project,settings,{loop:false,muted:true},0);
let ready=false,playing=false,current=0,duration=DURATION,enabled=true,started=false;
let audioPending=false,audioFailed=false,visualReady=false,audioReady=false;
let audioUrl:string|null=null;
const status=$('voice-status');
// 旁白为固定时间轴音频，不依赖系统是否安装了中文语音。
function exposeControls(){
 if(ready||!visualReady||(!audioReady&&!audioFailed))return;
 ready=true;loading.hidden=true;start.disabled=play.disabled=restart.disabled=seek.disabled=false;
 document.body.dataset.ready="true";
}
function audioIssue(){
 audioFailed=true;status.hidden=false;status.textContent="旁白暂时无法播放，点击旁白按钮重试。";
 exposeControls();
}
// 整段 MP3 约 1.2 MB，预加载为 Blob，避免服务器 Range 支持差异导致拖动失败。
async function loadNarration(){
 try{
  const rsp=await fetch(new URL("./audio/narration.mp3",document.baseURI),{cache:"force-cache"});
  if(!rsp.ok)throw Error("音轨加载失败");
  const data=await rsp.blob();
  if(data.size<100000)throw Error("音轨不完整");
  if(audioUrl)URL.revokeObjectURL(audioUrl);
  audioUrl=URL.createObjectURL(data);
  narration.src=audioUrl;
  narration.load();
 }catch{audioIssue();}
}
function stopVoice(){narration.pause();}
function alignVoice(force=false){
 narration.playbackRate=Number(speed.value);
 if(narration.readyState>=1&&(force||Math.abs(narration.currentTime-current)>.4)){
  narration.currentTime=Math.min(narration.duration||duration,current);
 }
}
function speak(force=false){
 if(!enabled||!playing||audioFailed||!audioReady)return;
 alignVoice(force);
 if(!narration.paused||audioPending)return;
 audioPending=true;
 narration.play().then(()=>{
  status.hidden=true;
  if(!enabled||!playing)narration.pause();
 }).catch(error=>{
  if(error?.name!=="AbortError")audioIssue();
 }).finally(()=>{audioPending=false;});
}
narration.addEventListener("error",audioIssue);
narration.addEventListener("loadedmetadata",()=>{audioReady=true;alignVoice(true);exposeControls();if(playing)speak(true);});
void loadNarration();
function timeStr(t:number){const s=Math.floor(t);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function renderControls(){
 const index=beats.findIndex(b=>current<b[1]);const cue=index<0?beats.length-1:index;
 if(subtitle.dataset.cue!==String(cue)){subtitle.textContent=beats[cue][2];subtitle.dataset.cue=String(cue);}
 seek.value=String(current);
 $('time').textContent=timeStr(current)+' / '+timeStr(duration);
 document.querySelectorAll<HTMLButtonElement>('.moments button').forEach((b,i,all)=>b.setAttribute('aria-current',String(current>=Number(b.dataset.time)&&(i===all.length-1||current<Number(all[i+1].dataset.time)))));
 start.hidden=started||current>.05;play.textContent=playing?'Ⅱ 暂停':current>=duration-.1?'▶ 重播':'▶ 播放';document.body.dataset.playing=String(playing);document.body.dataset.elapsed=current.toFixed(2);
 if(playing)speak();
}
player.onRender.subscribe(async()=>{
 await stage.render(player.playback.currentScene,player.playback.previousScene);
 if(!visualReady){visualReady=true;exposeControls();}
});
player.onDurationChanged.subscribe(frames=>{if(frames>0){duration=frames/settings.fps;seek.max=String(duration);renderControls();}});
player.onFrameChanged.subscribe(frame=>{current=Math.min(duration,frame/settings.fps);if(!playing&&audioReady)alignVoice();renderControls();});
player.onStateChanged.subscribe(s=>{playing=!s.paused;if(!playing)stopVoice();renderControls();});
function toggle(force?:boolean){
 if(!ready)return;
 if(force??!playing){
  started=true;audioFailed=false;
  player.togglePlayback(true);
  // 用户点击播放时启动媒体，符合手机浏览器的自动播放限制。
  if(enabled){playing=true;speak(true);}
 }else{player.togglePlayback(false);stopVoice();}
 renderControls();
}
function jump(t:number){
 if(!ready)return;
 const target=Math.max(0,Math.min(duration,t));
 current=target;alignVoice(true);
 player.requestSeek(Math.round(target*settings.fps));
}
start.addEventListener('click',()=>toggle(true));play.addEventListener('click',()=>toggle());restart.addEventListener('click',()=>{jump(0);toggle(true);});seek.addEventListener('input',()=>jump(Number(seek.value)));stage.finalBuffer.addEventListener('click',()=>toggle());
speed.addEventListener('change',()=>{player.setSpeed(Number(speed.value));alignVoice(true);});
voice.addEventListener('click',()=>{
 if(audioFailed){audioFailed=false;enabled=true;audioReady=false;void loadNarration();}
 else enabled=!enabled;
 voice.setAttribute('aria-pressed',String(enabled));voice.textContent=enabled?'旁白：开':'旁白：关';
 if(enabled)speak(true);else{stopVoice();status.hidden=true;}
 renderControls();
});
$('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('theater').requestFullscreen)await $('theater').requestFullscreen();else{status.hidden=false;status.textContent='当前浏览器不支持元素全屏，可以旋转手机横屏观看。';}}catch{status.hidden=false;status.textContent='当前浏览器未允许全屏。';}});
document.querySelectorAll<HTMLButtonElement>('.moments button').forEach(b=>b.addEventListener('click',()=>jump(Number(b.dataset.time))));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)player.togglePlayback(false);});
window.addEventListener('pagehide',()=>{stopVoice();if(audioUrl)URL.revokeObjectURL(audioUrl);player.deactivate();});
renderControls();

if(embedded){
 const host=document.querySelector("main")!;
 const resize=()=>parent.postMessage({type:"ml-lesson-height",height:Math.ceil(host.getBoundingClientRect().height+8)},location.origin);
 new ResizeObserver(resize).observe(host);
 window.addEventListener("load",resize);
 resize();
}
