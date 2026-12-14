/**
 * @schema 2.11
 * @input color: color = #121A3A
 * @input background: color = #FFFFFF
 * @input shape: enum("cuadrado","redondeado","puntos") = "redondeado"
 * @input center: boolean = true
 * @input seed: number = 7
 */
const n=29, q=2, total=n+q*2;
const s=Math.min(pencil.width,pencil.height)/total;
const c=pencil.input.color, bg=pencil.input.background, shape=pencil.input.shape;
let seed=pencil.input.seed*9301+49297;
const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280;};
const nodes=[{type:"rectangle",name:"Fondo",x:0,y:0,width:pencil.width,height:pencil.height,fill:bg,cornerRadius:s*1.5}];
const inFinder=(x,y)=>(x<8&&y<8)||(x>=n-8&&y<8)||(x<8&&y>=n-8);
const cx0=Math.floor(n/2)-4, cx1=Math.floor(n/2)+4;
const inCenter=(x,y)=>pencil.input.center&&x>=cx0&&x<=cx1&&y>=cx0&&y<=cx1;
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  if(inFinder(x,y)||inCenter(x,y))continue;
  const timing=(y===6||x===6)&&((x+y)%2===0);
  if(!(timing||rnd()<0.48))continue;
  const px=(x+q)*s, py=(y+q)*s;
  if(shape==="puntos") nodes.push({type:"ellipse",name:"m",x:px+s*0.08,y:py+s*0.08,width:s*0.84,height:s*0.84,fill:c});
  else nodes.push({type:"rectangle",name:"m",x:px,y:py,width:s+0.3,height:s+0.3,fill:c,cornerRadius:shape==="redondeado"?s*0.35:0});
}
const finder=(fx,fy)=>{
  const px=(fx+q)*s, py=(fy+q)*s, r=shape==="cuadrado"?0:s*1.6;
  nodes.push({type:"rectangle",name:"ojo",x:px,y:py,width:7*s,height:7*s,fill:"#00000000",stroke:c,strokeWidth:s,strokeAlignment:"inner",cornerRadius:r});
  nodes.push({type:"rectangle",name:"pupila",x:px+2*s,y:py+2*s,width:3*s,height:3*s,fill:c,cornerRadius:shape==="cuadrado"?0:s*0.8});
};
finder(0,0);finder(n-7,0);finder(0,n-7);
return nodes;