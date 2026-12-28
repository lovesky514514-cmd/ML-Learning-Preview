import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const pages="https://lovesky514514-cmd.github.io/ML-Learning-Preview/";
const worker="https://ml-learning-classroom-demo.lovesky514514.workers.dev/";
const sha=data=>createHash("sha256").update(data).digest("hex");
const asset="core/motion-sample/audio/narration.mp3";
const expected=sha(await readFile(asset));
async function check(base,mode){
 const html=await fetch(base+"?release=3.6.0",{cache:"no-store"});
 assert.equal(html.status,200);
 const body=await html.text();
 assert.ok(body.includes('data-mode="'+mode+'"')&&body.includes("site-entry.js?v=3.6.0"));
 const audio=await fetch(base+asset,{cache:"no-store"});
 assert.equal(audio.status,200);
 assert.equal(sha(Buffer.from(await audio.arrayBuffer())),expected);
 const manifest=await fetch(base+"core/motion-sample/audio/manifest.json");
 assert.equal((await manifest.json()).duration,118);
}
async function verify(){
 await check(pages,"preview");
 await check(worker,"classroom");
 const session=await fetch(worker+"api/session");
 assert.equal(session.status,200);
 assert.equal((await session.json()).account,null);
 const unauthorized=await fetch(worker+"api/teacher/students");
 assert.equal(unauthorized.status,401);
 console.log("Pages 和 Cloudflare 音轨与仓库一致；课堂模式、访客会话及教师权限校验通过。");
}
for(let i=0;i<24;i++){
 try{await verify();break;}
 catch(error){console.log("等待站点同步",i+1,error.message);if(i===23)throw error;await new Promise(r=>setTimeout(r,10000));}
}
