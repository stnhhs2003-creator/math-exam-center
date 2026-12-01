/* Draft parameterized bank: linear equations only; curriculum and human review pending. */
function pilot(seed, forms) {
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('invalid seed');
 let s=seed>>>0; const rand=(n)=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(s/4294967296*n)};
 const rows=[];
 // Six distinct equation structures; five variants each. Not 30 distinct families.
 const specs=[
 ['shift',(a,b,x)=>[1,b,0,x+b],(a,b,c,d)=>'x + '+b+' = '+d],
 ['scale',(a,b,x)=>[a,0,0,a*x],(a,b,c,d)=>a+'x = '+d],
 ['affine',(a,b,x)=>[a,b,0,a*x+b],(a,b,c,d)=>a+'x + '+b+' = '+d],
 ['both',(a,b,x)=>[a+1,b,a,x+b],(a,b,c,d)=>a+'x + '+b+' = '+c+'x + '+d],
 ['negative',(a,b,x)=>[-a,b,0,b-a*x],(a,b,c,d)=>a+'x + '+b+' = '+d],
 ['reverse',(a,b,x)=>[0,b+a*x,a,b],(a,b,c,d)=>b+' = '+c+'x + '+d]
 ];
 for(const [family,params,render] of specs)for(let i=0;i<5;i++){
  const x=2+rand(20), p=params(2+rand(7),2+rand(20),x), [a,b,c,d]=p;
  const opts=[x,x+1,x-1,x+2].map(String);
  const q={id:family+'-'+i,familyId:family,unit:'linear-equation',type:'calculation',difficulty:'basic',status:'draft',q:'解方程式 '+render(...p)+'。',latex:render(...p),params:p,ans:String(x),opts,why:'移項得 '+(a-c)+'x = '+(d-b)+'，故 x = '+x+'。'};
  if(!verify(q))throw Error('verification failed '+q.id);
  rows.push(q);
 }
 const result=forms?forms(rows.slice(0,25),seed):null;
 return {seed,items:rows,fixtureForms:result,formalEligible:false,reason:'Only six distinct families; cannot satisfy 25+5 unique-family quota'};
}
function verify(q){
 const [a,b,c,d]=q.params;
 if(![a,b,c,d].every(Number.isSafeInteger)||a===c||q.opts.length!==4||new Set(q.opts).size!==4)return false;
 // Independent substitution of every option; no use of generation solution.
 const hits=q.opts.filter(v=>Number.isSafeInteger(Number(v))&&a*Number(v)+b===c*Number(v)+d);
 return hits.length===1&&hits[0]===q.ans;
}
if(typeof module!=='undefined'&&module.exports)module.exports={pilot,verify};
