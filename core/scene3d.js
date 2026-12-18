import * as THREE from "../vendor/three.module.min.js";
import {OrbitControls} from "../vendor/OrbitControls.js";

const colors={blue:0x3989c6,teal:0x0e938e,orange:0xe69a36,red:0xc65d61,grid:0xc5d8dc};
export function createScene(host){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.setClearColor(0xf4f8f7);
  renderer.domElement.setAttribute("aria-label","交互式三维图，可旋转缩放");
  host.append(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.1,100);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=false;controls.minDistance=3;controls.maxDistance=26;controls.enablePan=true;
  const content=new THREE.Group();scene.add(content);
  const draw=()=>{
    camera.updateMatrixWorld();
    const badges=content.children.filter(o=>o.isSprite).sort((a,b)=>b.userData.priority-a.userData.priority),used=[];
    for(const badge of badges){
      const p=badge.position.clone().project(camera),x=(p.x+1)*host.clientWidth/2,y=(1-p.y)*host.clientHeight/2;
      const w=badge.userData.labelLength>3?78:52;
      badge.visible=!used.some(a=>Math.abs(a.x-x)<(a.w+w)/2&&Math.abs(a.y-y)<22);
      if(badge.visible)used.push({x,y,w});
    }
    renderer.render(scene,camera);
  };
  const reset=()=>{camera.position.set(7.4,6.6,9.2);camera.zoom=1.08;camera.updateProjectionMatrix();controls.target.set(0,1.8,0);controls.update();draw();};
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();};
  const observer=new ResizeObserver(resize);observer.observe(host);controls.addEventListener("change",draw);
  function disposeObject(obj){obj.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});}
  function clear(){while(content.children.length){const obj=content.children[0];content.remove(obj);disposeObject(obj);}}
  function line(points,color=colors.grid){const geo=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));content.add(new THREE.Line(geo,new THREE.LineBasicMaterial({color})));}
  function dot(p,color=colors.blue,r=.095){const mesh=new THREE.Mesh(new THREE.SphereGeometry(r,12,9),new THREE.MeshBasicMaterial({color}));mesh.position.set(...p);content.add(mesh);}
  function label(text,p,priority=1){const c=document.createElement("canvas");c.width=256;c.height=64;const ctx=c.getContext("2d");ctx.font="bold 35px sans-serif";ctx.textAlign="center";ctx.fillStyle="#37515b";ctx.fillText(text,128,42);const map=new THREE.CanvasTexture(c);const spr=new THREE.Sprite(new THREE.SpriteMaterial({map,depthTest:false,transparent:true}));spr.userData.priority=priority;spr.userData.labelLength=text.length;spr.position.set(...p);spr.scale.set(2.3,.575,1);content.add(spr);}
  function grid(x,y,z,names,ticks=[]){const helper=new THREE.GridHelper(6,6,0x95adb3,0xd1e0e1);content.add(helper);const origin=[-3,0,-3];line([origin,[3,0,-3]],0x607e86);line([origin,[-3,4.8,-3]],0x607e86);line([origin,[-3,0,3]],0x607e86);label(names[0],[3.4,0,-3],2);label(names[1],[-3,4.9,-3],2);label(names[2],[-3,0,3.5],2);for(const [value,pos] of ticks)label(value,pos);}
  function plane(fn,color=colors.teal,opacity=.24){const n=20,verts=[],indices=[];for(let j=0;j<=n;j++){for(let i=0;i<=n;i++){const x=-3+6*i/n,z=-3+6*j/n;verts.push(x,fn(x,z),z);}}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;indices.push(a,c,b,b,c,d);}
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();content.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false})));
    for(let j=0;j<=6;j++){const z=-3+j;line(Array.from({length:21},(_,i)=>{const x=-3+i*.3;return [x,fn(x,z),z];}),color);}
    for(let j=0;j<=6;j++){const x=-3+j;line(Array.from({length:21},(_,i)=>{const z=-3+i*.3;return [x,fn(x,z),z];}),color);}
  }
  function surface(points,w,b,cost){
    clear();const wl=Math.min(-1,Math.floor(w)),wh=Math.max(4,Math.ceil(w)),bl=Math.min(-3,Math.floor(b)),bh=Math.max(10,Math.ceil(b));
    const max=Math.max(1,...[[wl,bl],[wl,bh],[wh,bl],[wh,bh]].map(p=>cost(points,...p)));
    const toW=x=>wl+(x+3)*(wh-wl)/6,toB=z=>bl+(z+3)*(bh-bl)/6;
    grid(6,4,6,["斜率 w","代价 J","截距 b"],[[String(wl),[-3,0,-3.4]],[String(wh),[3,0,-3.4]],[String(bh),[-3.4,0,3]],[String(+max.toFixed(1)),[-3.5,4.2,-3]]]);
    const f=(x,z)=>cost(points,toW(x),toB(z))/max*4.2;
    plane(f,colors.teal,.36);const x=(w-wl)*6/(wh-wl)-3,z=(b-bl)*6/(bh-bl)-3;dot([x,f(x,z),z],colors.orange,.15);draw();
  }
  function regression(points,w1,w2,b){
    clear();grid(6,4,6,["特征 x₁","目标 y","特征 x₂"]);
    const sy=y=>y*.35+1;
    const f=(x,z)=>sy(w1*x+w2*z+b);
    plane(f,colors.teal,.27);
    for(const [x,z,y] of points){const obs=sy(y),prediction=f(x,z);dot([x,obs,z]);line([[x,obs,z],[x,prediction,z]],colors.red);}
    draw();
  }
  function lift(points,t,threshold){
    clear();grid(6,4,6,["特征 x₁","新特征 φ","特征 x₂"]);
    for(const [x,z,cls] of points){const y=t*(x*x+z*z)*.55;dot([x,y,z],cls?colors.orange:colors.blue,.105);}
    if(t>.98)plane(()=>threshold*.55,colors.teal,.22);draw();
  }
  resize();reset();
  return {surface,regression,lift,reset,dispose(){observer.disconnect();controls.dispose();clear();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}};
}
