/* Draft misconception bank. No observed error rates claimed. */
function makeErrorBank(seed){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('seed');
 let s=seed>>>0;const rnd=n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s%n};
 const rows=[];
 for(const family of ['transpose','distribution','denominator','balance','negative']){
 for(let i=0;i<6;i++){
 const a=2+rnd(5),b=2+rnd(7),x=20+rnd(15);let q,ans,wrong,why,p;
 switch(family){
 case 'transpose': p=[a,b,a*x+b];q=a+'x + '+b+' = '+p[2]+'，求 x。';ans=x;wrong=[[(p[2]+b)/a,'移項未變號'],[p[2]/a,'忽略常數'],[p[2]-b,'未除係數']];why='先減 '+b+' 再除 '+a;break;
 case 'distribution':p=[a,b,a*(x-b)];q=a+'(x − '+b+') = '+p[2]+'，求 x。';ans=x;wrong=[[p[2]/a-b,'移項符號錯誤'],[p[2]/a,'忽略括號常數'],[(p[2]+b)/a,'去括號漏乘']];why='先除 '+a+' 再加 '+b;break;
 case 'denominator':p=[a,b,x*a+b];q='x/'+a+' + '+b+' = '+p[2]+'，求 x。';ans=(p[2]-b)*a;wrong=[[p[2]-b,'未乘分母'],[p[2]*a-b,'整數項漏乘分母'],[(p[2]+b)*a,'移項未變號']];why='先減 '+b+' 再乘 '+a;break;
 case 'balance':p=[a,b,a*x+b];q='等式 '+a+'x + '+b+' = '+p[2]+'，兩邊同減 '+b+' 後，右邊為何？';ans=p[2]-b;wrong=[[p[2],'只減左邊'],[p[2]+b,'右邊誤加'],[p[2]-2*b,'重複減去常數']];why='等量公理：兩邊同減相同數';break;
 case 'negative':p=[a,b,b-a*x];q='−'+a+'x + '+b+' = '+p[2]+'，求 x。';ans=x;wrong=[[-x,'除以負數時符號錯誤'],[p[2]-b,'未除係數'],[(p[2]+b)/(-a),'移項未變號']];why='先減 '+b+' 再除以 −'+a;break;
 }
 const fmt=v=>String(Math.round(v*1e8)/1e8);
 const opts=[fmt(ans),...wrong.map(w=>fmt(w[0]))];if(new Set(opts).size!==4)continue;
 const item={id:family+'-'+i,familyId:family,unit:'linear-equation',type:'error',difficulty:'basic',status:'draft',q,ans:fmt(ans),opts,why:why+'，答案為 '+fmt(ans)+'。',params:p,distractors:wrong.map(w=>({value:fmt(w[0]),reason:w[1]})),risk:{kind:'predicted-misconception',observedErrorRate:null,source:null}};
 if(!verifyError(item))throw Error('verification');rows.push(item);
 }}
 return rows;
}
function verifyError(q){
 const [a,b,c]=q.params;
 if(![a,b,c].every(Number.isSafeInteger)||a<2||b<2||q.opts.length!==4||new Set(q.opts).size!==4)return false;
 const check=v=>{switch(q.familyId){case 'transpose':return a*v+b===c;case 'distribution':return a*(v-b)===c;case 'denominator':return v+a*b===a*c;case 'balance':return v+b===c;case 'negative':return -a*v+b===c;default:return false;}};
 const hits=q.opts.filter(v=>check(Number(v)));
 return hits.length===1&&hits[0]===q.ans&&q.distractors.length===3&&new Set(q.distractors.map(d=>d.value)).size===3&&q.distractors.every(d=>d.value!==q.ans&&q.opts.includes(d.value)&&d.reason)&&q.risk.observedErrorRate===null;
}
if(typeof module!=='undefined'&&module.exports)module.exports={makeErrorBank,verifyError};
