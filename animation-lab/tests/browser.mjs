import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:8080/#lab/04/backprop");
 const frame=page.frameLocator(".backprop-frame");
 await frame.locator("body[data-ready=true]").waitFor();
 await frame.locator("#start").click();
 await frame.locator("#narration-track").evaluate(async a=>{
  const deadline=Date.now()+15000;
  while((a.paused||a.currentTime<.25)&&Date.now()<deadline)await new Promise(r=>setTimeout(r,100));
  if(a.paused||a.currentTime<.25)throw Error("音轨未开始播放");
 });
 const duration=await frame.locator("#narration-track").evaluate(a=>a.duration);
 assert.ok(Math.abs(duration-118)<.2);
 assert.equal(await frame.locator('#narration-track').evaluate(a=>a.muted||a.volume===0),false);
 await frame.locator("#play").click();
 await frame.locator("#narration-track").evaluate(a=>{if(!a.paused)throw Error("暂停未同步");});
 await frame.locator(".moments button[data-time='43']").click();
 await frame.locator("#narration-track").evaluate(async a=>{
  const deadline=Date.now()+10000;
  while(Math.abs(a.currentTime-43)>.5&&Date.now()<deadline)await new Promise(r=>setTimeout(r,100));
  if(Math.abs(a.currentTime-43)>.5)throw Error("音轨跳转未同步: "+JSON.stringify({time:a.currentTime,seekable:a.seekable.length?a.seekable.end(a.seekable.length-1):0,ready:a.readyState,visual:document.body.dataset.elapsed}));
 });
 await page.locator("button").filter({hasText:"参数实验"}).click();
 assert.equal(await page.locator(".backprop-frame").count(),0);
 await page.locator("button").filter({hasText:"讲解动画"}).click();
 await page.frameLocator(".backprop-frame").locator("body[data-ready=true]").waitFor();
 const mobile=await browser.newPage({viewport:{width:390,height:844}});
 await mobile.goto("http://127.0.0.1:8080/core/motion-sample/");
 await mobile.locator("body[data-ready=true][data-portrait=true]").waitFor();
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);
 console.log("桌面课程嵌入、普通话音轨加载/暂停/跳转、参数实验切换和移动端竖屏通过");
}finally{await browser.close();}
