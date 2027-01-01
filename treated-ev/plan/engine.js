// Treated EV's planner, cut down for the web: the same cars, charging curves, hills and rules as the app.
(function(G){
const R=Math.PI/180;
const flat=(a,b)=>{const y=(b[0]-a[0])*69.05,x=(b[1]-a[1])*69.17*Math.cos((a[0]+b[0])/2*R);return Math.sqrt(x*x+y*y)};
const speedCost=v=>.308+.0000486*v*v;
const cold=f=>f==null?1:f<25?1.2:f<40?1.12:f<50?1.06:1;
// How long the road is at each point, scaled to the distance the directions give.
function road(pts,miles){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+flat(pts[i-1],pts[i]));const k=miles/(cum[cum.length-1]||1);return{pts,cum:cum.map(x=>x*k),miles}}
function at(r,m){let lo=0,hi=r.cum.length-1;while(hi-lo>1){const c=lo+hi>>1;r.cum[c]<=m?lo=c:hi=c}const s=r.cum[hi]-r.cum[lo],t=s>0?Math.min(1,Math.max(0,(m-r.cum[lo])/s)):0,a=r.pts[lo],b=r.pts[hi];return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
function bearing(a,b){const p=a[0]*R,q=b[0]*R,d=(b[1]-a[1])*R;return(Math.atan2(Math.sin(d)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(d))/R+360)%360}
function weatherFactor(w,brg){if(!w)return 1;let f=1;if(w.wind!=null&&w.from!=null)f+=.009*w.wind*Math.cos((w.from-brg)*R);if(w.wet)f*=w.wet;return Math.min(1.35,Math.max(.85,f*cold(w.f)))}
// Battery % used from the start to every half mile: speed, weather and hills.
function usage(r,car,o){
  const n=Math.max(4,Math.round(r.miles/.5)),step=r.miles/n,mph=r.miles/(o.minutes/60);
  const pace=mph>=50?speedCost(o.pace)/speedCost(75):1;
  let base=(mph>=50?.56:car.beats?(mph>=45?.44:.42):(mph>=45?.5:.46))*car.scale;
  if(car.epa>50)base=Math.min(Math.max(base,100/(car.epa*(car.beats?1.15:1.05))),100/(car.epa*.45));
  base*=pace;
  const h=o.heights,kg=1000+18*car.kwh,rise=d=>{const e=kg*9.81*Math.abs(d)/3.6e6;return(d>0?e/.9:-e*.6)/car.kwh*100};
  let sm=null;if(h&&h.length>2){let last=h.find(x=>x!=null)||0;const g=h.map(x=>x==null?last:(last=x));sm=g.map((_,i)=>(g[Math.max(0,i-1)]+g[i]+g[Math.min(g.length-1,i+1)])/3)}
  const U=[0];let ref=sm?sm[0]:0;
  for(let i=1;i<=n;i++){
    const m=(i-.5)*step,w=o.weather&&o.weather.length?o.weather[Math.min(o.weather.length-1,Math.floor(m/r.miles*o.weather.length))]:null;
    const j=Math.max(1,m-5),brg=bearing(at(r,j),at(r,Math.min(r.miles,j+10)));
    const f=step*base*weatherFactor(w,brg);let e=0;
    if(sm){const x=sm[Math.min(sm.length-1,Math.round(i/n*(sm.length-1)))],d=x-ref;if(Math.abs(d)>=3){e=rise(d);ref=x}}
    U.push(U[i-1]+f+e);
  }
  const use=m=>{const x=Math.min(n,Math.max(0,m/step)),i=Math.min(n-1,Math.floor(x));return U[i]+(U[i+1]-U[i])*(x-i)};
  return{use,base,between:(a,b)=>Math.max(use(b)-use(a),(b-a)*base*.1)};
}
function takes(car,s,adapter){const f=s[7],ccs=f&1,nacs=f&2,tesla=f&4,open=f&8;
  if(car.tesla)return tesla||nacs?true:!!(ccs&&adapter);
  if(tesla)return !!open&&!!(ccs&&car.port===0||car.port===1||adapter);
  return car.port===1?true:!!(ccs||nacs&&adapter)}
const DEALER=/\b(genesis|audi|bmw|lexus|acura|infiniti|volvo|porsche|mitsubishi|ford|chevrolet|chevy|buick|gmc|cadillac|toyota|nissan|kia|hyundai|dealership|motors|volkswagen|subaru|chrysler|jeep|dodge|auto|automotive|honda|mazda|ram)\b/i;
const HOTEL=/\b(hotel|inn|suites|marriott|hilton|hyatt|resort|lodge|motel)\b/i;
function penalty(s,extra,net,wrong){const n=s[6],name=s[2];let m=7+extra/50*60;
  m+=n<2?20:n<4?15:n<6?8:n<8?3:-2;
  if(!net)m+=15;if(!(s[7]&4)&&!/hub|starbucks/i.test(name)&&DEALER.test(name)&&net!=='IONNA')m+=15;
  if(s[7]&16)m+=4;if(HOTEL.test(name))m+=n>=16?2:6;if(wrong)m+=25;
  if(/(service|travel) plaza/i.test(name)&&!wrong)m-=10;return Math.max(m,4)}
function near(r,db,car,o,reach){
  // Squares the road goes through, then the closest point on it for each charger in them.
  const g=.1,cells=new Map();let next=0;
  for(let i=0;i<r.pts.length;i++){if(r.cum[i]<next&&i<r.pts.length-1)continue;next=r.cum[i]+.25;const p=r.pts[i],a=Math.floor(p[0]/g),b=Math.floor(p[1]/g);for(let x=-1;x<2;x++)for(let y=-1;y<2;y++){const k=(a+x)+','+(b+y);let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(i)}}
  const out=[];
  for(const s of db.s){if(s[5]<50||!takes(car,s,o.adapter))continue;const p=[s[0]/1e4,s[1]/1e4],c=cells.get(Math.floor(p[0]/g)+','+Math.floor(p[1]/g));if(!c)continue;
    let d=1e9,k=0;for(const i of c)for(let j=Math.max(1,i-3);j<=Math.min(r.pts.length-1,i+3);j++){const a=r.pts[j-1],b=r.pts[j],q=Math.cos(p[0]*R),ax=(p[1]-a[1])*q,ay=p[0]-a[0],bx=(b[1]-a[1])*q,by=b[0]-a[0],l=bx*bx+by*by,t=l?Math.min(1,Math.max(0,(ax*bx+ay*by)/l)):0,e=flat(p,[a[0]+by*t,a[1]+(b[1]-a[1])*t]);if(e<d){d=e;k=r.cum[j-1]+(r.cum[j]-r.cum[j-1])*t}}
    if(d>reach||k<1||k>r.miles-1)continue;
    const brg=bearing(at(r,Math.max(0,k-4)),at(r,Math.min(r.miles,k+4))),dir=/\b(north|south|east|west)[ -]?b(?:oun)?d\b/i.exec(s[2])||/(?<!, )\b(N|S|E|W)B\b/.exec(s[2])||/\b(north|south|east|west)(?:ern)? (?:service|travel) (?:plaza|area|center)/i.exec(s[2]);let wrong=false;
    if(dir){const want={n:0,e:90,s:180,w:270}[dir[1][0].toLowerCase()],a=Math.abs((brg-want+540)%360-180);wrong=a>100}
    // A plaza on the other side of the highway: there's no way across to it.
    if(wrong)continue;
    const extra=d*2.4,kw=Math.min(s[5],s[7]&4?car.tcap:999);
    out.push({s,mile:k,off:d,extra,kw,net:db.nets[s[4]],pen:penalty(s,extra,db.nets[s[4]],wrong),p,wrong})}
  return out.sort((a,b)=>a.mile-b.mile)}
function table(car,kw){const t=[0],c=car.curve;for(let i=0;i<100;i++){const x=(i+.5)/5,j=Math.min(19,Math.floor(x)),k=c[j]+(c[j+1]-c[j])*(x-j);t.push(t[i]+car.kwh/100/Math.max(3,Math.min(kw,k)*.9)*60)}return t}
const FLOOR=12,AIM=20;
function plan(r,db,car,o){
  const u=usage(r,car,o),tabs=new Map(),tab=kw=>{const k=Math.round(kw);let t=tabs.get(k);if(!t)tabs.set(k,t=table(car,k));return t};
  let best=null,all=[];
  for(const reach of[3,8,20]){
    all=near(r,db,car,o,reach);
    // The five best sites in every eight miles are plenty to choose from.
    const bins=new Map();for(const c of all){const t=tab(c.kw);c.rank=c.pen+t[60]-t[20];const k=Math.floor(c.mile/8);let b=bins.get(k);if(!b)bins.set(k,b=[]);b.push(c)}
    const C=[];for(const b of bins.values())C.push(...b.sort((a,b)=>a.rank-b.rank).slice(0,5));C.sort((a,b)=>a.mile-b.mile);
    best=search(r,u,C,tab,o);if(best)break}
  if(!best)return{ok:false,use:u.between(0,r.miles),all};
  let soc=o.start,m=0,charge=0;const stops=[];
  for(const x of best){const arr=soc-u.between(m,x.c.mile)-x.c.extra/2*u.base,t=tab(x.c.kw);const mins=t[x.to]-t[Math.max(0,Math.floor(arr))]+3;charge+=mins;
    stops.push({c:x.c,arrive:Math.round(arr),to:x.to,mins:Math.max(5,Math.round(mins)),leave:x.to});soc=x.to-x.c.extra/2*u.base;m=x.c.mile}
  const end=soc-u.between(m,r.miles);
  for(const s of stops)s.backup=backup(s,all,u,r);
  return{ok:true,stops,end:Math.round(end),charge:Math.round(charge),minutes:o.minutes+charge+stops.length*4+stops.reduce((a,s)=>a+s.c.extra/40*60,0),u,all}}
function backup(st,all,u){let b=null;for(const c of all){if(c===st.c||c.wrong||flat(c.p,st.c.p)<.12)continue;const back=c.mile<st.c.mile-.5,d=flat(c.p,st.c.p)*1.25;const left=st.arrive-(c.mile>st.c.mile?Math.max(d*u.base,u.between(st.c.mile,c.mile)):d*u.base);if(left<5)continue;const cost=d+(back?d*.6:0)+(c.s[6]<4?6:0)+(c.kw<100?6:0)+(!c.net?6:0);if(!b||cost<b.cost)b={c,d,left:Math.round(left),cost,back}}return b}
function search(r,u,C,tab,o){
  // Quickest way through: every site, every battery level it can be reached with.
  const N=C.length,nodes=[{mile:0,extra:0},...C,{mile:r.miles,extra:0}],last=N+1,cost=nodes.map(()=>new Float64Array(101).fill(1e9)),from=nodes.map(()=>new Array(101).fill(null));
  cost[0][Math.round(o.start)]=0;
  for(let i=0;i<=N;i++){const a=nodes[i],t=i?tab(a.kw):null;
    let any=false;for(let s=0;s<=100;s++)if(cost[i][s]<1e8){any=true;break}if(!any)continue;
    for(let j=i+1;j<=last;j++){const b=nodes[j];if(i&&b.mile-a.mile<1&&j!==last)continue;
      const need=u.between(a.mile,b.mile)+(a.extra+b.extra)/2*u.base;if(need>100-FLOOR)break;
      const hard=j===last?11:FLOOR;
      for(let s=11;s<=100;s++){const c0=cost[i][s];if(c0>=1e8)continue;
        const outs=i?[Math.min(100,Math.max(s+3,Math.ceil(need+AIM))),80,90]:[s];
        for(let q=0;q<outs.length;q++){const to=outs[q];if(i&&(to<s+3))continue;if(q&&to<=outs[0])continue;const arr=to-need;if(arr<hard)continue;
          const A=Math.floor(arr);let c=c0;
          if(i)c+=t[to]-t[s]+9+a.pen+Math.max(0,to-80)*.8+Math.max(0,to-90)*1.5+Math.max(0,s-(AIM+5))*.6;
          c+=Math.max(0,AIM-arr)*1.1+Math.max(0,15-arr)*2;
          if(c<cost[j][A]){cost[j][A]=c;from[j][A]=[i,s,to]}}}}}
  let e=-1,m=1e9;for(let s=0;s<=100;s++)if(cost[last][s]<m){m=cost[last][s];e=s}if(e<0)return null;
  const out=[];let j=last,s=e;while(j){const f=from[j][s];if(f[0])out.unshift({c:nodes[f[0]],to:f[2]});j=f[0];s=f[1]}return out}
// The fast charger to count on for the drive home: the handiest one you could reach from the far end with what's left.
function home(db,car,o,dest,left,base){
  const pick=ad=>{let b=null;for(const s of db.s){if(s[5]<50||!takes(car,s,ad))continue;const p=[s[0]/1e4,s[1]/1e4];if(Math.abs(p[0]-dest[0])>1.2||Math.abs(p[1]-dest[1])>1.8)continue;
    const d=flat(p,dest)*1.2,at=left-d*base;if(at<7)continue;const cost=d+(s[6]<2?12:s[6]<4?5:0)+(s[5]<100?8:0)+(!db.nets[s[4]]||DEALER.test(s[2])&&!(s[7]&4)?8:0);if(!b||cost<b.cost)b={s,d,left:Math.round(at),cost,net:db.nets[s[4]]}}return b};
  const c=pick(o.adapter),n=!o.adapter&&!car.tesla?pick(true):null;return{c,adapter:n&&(!c||n.d<c.d-4)?n:null}}
const car=c=>({id:c[0],name:c[1],kwh:c[2],scale:c[3],epa:c[4],port:c[5],tcap:c[6],beats:!!c[7],curve:c[8],tesla:/Tesla/.test(c[1])});
const polyline=s=>{const o=[];let i=0,a=0,b=0;while(i<s.length){for(const w of[0,1]){let r=0,h=0,c;do{c=s.charCodeAt(i++)-63;r|=(c&31)<<h;h+=5}while(c>=32);const d=r&1?~(r>>1):r>>1;w?b+=d:a+=d}o.push([a/1e5,b/1e5])}return o};
G.EV={home,road,at,plan,car,polyline,flat,bearing,usage,table};
})(typeof window==='undefined'?globalThis:window);
