// Isolated V0.8 recursive geometry formula prototype. No dependencies.
function parseFormula(s){
 let i=0,depth=0;
 const symbols={parallel:"//",perp:"⊥",angle:"∠",triangle:"△",cong:"≅",sim:"∼",circ:"°",pi:"π",in:"∈",notin:"∉",cup:"∪",cap:"∩",emptyset:"∅",times:"×",div:"÷",pm:"±",ne:"≠",neq:"≠",ge:"≥",geq:"≥",le:"≤",leq:"≤",approx:"≈",because:"∵",therefore:"∴",frown:"⌢"};
 function group(){if(s[i++]!=="{")throw Error("Expected group");return seq(true)}
 function atom(){let c=s[i++];if(c==="{"){i--;return group()}if(c==="\\"){let m=/^[a-zA-Z]+/.exec(s.slice(i));if(!m){let v=s[i++];if(v==="{"||v==="}")return {t:"text",v};throw Error("Unsupported escape")}let k=m[0];i+=k.length;if(k==="begin"){if(s.slice(i,i+7)!=="{cases}")throw Error("Unsupported environment");i+=7;let stop=s.indexOf("\\end{cases}",i);if(stop<0)throw Error("Unclosed cases");let raw=s.slice(i,stop);i=stop+11;let rows=raw.split("\\\\");if(rows.length<2||rows.length>4||rows.some(x=>!x.trim()||x.includes("\\begin")||x.includes("&")))throw Error("Invalid cases rows");return {t:"cases",rows:rows.map(parseFormula)}}if(k==="overset"){let mark=group();if(mark.a.length!==1||mark.a[0].v!=="⌢")throw Error("Unsupported accent");return {t:"arc",a:group()}}if(k==="frac")return {t:k,a:group(),b:group()};if(["sqrt","overline","overrightarrow","overleftrightarrow"].includes(k))return {t:k,a:group()};if(k==="mathbin"){if(s.slice(i,i+4)==="{//}"){i+=4;return {t:"text",v:"//"}}throw Error("Unsupported mathbin")}if(Object.hasOwn(symbols,k))return {t:"text",v:symbols[k]};throw Error("Unsupported command "+k)}if(!c||"}^_".includes(c))throw Error("Unexpected token");return {t:"text",v:c}}
 function seq(close){if(++depth>32)throw Error("Too deep");let a=[];while(i<s.length&&s[i]!=="}"){let n=atom(),sup,sub;while(s[i]==="^"||s[i]==="_"){let k=s[i++];if(k==="^"){if(sup)throw Error("Duplicate script");sup=atom()}else{if(sub)throw Error("Duplicate script");sub=atom()}}a.push(sup||sub?{t:"script",a:n,sup,sub}:n)}if(close){if(s[i++]!=="}")throw Error("Unclosed group")}else if(i!==s.length)throw Error("Unexpected brace");depth--;return {t:"seq",a}}
 if(s.length>4096)throw Error("Too long");return seq(false)
}
function renderFormula(n,word=false){
 const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
 const R=x=>renderFormula(x,word),W=(k,v)=>"<m:"+k+">"+v+"</m:"+k+">";
 if(n.t==="seq")return n.a.map(R).join("");
 if(n.t==="text")return word?W("r",'<m:t xml:space="preserve">'+esc(n.v)+"</m:t>"):esc(n.v);
 if(n.t==="cases")return word?W("d",'<m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr>'+W("e",W("eqArr",n.rows.map(x=>W("e",R(x))).join("")))):'<span class="math-cases"><span aria-hidden="true">{</span><span>'+n.rows.map(x=>'<span>'+R(x)+'</span>').join("")+'</span></span>';let a=R(n.a);
 if(n.t==="frac")return word?W("f",W("num",a)+W("den",R(n.b))):'<span class="frac"><span>'+a+"</span><span>"+R(n.b)+"</span></span>";
 if(n.t==="sqrt")return word?W("rad",'<m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>'+W("e",a)):'√<span class="rad">'+a+"</span>";
 if(n.t==="overline")return word?W("bar",'<m:barPr><m:pos m:val="top"/></m:barPr>'+W("e",a)):'<span class="geom-bar">'+a+"</span>";
 if(n.t==="script")return word?W(n.sup&&n.sub?"sSubSup":n.sup?"sSup":"sSub",W("e",a)+(n.sub?W("sub",R(n.sub)):"")+(n.sup?W("sup",R(n.sup)):"")):a+(n.sub?"<sub>"+R(n.sub)+"</sub>":"")+(n.sup?"<sup>"+R(n.sup)+"</sup>":"");
 let mark=n.t==="arc"?"⌢":n.t==="overrightarrow"?"→":"↔";return word?W("acc",'<m:accPr><m:chr m:val="'+mark+'"/></m:accPr>'+W("e",a)):'<span class="geom-accent"><span>'+mark+"</span>"+a+"</span>";
}
function selfTest(){
 let cases=[["\\frac{\\overline{AB}}{\\sqrt{x^2}}","<m:bar>","<m:rad>"],["\\overline{AB}\\mathbin{//}\\overline{CD}","//","<m:bar>"],["x_{1}^{2}","<m:sSubSup>","<m:sub>"],["\\angle ABC=60^\\circ","°","<m:sSup>"],["\\{x\\in A\\}","∈","{"],["\\overrightarrow{AB}","<m:acc>","→"]];
 for(let [s,a,b] of cases){let n=parseFormula(s),w=renderFormula(n,true),h=renderFormula(n);if(!w.includes(a)||!w.includes(b)||h.includes("\\")||w.includes("\\"))throw Error(s)}
 for(let s of ["\\frac{1}{2","x^^2","\\unknown{A}","x}"]){let fail=false;try{parseFormula(s)}catch{fail=true}if(!fail)throw Error(s)}
 return "6 dual-render and 4 rejection cases passed";
}



function casesTest(){let n=parseFormula("\\begin{cases}2x+y=7\\\\x-y=2\\end{cases}");let w=renderFormula(n,true),h=renderFormula(n);if(n.a[0].rows.length!==2||!w.includes("<m:eqArr>")||!w.includes('<m:endChr m:val=""/>')||!h.includes("math-cases"))throw Error("cases output");for(let s of ["\\begin{cases}x=1\\end{cases}","\\begin{cases}x=1\\\\\\end{cases}","\\begin{cases}x=1\\\\y=2","\\begin{matrix}x\\end{matrix}"]){let rejected=false;try{parseFormula(s)}catch{rejected=true}if(!rejected)throw Error(s)}return "5 cases tests passed"}
