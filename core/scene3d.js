import * as THREE from "../vendor/three.module.min.js";
import {OrbitControls} from "../vendor/OrbitControls.js";

const colors = {blue: 0x3989c6, teal: 0x0e938e, orange: 0xe69a36, red: 0xc65d61, grid: 0xc5d8dc};
const fmt = v => Number(v.toFixed(2)).toString();
// 按需创建 WebGL 场景；仅实验页面持有渲染器和资源。
export function createScene(host) {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: false});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  renderer.setClearColor(0xf4f8f7);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "交互式三维图，拖动旋转，滚轮缩放");
  host.append(canvas);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(39, 1, .1, 100),
    controls = new OrbitControls(camera, canvas),
    content = new THREE.Group();
  scene.add(content);
  controls.enableDamping = false;
  controls.minDistance = 5;
  controls.maxDistance = 27;
  controls.enablePan = false;
  let labels = [], orbitCallback = () => {}, viewCallback = () => {}, orbitStart = null, guideDragging = false;
  // 将三维标注投影到屏幕，优先显示轴名并避免标签重叠。
  function draw() {
    camera.updateMatrixWorld();
    const used = [], w = host.clientWidth, h = host.clientHeight;
    for(const label of [...labels].sort((a, b) => b.priority-a.priority)) {
      const p = label.position.clone().project(camera),
        rawX = (p.x+1)*w/2,
        rawY = (1-p.y)*h/2,
        ww = label.el.offsetWidth || label.text.length*12+8,
        hh = label.el.offsetHeight || 18,
        x = label.priority>1 ? Math.max(ww/2+4, Math.min(w-ww/2-4, rawX)) : rawX,
        y = label.priority>1 ? Math.max(hh/2+4, Math.min(h-hh/2-4, rawY)) : rawY;
      const off = p.z>1 || p.z< -1 || x<ww/2+2 || x>w-ww/2-2 || y<hh/2+2 || y>h-hh/2-2;
      const conflict = used.some(a => Math.abs(a.x-x)<(a.w+ww)/2+4 && Math.abs(a.y-y)<(a.h+hh)/2+3);
      label.el.style.visibility = off || conflict?"hidden": "visible";
      label.el.style.left = x+"px";
      label.el.style.top = y+"px";
      if(!off && !conflict)used.push({x, y, w: ww, h: hh});
    }
    renderer.render(scene, camera);
  }
  // 统一立体、顶视、正视的相机目标点与缩放。
  function preset(kind = "iso") {
    controls.target.set(0, 1.8, 0);
    camera.up.set(0, 1, 0);
    if(kind ==="top") {
      camera.position.set(0, 14, .001);
    }
    else if(kind ==="front") {
      camera.position.set(0, 3.0, 13.5);
    }
    else camera.position.set(7.2, 11.5, 10.5);
    const aspect = Math.max(.5, host.clientWidth/Math.max(1, host.clientHeight));
    camera.zoom = aspect<.9?.82: 1.07;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  function orbit(amount) {
    const angle = .65+amount;
    camera.position.set(12*Math.sin(angle), 8.6, 12*Math.cos(angle));
    controls.update();
    draw();
  }
  const reset = () => preset("iso");
  // 跟随图表容器大小更新渲染尺寸和相机宽高比。
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if(!w || !h)return;
    renderer.setSize(w, h, false);
    camera.aspect = w/h;
    camera.zoom = camera.aspect<.9?.82: 1.07;
    camera.updateProjectionMatrix();
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener("change", () => {
    draw();
    viewCallback();
  });
  controls.addEventListener("start", () => {
    orbitStart = camera.position.clone().sub(controls.target).normalize();
    guideDragging = true;
  });
  controls.addEventListener("end", () => {
    if(guideDragging && orbitStart && camera.position.clone().sub(controls.target).normalize().distanceTo(orbitStart)>.035)orbitCallback();
    guideDragging = false;
  });
  // 重绘前释放几何体与材质，避免 GPU 资源不断累积。
  function clear() {
    for(const l of labels)l.el.remove();
    labels = [];
    while(content.children.length) {
      const obj = content.children[0];
      content.remove(obj);
      obj.traverse(o => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
  }
  function line(points, color = colors.grid, opacity = 1) {
    const geo = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)));
    content.add(new THREE.Line(geo, new THREE.LineBasicMaterial({color, transparent: opacity<1, opacity})));
  }
  function dot(p, color = colors.blue, r = .115) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshBasicMaterial({color}));
    mesh.position.set(...p);
    content.add(mesh);
  }
  function label(text, p, priority = 1) {
    const el = document.createElement("span");
    el.className = "scene-label"+(priority>1?" axis": "");
    el.textContent = text;
    host.append(el);
    labels.push({el, text, position: new THREE.Vector3(...p), priority});
  }
  const map = (v, lo, hi, a = -3, b = 3) => a+(v-lo)/(hi-lo)*(b-a);
  // 物理数据区间映射到统一世界坐标，刻度显示原量纲。
  function grid(names, ranges, height = 4.4) {
    const helper = new THREE.GridHelper(6, 6, 0x99afb0, 0xd6e1de);
    content.add(helper);
    const a = [-3, 0, -3], color = 0x64888c;
    line([a, [3.18, 0, -3]], color);
    line([a, [-3, height+.18, -3]], color);
    line([a, [-3, 0, 3.18]], color);
    label(names[0], [3.1, 0, -3.45], 3);
    label(names[1], [-3, height+.48, -3], 3);
    label(names[2], [-3.45, 0, 3.1], 3);
    const [[xl, xh], [yl, yh], [zl, zh]] = ranges;
    for(let i = 0; i<=3; i++) {
      const u = i/3, x = -3+6*u, y = height*u;
      line([[x, 0, -3], [x, 0, -3.12]], color);
      line([[-3, y, -3], [-3.13, y, -3]], color);
      line([[-3, 0, x], [-3.13, 0, x]], color);
      if(i<3) {
        label(fmt(xl+(xh-xl)*u), [x, 0, -3.27]);
        label(fmt(zl+(zh-zl)*u), [-3.3, 0, x]);
      }
      if(i>0)label(fmt(yl+(yh-yl)*u), [-3.23, y, -3]);
    }
    label(fmt(xh), [3, 0, -3.23]);
    label(fmt(zh), [-3.23, 0, 3]);
  }
  // 使用规则网格采样曲面，并通过索引绘制三角面片。
  function plane(fn, color = colors.teal, opacity = .27) {
    const n = 20, verts = [], indices = [];
    for(let j = 0; j<=n; j++)for(let i = 0; i<=n; i++) {
      const x = -3+6*i/n, z = -3+6*j/n;
      verts.push(x, fn(x, z), z);
    }
    for(let j = 0; j<n; j++)for(let i = 0; i<n; i++) {
      const a = j*(n+1)+i, b = a+1, c = a+n+1, d = c+1;
      indices.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    content.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false})));
    for(let j = 0; j<=6; j++) {
      const z = -3+j;
      line(Array.from({length: 21}, (_, i) => {
        const x = -3+i*.3;
        return [x, fn(x, z), z];
      }), color, .72);
    }
    for(let j = 0; j<=6; j++) {
      const x = -3+j;
      line(Array.from({length: 21}, (_, i) => {
        const z = -3+i*.3;
        return [x, fn(x, z), z];
      }), color, .72);
    }
  }
  // 代价曲面和橙色参数点使用同一损失函数及坐标变换。
  function surface(points, w, b, cost) {
    clear();
    const wl = Math.min(-1, Math.floor(w)),
      wh = Math.max(4, Math.ceil(w)),
      bl = Math.min(-3, Math.floor(b)),
      bh = Math.max(10, Math.ceil(b)),
      max = Math.max(1, ...[[wl, bl], [wl, bh], [wh, bl], [wh, bh]].map(p => cost(points, ...p))),
      toW = x => map(x, -3, 3, wl, wh),
      toB = z => map(z, -3, 3, bl, bh);
    grid(["斜率 w", "代价 J", "截距 b"], [[wl, wh], [0, max], [bl, bh]]);
    const f = (x, z) => cost(points, toW(x), toB(z))/max*4.4;
    plane(f, colors.teal, .36);
    const x = map(w, wl, wh), z = map(b, bl, bh);
    dot([x, f(x, z), z], colors.orange, .19);
    draw();
  }
  // 沿纵轴绘制每个实测值到回归平面的残差。
  function regression(points, w1, w2, b, selected) {
    clear();
    const yValues = [...points.map(p => p[2]), ...[-3, 3].flatMap(x => [-3, 3].map(z => w1*x+w2*z+b))],
      lo = Math.floor(Math.min(...yValues)-.25),
      hi = Math.ceil(Math.max(...yValues)+.25),
      sy = y => map(y, lo, hi, 0, 4.4);
    grid(["特征 x₁", "目标 y", "特征 x₂"], [[-3, 3], [lo, hi], [-3, 3]]);
    const f = (x, z) => sy(w1*x+w2*z+b);
    plane(f, colors.teal, .38);
    points.forEach(([x, z, y], i) => {
      const obs = sy(y), prediction = f(x, z);
      dot([x, obs, z], i ===selected?colors.orange: colors.blue, i ===selected?.17: .115);
      line([[x, obs, z], [x, prediction, z]], colors.red, i ===selected?1: .67);
    });
    draw();
  }
  // 升维进度控制新特征高度，完成后显示分离平面。
  function lift(points, t, threshold) {
    clear();
    grid(["特征 x₁", "新特征 φ", "特征 x₂"], [[-3, 3], [0, 7], [-3, 3]]);
    for(const [x, z, cls] of points) {
      const y = t*(x*x+z*z)/7*4.4;
      dot([x, y, z], cls?colors.orange: colors.blue, .115);
    }
    if(t>.995)plane(() => threshold/7*4.4, colors.teal, .20);
    draw();
  }
  resize();
  reset();
  return {
    surface,
    regression,
    lift,
    reset,
    preset,
    orbit,
    onOrbit(fn) {
      orbitCallback = fn;
    },
    onViewChange(fn) {
      viewCallback = fn;
    },
    elevation() {
      const v = camera.position.clone().sub(controls.target);
      return Math.asin(v.y/v.length())*180/Math.PI;
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      clear();
      renderer.dispose();
      canvas.remove();
    }
  };
}
