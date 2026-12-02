/* V0.8 isolated blueprint solver. No dependencies. Reviewed standalone items and written responses. */
function assembleBlueprint(bank, blueprint, limit=200000, seed=20260801) {
 const axes=['unit','type','difficulty'];
 const fail=(reason,details={})=>({ok:false,reason,...details});
 if(!Array.isArray(bank)||!Number.isSafeInteger(blueprint?.total)||blueprint.total<1||blueprint.total>100||!Number.isSafeInteger(limit)||limit<1)return fail('invalid-input');
 const total=blueprint.total, quotas=axes.map(a=>new Map(Object.entries(blueprint[a]||{})));
 if(quotas.some(m=>!m.size||[...m.values()].some(n=>!Number.isSafeInteger(n)||n<0)||[...m.values()].reduce((a,b)=>a+b,0)!==total))return fail('invalid-quotas');
 const ids=new Set(), pool=[];
 for(const q of bank){
  if(q?.status!=='reviewed')continue;
  if(!axes.every((a,i)=>quotas[i].has(String(q[a]))))continue;
  if(typeof q.id!=='string'||!q.id.trim()||ids.has(q.id)||typeof q.familyId!=='string'||!q.familyId.trim()||typeof q.q!=='string'||!q.q.trim()||typeof q.why!=='string'||!q.why.trim()||typeof q.ans!=='string'||!q.ans.trim()||q.groupId||!validBlueprintItem(q))return fail('invalid-reviewed-item',{id:q.id});
  ids.add(q.id);pool.push(q);
 }
 // Seed candidate order before quota search, independently of form shuffling.
 let candidateSeed=(seed>>>0)^0x9e3779b9;
 for(let i=pool.length-1;i>0;i--){candidateSeed=(Math.imul(candidateSeed,1664525)+1013904223)>>>0;const j=Math.floor(candidateSeed/4294967296*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 const used=new Set(), stems=new Set(), chosen=[];let visits=0, exhausted=false;
 const stem=q=>q.q.normalize('NFKC').replace(/\s+/g,'').replace(/[0-9]+/g,'#');
 const available=q=>!used.has(q.familyId)&&!stems.has(stem(q))&&axes.every((a,i)=>quotas[i].get(String(q[a]))>0);
 const shortages=[];
 for(let i=0;i<axes.length;i++)for(const [key,n] of quotas[i]){
  const count=new Set(pool.filter(q=>String(q[axes[i]])===key&&available(q)).map(q=>q.familyId)).size;
  if(count<n)shortages.push({axis:axes[i],key,required:n,available:count});
 }
 if(shortages.length)return fail('insufficient-bank',{shortages});
 function search(){
  if(chosen.length===total)return true;
  if(++visits>limit){exhausted=true;return false;}
  const candidates=pool.filter(available);
  if(new Set(candidates.map(q=>q.familyId)).size<total-chosen.length)return false;
  let best=null;
  for(let i=0;i<axes.length;i++)for(const [key,n] of quotas[i]){
   if(!n)continue;
   const subset=candidates.filter(q=>String(q[axes[i]])===key);
   const count=new Set(subset.map(q=>q.familyId)).size;
   if(count<n)return false;
   if(!best||count-n<best.slack)best={subset,slack:count-n};
  }
  for(const q of best.subset){
   chosen.push(q);used.add(q.familyId);stems.add(stem(q));
   axes.forEach((a,i)=>{const k=String(q[a]);quotas[i].set(k,quotas[i].get(k)-1)});
   if(search())return true;
   axes.forEach((a,i)=>{const k=String(q[a]);quotas[i].set(k,quotas[i].get(k)+1)});
   chosen.pop();used.delete(q.familyId);stems.delete(stem(q));
   if(exhausted)return false;
  }
  return false;
 }
 if(!search())return fail(exhausted?'search-limit':'incompatible-quotas',{visits});
 return {ok:true,...buildBlueprintForms(chosen,seed),visits};
}
function validBlueprintItem(q){
 if(!q.written)return validBlueprintOptions(q);
 return (!q.opts||Array.isArray(q.opts)&&q.opts.length===0)&&Number.isSafeInteger(q.points)&&q.points>0&&Array.isArray(q.rubric)&&q.rubric.length>0&&q.rubric.every(r=>r&&typeof r.criterion==='string'&&r.criterion.trim()&&Number.isSafeInteger(r.points)&&r.points>0)&&q.rubric.reduce((n,r)=>n+r.points,0)===q.points;
}
function optionId(o){return typeof o==='string'?o:o?.id}
function validBlueprintOptions(q){
 if(!Array.isArray(q.opts)||q.opts.length!==4)return false;
 const graphical=q.opts.every(o=>o&&typeof o==='object'&&typeof o.id==='string'&&o.id.trim()&&o.figure&&typeof o.figure==='object'&&typeof o.alt==='string'&&o.alt.trim());
 const textual=q.opts.every(o=>typeof o==='string'&&o.trim());
 return (graphical||textual)&&new Set(q.opts.map(o=>optionId(o).trim())).size===4&&q.opts.some(o=>optionId(o)===q.ans);
}
function buildBlueprintForms(chosen,seed=20260801){
 let s=seed>>>0;
 const next=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const labels=shuffle([0,1,2,3]), targets=shuffle(chosen.filter(q=>!q.written).map((_,i)=>labels[i%4]));
 const A=clone(chosen), pos=new Map();
 function place(q,p){const correct=q.opts.find(o=>optionId(o)===q.ans);const wrong=shuffle(q.opts.filter(o=>optionId(o)!==q.ans));wrong.splice(p,0,correct);q.opts=wrong}
 A.filter(q=>!q.written).forEach((q,i)=>{place(q,targets[i]);pos.set(q.id,targets[i])});
 let B=shuffle(clone(A));if(B.length>1&&B.every((q,i)=>q.id===A[i].id))B.push(B.shift());
 // Permute assigned positions among items while preserving balanced counts.
 const choices=B.filter(q=>!q.written), assigned=new Array(choices.length);
 // Start from a balanced derangement, then exchange positions only when both remain valid.
 const shift=1+Math.floor(next()*3);
 choices.forEach((q,i)=>assigned[i]=(pos.get(q.id)+shift)%4);
 for(let k=0;k<choices.length*12;k++){
  const i=Math.floor(next()*choices.length),j=Math.floor(next()*choices.length);
  if(assigned[j]!==pos.get(choices[i].id)&&assigned[i]!==pos.get(choices[j].id)){
   [assigned[i],assigned[j]]=[assigned[j],assigned[i]];
  }
 }
 choices.forEach((q,i)=>place(q,assigned[i]));
 return {A,B,keys:{A:A.map(q=>q.written?null:'ABCD'[q.opts.findIndex(o=>optionId(o)===q.ans)]),B:B.map(q=>q.written?null:'ABCD'[q.opts.findIndex(o=>optionId(o)===q.ans)])}};
}
function blueprintRegression(){
 const q=(id,unit,type,difficulty,familyId=id)=>({id,unit,type,difficulty,familyId,status:'reviewed',q:'fixture '+id,ans:'yes',opts:['yes','no','maybe','never'],why:'fixture',fig:'fixture '+id});
 const b={total:2,unit:{u:1,v:1},type:{x:1,y:1},difficulty:{easy:1,hard:1}};
 const bank=[q('a','u','x','easy'),q('b','u','y','hard'),q('c','v','x','easy'),q('d','v','y','hard')];
 let n=0;const check=x=>{if(!x)throw Error('regression '+(n+1));n++};
 let r=assembleBlueprint(bank,b);check(r.ok&&r.A.length===2);
 check(['unit','type','difficulty'].every(a=>new Set(r.A.map(q=>q[a])).size===2));
 check(r.B.every((q,i)=>q.id===r.A[1-i].id&&q.fig===r.A[1-i].fig&&q.ans===r.A[1-i].ans&&q.why===r.A[1-i].why&&q.opts.findIndex(o=>optionId(o)===q.ans)!==r.A[1-i].opts.indexOf(q.ans)));
 check(new Set(r.keys.A).size===2&&new Set(r.keys.B).size===2);
 check(bank.every(q=>q.opts[0]==='yes'));
 check(assembleBlueprint(bank.slice(0,1),b).reason==='insufficient-bank');
 check(!assembleBlueprint(bank.map(q=>({...q,familyId:'same'})),b).ok);
 check(!assembleBlueprint(bank.map(q=>({...q,status:'draft'})),b).ok);
 check(assembleBlueprint(bank,{...b,total:3}).reason==='invalid-quotas');
 check(assembleBlueprint([...bank,bank[0]],b).reason==='invalid-reviewed-item');
 check(assembleBlueprint(bank.map(q=>({...q,q:'數字 '+q.id.charCodeAt(0)})),b).reason==='incompatible-quotas');
 check(assembleBlueprint(bank,b,1).reason==='search-limit');
 check(assembleBlueprint([q('a','u','x','easy'),q('b','u','y','hard'),q('c','v','x','hard'),q('d','v','y','easy')],b).reason==='incompatible-quotas');
 // Exhaustive size/seed matrix for the balanced exchange algorithm.
 for(let size=1;size<=100;size++)for(let seed=0;seed<20;seed++){
  const input=Array.from({length:size},(_,i)=>q('item-'+i,'u','x','easy'));
  const before=JSON.stringify(input), f=buildBlueprintForms(input,seed);
  const a=new Map(f.A.map(x=>[x.id,x]));
  check(f.A.length===size&&f.B.length===size&&new Set(f.B.map(x=>x.id)).size===size);
  check(f.B.every(x=>{const y=a.get(x.id);return y&&x.q===y.q&&x.fig===y.fig&&x.why===y.why&&x.ans===y.ans&&x.opts.indexOf(x.ans)!==y.opts.indexOf(y.ans)&&JSON.stringify([...x.opts].sort())===JSON.stringify([...y.opts].sort())}));
  check([f.keys.A,f.keys.B].every(keys=>{const counts=[...'ABCD'].map(k=>keys.filter(x=>x===k).length);return Math.max(...counts)-Math.min(...counts)<=1}));
  check(JSON.stringify(input)===before&&JSON.stringify(f)===JSON.stringify(buildBlueprintForms(input,seed)));
  check(['A','B'].every(form=>f.keys[form].length===size&&f[form].every((item,i)=>f.keys[form][i]==='ABCD'[item.opts.indexOf(item.ans)])));
  check(size===1||f.B.some((item,i)=>item.id!==f.A[i].id));
  check(['A','B'].every(form=>f[form].every(item=>item.opts.length===4&&new Set(item.opts).size===4)));

 }
 const visual={...bank[0],opts:['a','b','c','d'].map((id,i)=>({id,alt:'fixture '+id,figure:{kind:'segment',length:i+1}})),ans:'b'};
 const vb={total:1,unit:{u:1},type:{x:1},difficulty:{easy:1}};
 const snapshot=JSON.stringify(visual);
 for(let seed=0;seed<20;seed++){
  const f=assembleBlueprint([visual],vb,200000,seed);
  check(f.ok&&f.keys.A[0]!==f.keys.B[0]);
  check(['A','B'].every(k=>f[k][0].opts.every(o=>JSON.stringify(o)===JSON.stringify(visual.opts.find(v=>v.id===o.id)))&&f[k][0].opts['ABCD'.indexOf(f.keys[k][0])].id==='b'));
  check(JSON.stringify(visual)===snapshot);
 }
 check(assembleBlueprint([{...visual,ans:'missing'}],vb).reason==='invalid-reviewed-item');
 const written={...bank[0],id:'written',familyId:'written',q:'written fixture',written:true,opts:[],ans:'42',points:4,rubric:[{criterion:'列式',points:2},{criterion:'答案',points:2}]};
 for(let seed=0;seed<20;seed++){
  const f=assembleBlueprint([written,bank[3]],b,200000,seed);
  check(f.ok);
  check(['A','B'].every(k=>{const i=f[k].findIndex(q=>q.written);return i>=0&&f.keys[k][i]===null&&JSON.stringify(f[k][i])===JSON.stringify(written)}));
  const only=assembleBlueprint([written],vb,200000,seed);
  check(only.ok&&only.keys.A[0]===null&&only.keys.B[0]===null);
 }
 check(assembleBlueprint([{...written,points:5}],vb).reason==='invalid-reviewed-item');
 check(assembleBlueprint([{...written,rubric:[]}],vb).reason==='invalid-reviewed-item');
 const diverse=Array.from({length:40},(_,i)=>q('template-'+String.fromCharCode(65+i),'u','x','easy'));
 const quota={total:25,unit:{u:25},type:{x:25},difficulty:{easy:25}};
 const signatures=new Set();
 for(let seed=0;seed<20;seed++){
  const a=assembleBlueprint(diverse,quota,200000,seed), b=assembleBlueprint(diverse,quota,200000,seed);
  check(a.ok&&a.A.length===25&&new Set(a.A.map(x=>x.familyId)).size===25);
  check(JSON.stringify(a)===JSON.stringify(b));
  signatures.add(a.A.map(x=>x.id).sort().join('|'));
 }
 check(signatures.size>1);
 return n;
}
if(typeof module!=='undefined'&&module.exports)module.exports={assembleBlueprint,blueprintRegression,buildBlueprintForms};
