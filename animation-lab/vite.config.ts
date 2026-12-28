import {defineConfig} from 'vite';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
const motionCanvas=createRequire(import.meta.url)('@motion-canvas/vite-plugin').default;
export default defineConfig({
 base:'./',
 plugins:[motionCanvas({project:'./src/project.ts'}),{
  name:'dependency-notices',
  // 仅收集实际进入浏览器产物的依赖，而非整个开发工具链。
  generateBundle(_options,bundle){
    const names=new Set<string>();
    for(const chunk of Object.values(bundle))if(chunk.type==='chunk')for(const id of Object.keys(chunk.modules)){
      const m=id.match(/\/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
      if(m&&chunk.modules[id].renderedLength>0)names.add(m[1]);
    }
    const docs=['# 第三方许可证\n','浏览器构建产物涉及的依赖与许可证：'];
    for(const name of [...names].sort()){
      const dir=path.join(process.cwd(),'node_modules',name);
      const files=readdirSync(dir).filter(f=>/^(license|licence|notice|copying)/i.test(f));
      const version=JSON.parse(readFileSync(path.join(dir,'package.json'),'utf8')).version;
      docs.push('## '+name+' '+version);
      for(const file of files)docs.push(file+'\n\n'+readFileSync(path.join(dir,file),'utf8'));
    }
    this.emitFile({type:'asset',fileName:'THIRD_PARTY_NOTICES.md',source:docs.join('\n\n')});
  }
 }],
 build:{rollupOptions:{input:{page:'index.html'}},target:'es2022',sourcemap:false}
});
