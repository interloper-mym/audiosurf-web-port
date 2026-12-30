// Small Lua 5.0 subset compiled to JavaScript: enough for the 27 scripts in the original game.
const KW=new Set('and break do else elseif end false for function if in local nil not or repeat return then true until while'.split(' '));
function lex(s){
  const out=[],re=/\s+|--\[\[[\s\S]*?\]\]|--[^\n]*|\[\[([\s\S]*?)\]\]|("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')|(0x[\da-f]+|\d*\.?\d+(?:e[-+]?\d+)?)|([A-Za-z_]\w*)|(\.\.\.|\.\.|==|~=|<=|>=|[-+*\/%^#<>=(){}\[\];:,.])/giy;
  let m;while(re.lastIndex<s.length){const at=re.lastIndex;m=re.exec(s);if(!m)throw Error('lua: bad character at '+at);
    if(m[1]!==undefined)out.push(['s',m[1]]);
    else if(m[2])out.push(['s',m[2].slice(1,-1).replace(/\\(\d{1,3}|[\s\S])/g,(_,c)=>/\d/.test(c)?String.fromCharCode(+c):({n:'\n',t:'\t',r:'\r'})[c]??c)]);
    else if(m[3])out.push(['n',Number(m[3])]);
    else if(m[4])out.push([KW.has(m[4])?'k':'i',m[4]]);
    else if(m[5])out.push(['o',m[5]])}
  out.push(['e','']);return out}
const BP={or:[1,2],and:[3,4],'<':[5,6],'>':[5,6],'<=':[5,6],'>=':[5,6],'~=':[5,6],'==':[5,6],'..':[8,7],'+':[9,10],'-':[9,10],'*':[11,12],'/':[11,12],'%':[11,12],'^':[16,15]};
export function transpile(src){
  const t=lex(src);let p=0,uid=0;const scopes=[new Set()];
  const is=v=>t[p][0]!=='s'&&t[p][1]===v,take=v=>is(v)?(p++,true):false,need=v=>{if(!take(v))throw Error(`lua: expected ${v}, got ${t[p][1]}`)};
  const name=()=>{if(t[p][0]!=='i')throw Error('lua: name expected, got '+t[p][1]);return t[p++][1]};
  const ref=n=>scopes.some(s=>s.has(n))?'l_'+n:`G.${n}`;
  const block=(...end)=>{scopes.push(new Set());let o='';while(!end.some(is)){if(t[p][0]==='e')throw Error('lua: unexpected end');o+=stat()}scopes.pop();return o};
  const args=()=>{if(t[p][0]==='s')return JSON.stringify(t[p++][1]);if(is('{'))return prim();need('(');const a=[];if(!is(')'))do a.push(expr(0));while(take(','));need(')');return a.join(',')};
  const func=self=>{need('(');const a=[];if(!is(')'))do a.push(name());while(take(','));need(')');scopes.push(new Set(a));const b=block('end');need('end');scopes.pop();return `function(${a.map(x=>'l_'+x)}){${b}}`};
  function prim(){
    const [k,v]=t[p];
    if(k==='s'){p++;return JSON.stringify(v)}
    if(k==='n'){p++;return String(v)}
    if(take('nil'))return 'undefined';if(take('true'))return 'true';if(take('false'))return 'false';
    if(take('function'))return func();
    if(take('{')){const a=[];let i=1;while(!take('}')){if(t[p][0]==='i'&&t[p+1][1]==='='){const n=name();need('=');a.push(`[${JSON.stringify(n)},${expr(0)}]`)}else if(take('[')){const e=expr(0);need(']');need('=');a.push(`[${e},${expr(0)}]`)}else a.push(`[${i++},${expr(0)}]`);take(',')||take(';')}return `new Map([${a}])`}
    return suffix()}
  function suffix(){
    let e;if(take('(')){e=`(${expr(0)})`;need(')')}else e=ref(name());
    for(;;){
      if(take('.'))e=`I(${e},${JSON.stringify(name())})`;
      else if(take('[')){e=`I(${e},${expr(0)})`;need(']')}
      else if(take(':')){const n=name(),a=args();e=`C(${e},${JSON.stringify(n)})(${a})`}
      else if(is('(')||t[p][0]==='s'&&/[\w)]$/.test(e)||is('{'))e=`${e}(${args()})`;
      else return e}}
  function expr(m){
    let a;
    if(take('not'))a=`!T(${expr(13)})`;else if(take('-'))a=`(-${expr(13)})`;else if(take('#'))a=`N(${expr(13)})`;else a=prim();
    for(;;){const o=t[p][1],b=t[p][0]==='s'?0:BP[o];if(!b||b[0]<m)return a;p++;const r=expr(b[1]);
      a=o==='and'?`A(${a},()=>${r})`:o==='or'?`O(${a},()=>${r})`:o==='..'?`S(${a},${r})`:o==='^'?`Math.pow(${a},${r})`:o==='~='?`(${a}!==${r})`:o==='=='?`(${a}===${r})`:o==='%'?`(${a}-Math.floor(${a}/${r})*${r})`:`(${a}${o}${r})`}}
  const store=(e,v)=>{const m=/^I\(([\s\S]*),([\s\S]*?)\)$/.exec(e);if(m)return `W(${e.slice(2,-1)},${v});`;return `${e}=${v};`};
  function stat(){
    if(take(';'))return '';
    if(take('if')){let o=`if(T(${expr(0)})){`;need('then');o+=block('elseif','else','end')+'}';while(take('elseif')){o+=`else if(T(${expr(0)})){`;need('then');o+=block('elseif','else','end')+'}'}if(take('else'))o+=`else{${block('end')}}`;need('end');return o}
    if(take('while')){const c=expr(0);need('do');const b=block('end');need('end');return `while(T(${c})){${b}}`}
    if(take('repeat')){const b=block('until');need('until');return `do{${b}}while(!T(${expr(0)}));`}
    if(take('do')){const b=block('end');need('end');return `{${b}}`}
    if(take('break'))return 'break;';
    if(take('return')){if(is('end')||is('else')||is('elseif')||is(';')||t[p][0]==='e')return 'return;';const a=[expr(0)];while(take(','))a.push(expr(0));return a.length>1?`return [${a}];`:`return ${a[0]};`}
    if(take('function')){let n=ref(name());while(take('.'))n=`I(${n},"${name()}")`;return store(n,func())}
    if(take('for')){const n=name();if(take('=')){const a=expr(0);need(',');const b=expr(0),c=take(',')?expr(0):'1',u=uid++;need('do');scopes.push(new Set([n]));const k=block('end');scopes.pop();need('end');return `for(let f${u}=${a},e${u}=${b},s${u}=${c};s${u}>0?f${u}<=e${u}:f${u}>=e${u};f${u}+=s${u}){let l_${n}=f${u};${k}}`}
      const v=[n];while(take(','))v.push(name());need('in');const e=expr(0);need('do');scopes.push(new Set(v));const k=block('end');scopes.pop();need('end');return `for(let [${v.map(x=>'l_'+x)}] of ${e}){${k}}`}
    if(take('local')){
      if(take('function')){const n=name();scopes.at(-1).add(n);return `let l_${n}=${func()};`}
      const v=[name()];while(take(','))v.push(name());const e=[];if(take('='))do e.push(expr(0));while(take(','));
      const again=v.map(n=>scopes.at(-1).has(n));v.forEach(n=>scopes.at(-1).add(n));
      if(v.length>1&&e.length===1)return `let [${v.map(n=>'l_'+n)}]=U(${e[0]});`;
      return v.map((n,i)=>`${again[i]?'':'let '}l_${n}=${e[i]??'undefined'};`).join('')}
    const a=[suffix()];while(take(','))a.push(suffix());
    if(take('=')){const e=[expr(0)];while(take(','))e.push(expr(0));if(a.length===1)return store(a[0],e[0]);
      const u=uid++;return `{const u${u}=${e.length===1?`U(${e[0]})`:`[${e}]`};${a.map((x,i)=>store(x,`u${u}[${i}]`)).join('')}}`}
    return a[0]+';'}
  let o='';while(t[p][0]!=='e')o+=stat();return o}
