/* Isolated V0.8 regeneration adapter; existing assembler is injected. Does not certify mathematical correctness. */
function regenerateBlueprint(bank, blueprint, assemble, seed, recent=[], attempts=12) {
 if(!Array.isArray(bank)||!Array.isArray(recent)||!Number.isInteger(seed)||seed<0||seed>4294967295||!Number.isInteger(attempts)||attempts<1||attempts>50) return {ok:false,reason:'invalid-regeneration-input'};
 let state=seed>>>0;
 const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state};
 const canonical=q=>JSON.stringify([q.familyId,q.q,q.ans,q.figure??q.fig??null]);
 const signature=items=>JSON.stringify(items.map(canonical).sort());
 const familySignature=items=>JSON.stringify(items.map(q=>q.familyId).sort());
 for(let i=0;i<attempts;i++){
  const pool=[...bank];
  for(let j=pool.length-1;j>0;j--){const k=next()%(j+1);[pool[j],pool[k]]=[pool[k],pool[j]]}
  const result=assemble(pool,blueprint,200000,next());
  if(!result.ok)return {...result,seed,attempts:i+1};
  const fingerprint=signature(result.A), families=familySignature(result.A);
  if(recent.some(x=>x.fingerprint===fingerprint||x.families===families))continue;
  return {...result,seed,fingerprint,families,attempts:i+1};
 }
 return {ok:false,reason:'recent-template-capacity-or-retry-limit',seed,attempts};
}
function seededRegression(){
 const bank=Array.from({length:40},(_,i)=>({familyId:'f'+i,q:'q'+i,ans:String(i)}));
 const fixture=(pool,b)=>({ok:true,A:pool.slice(0,b.total)});
 let count=0;const check=x=>{if(!x)throw Error('test '+count);count++};
 const original=JSON.stringify(bank);
 const first=regenerateBlueprint(bank,{total:25},fixture,42);
 check(first.ok);check(JSON.stringify(first)===JSON.stringify(regenerateBlueprint(bank,{total:25},fixture,42)));
 const second=regenerateBlueprint(bank,{total:25},fixture,42,[first]);check(second.ok&&second.families!==first.families);
 for(let seed=0;seed<100;seed++){const x=regenerateBlueprint(bank,{total:25},fixture,seed,[first]);check(x.ok&&x.families!==first.families&&x.A.length===25);}
 check(JSON.stringify(bank)===original);
 const small=bank.slice(0,25), a=regenerateBlueprint(small,{total:25},fixture,1);
 check(regenerateBlueprint(small,{total:25},fixture,2,[a],3).reason==='recent-template-capacity-or-retry-limit');
 check(!regenerateBlueprint(bank,{total:25},fixture,-1).ok);
 check(regenerateBlueprint(bank,{total:25},()=>({ok:false,reason:'insufficient-bank'}),1).reason==='insufficient-bank');
 return count;
}
if(typeof module!=='undefined'&&module.exports)module.exports={regenerateBlueprint,seededRegression};
