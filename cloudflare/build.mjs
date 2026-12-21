import {readFile, writeFile, mkdir, cp, rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
import vm from "node:vm";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const generated = path.join(root,"cloudflare/.generated");
await mkdir(generated,{recursive:true});
// 服务端和前端复用同一题库、原始选项索引及判分规则。
const source = await readFile(path.join(root,"catalog.js"),"utf8");
const context = {window:{}};
vm.runInNewContext(source,context,{timeout:1000});
await writeFile(path.join(generated,"catalog.json"),JSON.stringify(context.window.COURSE_CATALOG));
for(const name of ["science","state","quiz-state","curriculum"])
  await cp(path.join(root,"core",name+".js"),path.join(generated,name+".cjs"));
if(!process.argv.includes("--api-only")) {
  // 静态资源明确白名单，绝不公开服务端代码、迁移、名单或配置。
  const dist=path.join(root,"cloudflare/dist");
  await rm(dist,{recursive:true,force:true});
  await mkdir(dist,{recursive:true});
  for(const file of ["app.js","catalog.js","styles.css","exam.js","quiz.js","lab.js","hints.js","teacher.html","teacher.js","teacher.css","core","assets","downloads","vendor"])
    await cp(path.join(root,file),path.join(dist,file),{recursive:true});
  const html=await readFile(path.join(root,"index.html"),"utf8");
  await writeFile(path.join(dist,"index.html"),html.replace('data-mode="preview"','data-mode="classroom"'));
}