const T=v=>v!==undefined&&v!==null&&v!==false;
const HELP={T,A:(a,f)=>T(a)?f():a,O:(a,f)=>T(a)?a:f(),S:(a,b)=>`${a}${b}`,U:v=>Array.isArray(v)?v:[v],
  N:v=>v instanceof Map?v.size:v.length,I:(o,k)=>o instanceof Map?o.get(k):o?.[k],W:(o,k,v)=>{o instanceof Map?o.set(k,v):o[k]=v},
  C:(o,k)=>{const f=o instanceof Map?o.get(k):o[k];if(typeof f!=='function')throw Error('lua: no method '+k);return o instanceof Map?(...a)=>f(o,...a):f.bind(o)}};
const cls={a:'A-Za-z',d:'\\d',s:'\\s',w:'A-Za-z\\d',l:'a-z',u:'A-Z',p:'!-\\/:-@\\[-`{-~'};
function pattern(s){let o='',set=false;for(let i=0;i<s.length;i++){const c=s[i];
  if(c==='%'){const n=s[++i];o+=cls[n]?(set?cls[n]:`[${cls[n]}]`):'\\'+n}
  else if(c==='['&&!set){set=true;o+=c}else if(c===']'&&set){set=false;o+=c}
  else if(c==='-'&&!set)o+='*?';else if('\\{}|'.includes(c))o+='\\'+c;else o+=c}return o}
