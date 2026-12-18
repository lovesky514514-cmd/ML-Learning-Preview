(function(root){
  const clone=v=>JSON.parse(JSON.stringify(v));
  const initial=q=>q.type==="m"||q.type==="o"?[]:q.type==="p"?q.items.map(()=> ""):null;
  function create(questions,saved){
    const signature=questions.map(q=>q.id+":"+q.version).join("|");
    if(saved?.signature===signature&&saved.items?.length===questions.length)return clone(saved);
    return {signature,index:0,items:questions.map(q=>({value:initial(q),help:0,checked:false,first:null,last:null,attempts:0}))};
  }
  function submit(item,correct,revealed=false){
    if(item.checked)return null;
    const attempt={value:clone(revealed?null:item.value),correct:!!correct,assistance:revealed?4:item.help,revealed,retry:item.attempts>0};
    item.attempts++;item.checked=true;item.last=attempt;if(!item.first)item.first=clone(attempt);
    return attempt;
  }
  function retry(item,q){if(!item.checked)return false;item.checked=false;item.value=initial(q);return true;}
  function valid(q,v){
    if(q.type==="p")return Array.isArray(v)&&v.every(Boolean);
    if(q.type==="o")return v.length===q.options.length;
    if(q.type==="m")return v.length>0;
    if(q.type==="f"||q.type==="n")return v!==null&&String(v).trim()!==""&&(q.type!=="n"||Number.isFinite(Number(v)));
    return v!==null;
  }
  function result(session){const items=session.items;return {complete:items.every(x=>x.first),first:items.filter(x=>x.first?.correct&&x.first.assistance===0).length,correct:items.filter(x=>x.last?.correct).length,assisted:items.filter(x=>x.first?.assistance>0).length,total:items.length};}
  const api={create,submit,retry,valid,result};if(typeof module!=="undefined")module.exports=api;else root.QuizState=api;
})(typeof window==="undefined"?globalThis:window);
