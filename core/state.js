(function(root){
  "use strict";
  const DAY=86400000, intervals=[0,1,3,7,14,30];
  function score(previous,correct,now=Date.now()){
    const streak=correct?Math.min((previous?.streak||0)+1,5):0;
    return {streak,due:now+intervals[streak]*DAY,attempts:(previous?.attempts||0)+1,correct:(previous?.correct||0)+(correct?1:0),last:now,lastCorrect:correct};
  }
  const empty=()=>({mastery:{},completed:{},pending:[],activeCourse:"ml",wrongbook:{}});
  function get(key){
    try{const raw=JSON.parse(localStorage.getItem(key)||"{}");return {...empty(),...raw,wrongbook:raw.wrongbook??migrateWrongbook(raw.mastery)};}
    catch{return empty();}
  }
  function put(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}}
  function migrateWrongbook(mastery={}){
    return Object.fromEntries(Object.entries(mastery).filter(([,v])=>(v.attempts||0)>(v.correct||0)).map(([id,v])=>[id,{active:true,wrongCount:v.attempts-v.correct,manual:false,added:v.last||0,lastWrong:v.lastCorrect?0:v.last||0}]));
  }
  function changeWrongbook(book,id,action,now=Date.now()){
    const previous=book[id]||{active:false,wrongCount:0,manual:false,added:now,lastWrong:0};
    if(action==="wrong"){book[id]={...previous,active:true,wrongCount:previous.wrongCount+1,lastWrong:now,added:previous.active?previous.added:now};}
    else if(action==="add"){book[id]={...previous,active:true,manual:true,added:previous.active?previous.added:now};}
    else if(action==="remove"){book[id]={...previous,active:false};}
    return book[id];
  }
  const api={score,empty,get,put,DAY,migrateWrongbook,changeWrongbook};
  if(typeof module!=="undefined")module.exports=api;else root.LearningState=api;
})(typeof window==="undefined"?globalThis:window);
