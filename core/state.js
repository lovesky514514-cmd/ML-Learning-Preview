(function(root){
  "use strict";
  const DAY=86400000, intervals=[0,1,3,7,14,30];
  function score(previous,correct,now=Date.now()){
    const streak=correct?Math.min((previous?.streak||0)+1,5):0;
    return {streak,due:now+intervals[streak]*DAY,attempts:(previous?.attempts||0)+1,correct:(previous?.correct||0)+(correct?1:0),last:now,lastCorrect:correct};
  }
  const empty=()=>({mastery:{},completed:{},pending:[],activeCourse:"ml"});
  function get(key){
    try{return {...empty(),...JSON.parse(localStorage.getItem(key)||"{}")};}
    catch{return empty();}
  }
  function put(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}}
  const api={score,empty,get,put,DAY};
  if(typeof module!=="undefined")module.exports=api;else root.LearningState=api;
})(typeof window==="undefined"?globalThis:window);