const START=(s,i=1)=>i<0?Math.max(0,s.length+i):Math.max(0,i-1);
const string={
  sub:(s,a=1,b=-1)=>String(s).slice(START(String(s),a),b<0?String(s).length+b+1:b),
  find:(s,q,i,plain)=>{s=String(s);const a=START(s,i);if(T(plain)){const k=s.indexOf(q,a);return k<0?undefined:[k+1,k+q.length]}
    const m=new RegExp(pattern(q)).exec(s.slice(a));return m?[a+m.index+1,a+m.index+m[0].length,...m.slice(1)]:undefined},
  gsub:(s,q,r)=>{let n=0;const o=String(s).replace(new RegExp(pattern(q),'g'),(m,...g)=>{n++;return typeof r==='function'?r(m)??m:String(r).replace(/%(.)/g,(_,c)=>c==='0'?m:/\d/.test(c)?g[c-1]:c)});return [o,n]},
  len:s=>String(s).length,lower:s=>s.toLowerCase(),upper:s=>s.toUpperCase(),byte:(s,i=1)=>s.charCodeAt(i-1),char:(...a)=>String.fromCharCode(...a),
  format:(f,...a)=>f.replace(/%0?(\d*)(?:\.(\d+))?([dsfxXg%])/g,(m,w,d,k)=>{if(k==='%')return '%';const v=a.shift(),s=k==='d'?String(Math.trunc(v)):k==='f'?Number(v).toFixed(d||6):k==='x'?v.toString(16):k==='X'?v.toString(16).toUpperCase():String(v);return s.padStart(+w||0,m[1]==='0'?'0':' ')})};
const math=new Proxy({mod:(a,b)=>a%b,floor:Math.floor,max:Math.max,min:Math.min,abs:Math.abs},{get:(o,k)=>o[k]||Math[k]});
const table={insert:(m,...a)=>{a.length>1?m.set(a[0],a[1]):m.set(m.size+1,a[0])},getn:m=>m.size};
// Build a callable script bound to one Lua channel. env.channel is the node wrapper.
export function load(src,env){
  const G={string,math,table,tonumber:v=>{const n=Number(v);return Number.isNaN(n)?undefined:n},tostring:String,pairs:m=>m,ipairs:m=>m,...env};
  // A call result used as a plain value keeps only its first return, as in Lua.
  new Function('G',...Object.keys(HELP),transpile(src))(G,...Object.values(HELP));return G}
