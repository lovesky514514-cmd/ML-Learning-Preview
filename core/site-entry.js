(function(root){
  "use strict";
  // GitHub Pages 仅作为入口；课堂登录始终使用同源 Worker 会话。
  function destination(href){
    const u=new URL(href);
    const prefix="/ML-Learning-Preview/";
    if(u.hostname!=="lovesky514514-cmd.github.io"||!u.pathname.startsWith(prefix))return null;
    const page=u.pathname.slice(prefix.length);
    if(page===""||page==="index.html"){
      if(u.searchParams.get("preview")==="1")return null;
      return "https://ml-learning-classroom-demo.lovesky514514.workers.dev/"+u.hash;
    }
    if(page==="teacher.html")return "https://ml-learning-classroom-demo.lovesky514514.workers.dev/teacher.html";
    return null;
  }
  if(typeof module!=="undefined")module.exports={destination};
  else {
    const target=destination(root.location.href);
    if(target)root.location.replace(target);
  }
})(typeof window==="undefined"?globalThis:window);
