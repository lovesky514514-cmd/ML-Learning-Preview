(function(root){
  "use strict";
  // Four actual hit-testing shields leave only the active target exposed.
  function create(){
    const overlay=document.createElement("div");overlay.className="spotlight";overlay.hidden=true;
    const panels=Array.from({length:4},()=>{const p=document.createElement("div");p.className="spotlight-panel";overlay.append(p);return p;});
    const ring=document.createElement("div"),tip=document.createElement("section");ring.className="spotlight-ring";tip.className="spotlight-tip";tip.setAttribute("role","dialog");tip.setAttribute("aria-label","当前操作引导");overlay.append(ring,tip);document.body.append(overlay);
    let target=null,exit=null,oldFocus=null,active=false;
    const rect=(node,x,y,w,h)=>Object.assign(node.style,{left:x+"px",top:y+"px",width:Math.max(0,w)+"px",height:Math.max(0,h)+"px"});
    function position(){
      if(!active||!target?.isConnected)return;
      const r=target.getBoundingClientRect(),W=document.documentElement.clientWidth,H=document.documentElement.clientHeight,pad=4,x=Math.max(0,r.left-pad),y=Math.max(0,r.top-pad),right=Math.min(W,r.right+pad),bottom=Math.min(H,r.bottom+pad);
      rect(panels[0],0,0,W,y);rect(panels[1],0,bottom,W,H-bottom);rect(panels[2],0,y,x,bottom-y);rect(panels[3],right,y,W-right,bottom-y);rect(ring,x,y,right-x,bottom-y);
      const rw=tip.offsetWidth,rh=tip.offsetHeight;let tx=Math.max(12,Math.min(W-rw-12,x)),ty;
      if(H-bottom>=rh+14)ty=bottom+12;else if(y>=rh+14)ty=y-rh-12;else if(W-right>=rw+14){tx=right+12;ty=Math.max(12,Math.min(H-rh-12,y));}else if(x>=rw+14){tx=x-rw-12;ty=Math.max(12,Math.min(H-rh-12,y));}else{ty=Math.max(12,Math.min(H-rh-12,bottom-rh));}
      Object.assign(tip.style,{left:tx+"px",top:ty+"px"});
    }
    const allowed=n=>target?.contains(n)||tip.contains(n);
    function guard(e){if(active&&!allowed(e.target)){e.preventDefault();e.stopImmediatePropagation();}}
    function focusGuard(e){if(active&&!allowed(e.target)){e.stopImmediatePropagation();target?.focus({preventScroll:true});}}
    function keyboard(e){if(!active)return;if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();exit?.();return;}if(e.key==="Tab"){e.preventDefault();if(document.activeElement===target)tip.querySelector("button")?.focus();else target?.focus({preventScroll:true});}else if(!allowed(e.target)){e.preventDefault();e.stopImmediatePropagation();}}
    function show(node,step,index,total,onExit){
      if(!node?.isConnected)return false;
      if(!active)oldFocus=document.activeElement;active=true;target=node;exit=onExit;overlay.hidden=false;
      tip.replaceChildren();for(const [tag,cls,txt] of [["span","small","第 "+(index+1)+" / "+total+" 步"],["strong","",step.title],["p","",step.text]]){const el=document.createElement(tag);el.className=cls;el.textContent=txt;tip.append(el);}
      const close=document.createElement("button");close.className="quiet";close.textContent="退出引导";close.onclick=onExit;tip.append(close);
      const r=node.getBoundingClientRect();if(r.top<80||r.bottom>innerHeight-12)node.scrollIntoView({block:"center",behavior:"instant"});
      if(!node.matches("button,input,select,textarea,[tabindex]"))node.tabIndex=0;node.focus({preventScroll:true});position();requestAnimationFrame(position);return true;
    }
    function hide(){if(!active)return;active=false;overlay.hidden=true;target=null;if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true});}
    for(const type of ["pointerdown","click","wheel"])document.addEventListener(type,guard,true);
    document.addEventListener("focusin",focusGuard,true);document.addEventListener("keydown",keyboard,true);window.addEventListener("resize",position);window.addEventListener("scroll",position,true);
    return {show,hide,position,dispose(){hide();overlay.remove();for(const type of ["pointerdown","click","wheel"])document.removeEventListener(type,guard,true);document.removeEventListener("focusin",focusGuard,true);document.removeEventListener("keydown",keyboard,true);window.removeEventListener("resize",position);window.removeEventListener("scroll",position,true);}};
  }
  root.Spotlight={create};
})(window);
