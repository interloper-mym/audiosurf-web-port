// Quest3D "Expression Value" language compiled to JavaScript functions.
// Checked against the original evaluator for every formula in the game (tools/oracle/expression.ps1).
// % rounds both sides to integers; & and | are bitwise. Booleans are 1/0. A..Z are child values, TC is the frame time correction, OLD the previous result.
const FN={MAX:2,MIN:2,FLOOR:1,ROUND:1,ABS:1,SIN:1,COS:1,TAN:1,SQRT:1,FRAC:1,CEIL:1};
export const LIB={
  MAX:Math.max,MIN:Math.min,FLOOR:Math.floor,CEIL:Math.ceil,ABS:Math.abs,SIN:Math.sin,COS:Math.cos,TAN:Math.tan,SQRT:v=>v<0?Infinity:Math.sqrt(v),
  ROUND:v=>Math.floor(v+.5),FRAC:v=>Math.abs(v-Math.trunc(v)),
};
const int=v=>Math.floor(v+.5);
// Function calls, not JS operators: the original evaluates every operand, with no short-circuit.
const BOOL={or:(a,b)=>a!==0||b!==0?1:0,and:(a,b)=>a!==0&&b!==0?1:0,xor:(a,b)=>(a!==0)!==(b!==0)?1:0,bitsOr:(a,b)=>int(a)|int(b),bitsAnd:(a,b)=>int(a)&int(b),pick:(c,a,b)=>c!==0?a:b};
const PREC=[['||','|'],['&&','&'],['^'],['==','!=','='],['<','>','<=','>='],['+','-'],['*','/','%']];
export function compile(src){
  if(/^no func$/i.test(src.trim()))return ()=>0; // the original evaluator returns 0 for an invalid formula
  const tok=src.toUpperCase().match(/\d*\.?\d+(?:E[-+]?\d+)?|[A-Z_]+|&&|\|\||[=!<>]=|[-+*/%^&|<>=!?:(),]/g)||['0'];
  let i=0;const peek=()=>tok[i],eat=t=>{if(tok[i]!==t)throw Error(`expected ${t} at ${i} in "${src}"`);i++};
  const tern=()=>{const c=bin(0);if(peek()!=='?')return c;i++;const a=tern();eat(':');const b=tern();return `B.pick(${c},${a},${b})`};
  const bin=l=>{
    if(l===PREC.length)return un();
    let a=bin(l+1);
    while(PREC[l].includes(peek())){
      const o=tok[i++],b=bin(l+1);
      if(o==='||')a=`B.or(${a},${b})`;
      else if(o==='&&')a=`B.and(${a},${b})`;
      else if(o==='|'||o==='&')a=`B.bits${o==='|'?'Or':'And'}(${a},${b})`;
      else if(l===3)a=`(${a}${o==='!='?'!==':'==='}${b}?1:0)`;
      else if(l===4)a=`(${a}${o}${b}?1:0)`;
      else if(o==='/')a=`D(${a},${b})`;
      else if(o==='%')a=`M(${a},${b})`;
      else if(o==='^')a=`B.xor(${a},${b})`;
      else a=`(${a}${o}${b})`;
    }
    return a};
  const un=()=>{
    const t=tok[i++];
    if(t==='-')return `(-${un()})`;
    if(t==='+')return un();
    if(t==='!')return `(${un()}===0?1:0)`;
    if(t==='('){const e=tern();eat(')');return e}
    if(/^[\d.]/.test(t))return String(Number(t));
    if(t==='RAND'){if(peek()==='('&&tok[i+1]===')')i+=2;return 'R()'}
    if(t==='PI')return 'Math.PI';
    if(t==='TC')return 'tc';
    if(t==='OLD')return 'old';
    if(FN[t]){eat('(');const a=[tern()];while(peek()===','){i++;a.push(tern())}eat(')');return `L.${t}(${a})`}
    if(/^[A-Z]$/.test(t))return `v(${t.charCodeAt(0)-65})`;
    throw Error(`unknown token ${t} in "${src}"`)};
  const code=tern();if(i<tok.length)throw Error(`trailing ${tok[i]} in "${src}"`);
  const f=new Function('L','D','M','B','return (v,tc,old,R)=>'+code);
  return f(LIB,(a,b)=>b===0?0:a/b,(a,b)=>{b=int(b);return b===0?0:int(a)%b},BOOL);
}
