(async function(){
// Apple's directions and place search (free up to a daily limit). The token is public on purpose: it only works on joshtreat.com.
const MAPKIT_TOKEN='eyJraWQiOiI0UzdINTdVUEdYIiwidHlwIjoiSldUIiwiYWxnIjoiRVMyNTYifQ.eyJpc3MiOiI2V0RYODVNUTU4IiwiaWF0IjoxNzk4NzY5MTUwLCJvcmlnaW4iOiJqb3NodHJlYXQuY29tIiwic2NvcGUiOiJtYXBraXRfanMifQ.R0Ftal8lFcNjlXVNPk6YbEBywVgYnRSfIMWnboNaxKtR1YKaEc53o6k3byyzP1tJ8w-Gqdf0_VTYTGseQPK35w';
const $=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const KM=/-(CA|GB|AU)$/.test(navigator.language||''),D=m=>Math.round(KM?m*1.609344:m).toLocaleString('en-US')+(KM?' km':' mi');
const time=m=>{m=m<60?Math.round(m):Math.round(m/5)*5;const h=Math.floor(m/60);return h?h+' hr'+(m%60?' '+m%60+' min':''):m+' min'};
for(let p=100;p>=20;p-=5)$('s').add(new Option(p+'%',p));$('s').value=90;
for(const v of[60,65,70,75,80,85])$('v').add(new Option(KM?Math.round(v*1.609344/5)*5+' km/h':v+' mph',v));$('v').value=75;
const load=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.json()});
const carsP=load('cars.json').then(a=>a.map(EV.car)),dbP=()=>dbP.p||(dbP.p=load('chargers.json').catch(e=>{dbP.p=null;throw e}));
const say=t=>{$('msg').textContent=t||'';$('msg').hidden=!t};

// ---- places and roads
const plain=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-–]/g,' ').replace(/\./g,'').replace(/volkswagen/g,'vw');
const apple=MAPKIT_TOKEN?new Promise((ok,no)=>{const s=el('script');s.src='https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.core.js';s.crossOrigin='anonymous';s.async=true;s.dataset.callback='__mk';s.dataset.libraries='services,overlays';s.dataset.token=MAPKIT_TOKEN;window.__mk=()=>ok(window.mapkit);s.onerror=no;document.head.append(s)}):null;
const ST={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon',NT:'Northwest Territories',NU:'Nunavut'};
const townsP=()=>townsP.p||(townsP.p=load('places.json').then(a=>a.map(x=>({name:x[0],st:x[1],p:[x[2],x[3]],k:plain(x[0]).replace(/,/g,'').replace(/^saint /,'st '),t:' '+x[1].toLowerCase()+' '+plain(ST[x[1]]||'')}))).catch(e=>{townsP.p=null;throw e}));
// Towns come from a list on this page, biggest first: "Naples, FL", "naples florida" and "Nap" all find it.
async function towns(q){const L=await townsP(),[n,...rest]=q.split(','),k=plain(n).trim().replace(/^saint /,'st '),tail=plain(rest.join(' ')).trim(),hit=(x,name,st)=>x.k.startsWith(name)&&(!st||x.t.includes(' '+st)),out=x=>({name:x.name.replace(/^New York City$/,'New York').replace(/^Washington, D\.?C\.?$/,'Washington, DC'),sub:x.st==='DC'?'':ST[x.st]||x.st,p:x.p,get:async()=>x.p});
  let r=L.filter(x=>hit(x,k,tail));
  if(!tail&&k.includes(' ')){const w=k.split(' ');for(let i=w.length-1;i>0&&r.length<6;i--)r=r.concat(L.filter(x=>x.k===w.slice(0,i).join(' ')&&x.t.includes(' '+w.slice(i).join(' '))))}
  const e=r.filter(x=>x.k===k);return[...new Set(e.slice(0,3).concat(r))].slice(0,6).map(out)}
async function suggest(q){
  const t=await towns(q).catch(()=>[]);if(t.length&&!/^\d/.test(q))return t;
  if(apple){const mk=await apple,se=new mk.Search({region:new mk.CoordinateRegion(new mk.Coordinate(44,-96),new mk.CoordinateSpan(40,80)),includePointsOfInterest:true});
    return new Promise((ok,no)=>se.autocomplete(q,(e,d)=>e?no(e):ok(d.results.filter(r=>r.coordinate||r.completionUrl).slice(0,6).map(r=>({name:r.displayLines[0],sub:r.displayLines[1]||'',get:()=>new Promise((y,n)=>{if(r.coordinate)return y([r.coordinate.latitude,r.coordinate.longitude]);se.search(r,(e2,d2)=>e2||!d2.places.length?n(e2||Error('none')):y([d2.places[0].coordinate.latitude,d2.places[0].coordinate.longitude]))})})))))}
  return[]}
async function directions(a,b){
  if(apple){const mk=await apple;const r=await new Promise((ok,no)=>new mk.Directions().route({origin:new mk.Coordinate(a[0],a[1]),destination:new mk.Coordinate(b[0],b[1]),transportType:mk.Directions.Transport.Automobile},(e,d)=>e?no(e):ok(d.routes[0])));if(!r)throw Error('noroute');
    return{pts:r.polyline.points.flat().map(p=>[p.latitude,p.longitude]),miles:r.distance/1609.344,minutes:r.expectedTravelTime/60}}
  const d=await(await fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=polyline`)).json();if(d.code!=='Ok')throw Error('noroute');const r=d.routes[0];
  return{pts:EV.polyline(r.geometry),miles:r.distance/1609.344,minutes:r.duration/60}}

// ---- hills: the same height tiles as the app
const Z=9,tiles=new Map();
async function tile(x,y){const k=x+','+y;if(!tiles.has(k))tiles.set(k,(async()=>{const im=new Image();im.crossOrigin='anonymous';im.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`;await im.decode();const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);return g.getImageData(0,0,256,256).data})().catch(()=>null));return tiles.get(k)}
async function heights(r){const n=Math.min(1200,Math.max(6,Math.round(r.miles/.5))),out=[];
  const spots=Array.from({length:n+1},(_,i)=>{const p=EV.at(r,r.miles*i/n),N=2**Z,la=p[0]*Math.PI/180,x=(p[1]+180)/360*N,y=(1-Math.asinh(Math.tan(la))/Math.PI)/2*N;return{p,x:Math.floor(x),y:Math.floor(y),px:Math.floor(x%1*256),py:Math.floor(y%1*256)}});
  await Promise.all([...new Set(spots.map(s=>s.x+','+s.y))].map(k=>tile(...k.split(',').map(Number))));
  for(const s of spots){const t=await tile(s.x,s.y);if(!t){out.push(null);continue}const o=(s.py*256+s.px)*4,m=t[o]*256+t[o+1]+t[o+2]/256-32768,desert=s.p[0]>32.5&&s.p[0]<37&&s.p[1]>-117.5&&s.p[1]<-115;out.push(m<0&&!desert?0:m)}
  return out.filter(x=>x!=null).length*5>=out.length*4?out:null}

// ---- weather along the way (National Weather Service, and Environment Canada where that has nothing)
const DIR=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'],wx=new Map();
const hourly=p=>{const k=p[0].toFixed(2)+','+p[1].toFixed(2);if(!wx.has(k))wx.set(k,(async()=>{const a=await(await fetch('https://api.weather.gov/points/'+k)).json();const h=await(await fetch(a.properties.forecastHourly)).json();return h.properties.periods})().catch(()=>p[0]>41.5?canada(p):null).catch(()=>null).then(x=>{if(!x)wx.delete(k);return x}));return wx.get(k)};
async function canada(p){const j=await(await fetch(`https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&lang=en&limit=20&bbox=${(p[1]-1).toFixed(2)},${(p[0]-.7).toFixed(2)},${(p[1]+1).toFixed(2)},${(p[0]+.7).toFixed(2)}`)).json();
  const f=j.features.filter(x=>x.properties.hourlyForecastGroup?.hourlyForecasts?.length).sort((a,b)=>EV.flat(p,[a.geometry.coordinates[1],a.geometry.coordinates[0]])-EV.flat(p,[b.geometry.coordinates[1],b.geometry.coordinates[0]]))[0];if(!f)return null;
  const n=x=>{const v=x?.value?.en??x?.value??x;return v===''||v==null||isNaN(v)?null:+v};
  return f.properties.hourlyForecastGroup.hourlyForecasts.map(h=>{const t=Date.parse(h.timestamp),c=n(h.temperature);return c==null||isNaN(t)?null:{startTime:new Date(t).toISOString(),endTime:new Date(t+36e5).toISOString(),temperature:c,temperatureUnit:'C',windSpeed:String(Math.round((n(h.wind?.speed)||0)*.6214)),windDirection:h.wind?.direction?.value?.en||h.wind?.direction?.windDirFull?.en||'',shortForecast:h.condition?.en||'',probabilityOfPrecipitation:{value:n(h.lop)||0}}}).filter(Boolean)}
// No forecast at all: what the month is usually like that far north, never a mild day in January.
const typical=(lat,ms)=>{const x=Math.min(66,Math.max(25,lat))-26,m=new Date(ms).getMonth();return(24-x*.88+(6+x*.47)*Math.cos((m-6.3)/12*2*Math.PI))*1.8+32};
const nearHour=(ps,t)=>{const h=ps.find(p=>Date.parse(p.startTime)<=t&&Date.parse(p.endTime)>t);if(h)return h;const e=Date.parse(ps[ps.length-1].endTime),s=Date.parse(ps[0].startTime);return t>=e?ps.find(p=>Date.parse(p.startTime)<=t-864e5&&Date.parse(p.endTime)>t-864e5)||(t-e<864e5?ps[ps.length-1]:null):s-t<2*36e5?ps[0]:null};
async function weather(r,minutes,leave){const n=Math.max(1,Math.min(8,Math.round(r.miles/90)));
  const got=await Promise.all(Array.from({length:n},async(_,i)=>{const f=(i+.5)/n,ps=await Promise.race([hourly(EV.at(r,r.miles*f)),new Promise(y=>setTimeout(()=>y(null),9000))]);if(!ps)return null;const t=leave+minutes*f*6e4,h=nearHour(ps,t);if(!h)return null;const s=h.shortForecast.toLowerCase(),pop=h.probabilityOfPrecipitation&&h.probabilityOfPrecipitation.value||0;
    return{f:h.temperatureUnit==='C'?h.temperature*1.8+32:h.temperature,wind:Math.max(...(h.windSpeed.match(/\d+/g)||[0]).map(Number)),from:Math.max(0,DIR.indexOf(h.windDirection))*22.5,wet:/snow|sleet|ice|flurr/.test(s)&&pop>=50?1.12:/heavy rain/.test(s)?1.1:/rain|shower|storm/.test(s)&&pop>=50?1.05:1}}));
  if(got.every(x=>!x)){const a=got.map((_,i)=>({f:typical(EV.at(r,r.miles*(i+.5)/n)[0],leave)}));a.guess=true;return a}return got.map((x,i)=>x||got.slice(i).find(Boolean)||got.slice(0,i).reverse().find(Boolean))}

// ---- the form
const years=n=>{const m=n.match(/^(\d{4})(?:[–-](\d{2}))?/);if(!m)return[0,9999];const a=+m[1];return[a,m[2]?Math.floor(a/100)*100+ +m[2]:a]};
const fits=(n,q)=>{const p=plain(n),[a,b]=years(n);return plain(q).split(' ').filter(Boolean).every(w=>p.includes(w)||(/^\d{4}$/.test(w)&&+w>=a&&+w<=b))};
let car=null,autorun=false;const place={a:null,b:null};
function options(ul,items,pick){ul.innerHTML='';for(const x of items){const li=el('li'),b=el('button');b.type='button';b.append(el('span','',x.name));if(x.sub){const s=el('span','',', '+x.sub);s.style.color='var(--soft)';b.append(s)}b.onclick=()=>pick(x);li.append(b);ul.append(li)}ul.hidden=!items.length}
// Only the networks someone ticks. Superchargers show up only for a car that can plug in there.
const NETS=[['tesla','Tesla Superchargers'],['ea','Electrify America'],['evgo','EVgo'],['ionna','IONNA'],['cp','ChargePoint'],['rivian','Rivian Adventure'],['ford','Ford'],['francis','Francis Energy'],['mb','Mercedes-Benz'],['flo','FLO']];
for(const[k,n]of NETS){const l=el('label','check'),i=el('input');i.type='checkbox';i.id='n-'+k;i.onchange=netText;l.append(i,el('span','',n));$('nl').append(l)}
const picked=()=>NETS.filter(([k])=>$('n-'+k).checked);
function netText(){const p=picked();$('nt').textContent=!p.length?'any':p.length<3?p.map(x=>x[1]).join(' and '):p.length+' picked'}
function teslaOnly(){const ok=!!car&&(car.tesla||car.port===1||$('ad').checked),t=$('n-tesla');t.parentNode.hidden=!ok;if(!ok)t.checked=false;netText()}
const onNets=(db,p)=>{if(!p.length)return db;const s=new Set(p.map(x=>x[1]));return{...db,s:db.s.filter(q=>q[7]&4?s.has('Tesla Superchargers'):s.has(db.nets[q[4]]))}};
$('ad').addEventListener('change',teslaOnly);
function pickCar(c){car=c;$('car').value=c.name;$('cl').hidden=true;$('none').hidden=true;$('adbox').hidden=c.port===1&&!c.tesla;$('ad').checked=false;teslaOnly();$('adt').textContent=c.tesla?'I carry a CCS adapter':'I carry a NACS adapter for Superchargers';try{localStorage.setItem('plan.car',c.id)}catch(e){}if(autorun){autorun=false;say('');run()}}
$('car').addEventListener('input',async()=>{car=null;$('adbox').hidden=true;teslaOnly();const q=$('car').value.trim(),cars=await carsP;if(q!==$('car').value.trim())return;const hits=q.length<2?[]:cars.filter(c=>fits(c.name,q)).sort((a,b)=>years(b.name)[1]-years(a.name)[1]);options($('cl'),hits.slice(0,8),pickCar);$('none').hidden=q.length<2||hits.length>0});
for(const k of['a','b']){const inp=$(k),ul=$(k+'l');let t,run=0;
  inp.addEventListener('input',()=>{place[k]=null;clearTimeout(t);const q=inp.value.trim(),me=++run;if(q.length<2){ul.hidden=true;return}
    t=setTimeout(async()=>{try{const r=await suggest(q);if(me===run)options(ul,r,async x=>{run++;inp.value=x.name+(x.sub?', '+x.sub:'');ul.hidden=true;place[k]={name:x.name,p:null,get:x.get};try{place[k].p=await x.get()}catch(e){}})}catch(e){}},apple?250:60)});}
async function settle(k){if(place[k]){if(!place[k].p)place[k].p=await place[k].get();return place[k]}const q=$(k).value.trim();if(q.length<2)return null;const r=await suggest(q);if(!r.length)return null;$(k).value=r[0].name+(r[0].sub?', '+r[0].sub:'');$(k+'l').hidden=true;return place[k]={name:r[0].name,p:await r[0].get()}}

$('f').addEventListener('submit',e=>{e.preventDefault();run()});
let busy=false;
async function run(){
  if(busy)return;say('');
  if(!car){const q=$('car').value.trim(),h=q.length>1?(await carsP).filter(c=>fits(c.name,q)):[];if(h.length===1)pickCar(h[0]);else{say(q?'Pick your car from the list.':'Which car are you driving?');$('car').focus();$('car').dispatchEvent(new Event('input'));return}}
  busy=true;$('go').disabled=true;$('go').textContent='Working it out…';
  try{
    let A,B;try{[A,B]=await Promise.all([settle('a'),settle('b')])}catch(e){throw Error('place')}
    if(!A){say("Where are you starting from? I couldn't find that one.");$('a').focus();return}if(!B){say("Where are you going? I couldn't find that one.");$('b').focus();return}
    let d;try{d=await directions(A.p,B.p)}catch(e){throw Error(e.message==='noroute'?'noroute':'net')}
    if(d.miles>3500){say('That one is too long for this page. Try it in the app.');return}
    if(d.miles<2){say("Those two are right next to each other.");return}
    const r=EV.road(d.pts,d.miles),w=$('w').value,leave=w==='tom'?new Date(new Date().setHours(33,0,0,0)).getTime():Date.now();
    const pace=+$('v').value,[db,h,wea]=await Promise.all([dbP(),heights(r).catch(()=>null),w==='now'||w==='tom'?weather(r,d.minutes,leave).catch(()=>null):[{f:+w}]]);
    const mph=d.miles/(d.minutes/60),hw=mph>=55?.9:mph>=45?.6:.2,drive=d.minutes,at=v=>drive*(1-hw+hw*75/v);
    const o={minutes:drive,at,pace,start:+$('s').value,adapter:$('ad').checked,tires:$('wt').checked,heights:h,weather:wea};
    const nets=picked(),use=onNets(db,nets),p=EV.plan(r,use,car,o);o.only=nets;
    if(p.ok)p.minutes+=at(pace)-drive;
    show(p,{A,B,d,w,wea,h,o,r,db,use});
    history.replaceState(null,'','#c='+encodeURIComponent(car.id)+'&t='+[A,B].map(x=>x.p.map(n=>n.toFixed(3)).join(',')+','+encodeURIComponent(x.name).replace(/[.!~*'();]/g,c=>'%'+c.charCodeAt(0).toString(16))).join(';')+'&s='+o.start+'&v='+pace+'&w='+w+(o.adapter?'&ad=1':'')+(o.tires?'&wt=1':'')+(nets.length?'&n='+nets.map(x=>x[0]).join('.'):''));
  }catch(e){console.log(e);say(e.message==='noroute'?"There's no road between those two.":"That didn't load. Check your connection and try it again.")}
  finally{busy=false;$('go').disabled=false;$('go').textContent='Show my stops'}
}
const title=c=>{const n=c.s[2],net=c.net;if(c.s[7]&4)return'Tesla Supercharger';const l=n.toLowerCase();return!net||l.includes(net.toLowerCase())?n:net+' · '+n};
const where=c=>(c.s[7]&4?c.s[2].replace(/,? ?[A-Z]{2}$/,m=>m):'')||c.s[3];
function show(p,x){
  const R=$('r');R.innerHTML='';R.hidden=false;const short=car.name.replace(/^\d{4}(–\d{2})? /,'');
  if(!p.ok){R.append(el('h2','big',"I couldn't find a way to do that one."),el('p','',x.o.only.length?`There's a stretch on this drive with no ${x.o.only.map(q=>q[1]).join(' or ')} fast charger your car can reach. Tick another network, or untick them all, and try it again.`:'There\'s a stretch on this drive with no fast charger your car can reach'+(x.o.adapter||car.tesla?'.':'. If you carry a NACS adapter, tick the box and try it again, since it opens up a lot more Superchargers.')));R.append(app(x));go(R);return}
  const n=p.stops.length;
  R.append(el('p','sub',`${x.A.name} to ${x.B.name} · ${short}`),el('h2','big',n?`${n} stop${n>1?'s':''}, ${time(p.stops.reduce((a,s)=>a+s.mins,0))} of charging`:'No charging stop needed'));
  const g=el('div','nums');for(const[a,b]of[[D(x.d.miles),'drive'],[time(p.minutes).replace(' hr','h').replace(' min','m'),'total'],[p.end+'%','at the end']]){const q=el('div');q.append(el('b','',a),el('span','',b));g.append(q)}R.append(g,chart(p,x));
  const ul=el('ul','stops');
  p.stops.forEach((s,i)=>{const li=el('li'),h=el('div','n'),shut=i>0&&IOS!==null;h.append(el('span','',shut?`Stop ${i+1} · ${s.c.s[3]||where(s.c)}`:title(s.c)),el('span','',`${s.mins} min`));if(shut){li.append(h,el('p','',`${D(s.c.mile)} in. Get there with ${s.arrive}%, charge to ${s.to}%.`));ul.append(li);return}
    li.append(h,el('p','',[where(s.c),s.c.s[6]+(s.c.s[6]===1?' stall':' stalls'),s.c.s[5]+' kW'].filter(Boolean).join(' · ')),el('p','',`${D(s.c.mile)} in. Get there with ${s.arrive}%, charge to ${s.to}%.`));
    ul.append(li)});
  const li=el('li'),h=el('div','n end');h.append(el('span','',x.B.name),el('span','',p.end+'%'));if(p.end<15)h.lastChild.style.color='#FFC04D';li.append(h);ul.append(li);R.append(ul);
  if(IOS!==null)R.append(get(n));
  const back=el('div','full');back.hidden=true;R.append(back);rideHome(back,p,x).catch(()=>{});
  const sp=speeds(x);if(sp)R.append(sp);
  const bits=[];if(x.wea&&x.w!=='65'){const t=x.wea.map(q=>q.f),lo=Math.min(...t),hi=Math.max(...t),T=f=>KM?Math.round((f-32)/1.8)+'°C':Math.round(f)+'°F';bits.push(`${x.wea.guess?'No forecast right now, so this is for typical '+new Date().toLocaleString('en-US',{month:'long'})+' weather, about ':'Figured for '}${lo===hi?T(lo):T(lo)+' to '+T(hi)} on the way`)}else if(!x.wea)bits.push("The forecast wasn't available, so this is for a mild day");else bits.push('Figured for a mild day');
  if(!x.h)bits.push("hills aren't counted this time");R.append(el('p','hint',bits.join('; ')+'.'),app(x));go(R)}
// The far end: plenty of trips end somewhere with nothing fast close by. Said only when that's so, and by the road there, since the short way over a mountain can be shut all winter.
async function rideHome(g,p,x){const n=x.B.name==='Here'?'there':x.B.name,base=p.u.base;
  if(p.u.between(0,x.r.miles)+12<p.end)return;
  const best=async ad=>{const L=EV.home(x.db,car,ad,x.B.p);if(!L.length)return null;if(L[0].d<3&&!L[0].extra)return{close:true};
    const R=await Promise.all(L.map(c=>directions(x.B.p,c.p).then(d=>({...c,mi:d.miles,left:Math.round(p.end-d.miles*base)})).catch(()=>null)));if(R.every(r=>!r))throw Error('net');
    return R.filter(r=>r&&r.left>=7).sort((a,b)=>a.mi+a.extra-b.mi-b.extra)[0]||null};
  const c=await best(x.o.adapter);if(c&&(c.close||c.mi<=6))return;
  const w=x.o.adapter||car.tesla?null:await best(true),ad=w&&(w.close||!c||w.mi<c.mi-4)?w:null,q=c=>(c.s[7]&4?'Tesla Supercharger':(c.net||c.s[2]))+' in '+c.s[3]+', about '+D(c.mi)+' by road';
  const t=c?`The closest good fast charger to ${n} is the ${q(c)}. You'd get to it with about ${c.left}%, so plan on that before you head back, or plug in while you're there.`:`There's no fast charger near ${n} that you could reach with ${p.end}%. Leave your last stop with more, or make sure you can plug in while you're there.`;
  g.append(el('b','','For the ride home'),document.createElement('br'),t+(ad?(ad.close?' With a NACS adapter, you could use the Supercharger right there.':` With a NACS adapter, you could use the ${q(ad)}.`):''));g.hidden=false}
function go(R){R.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})}
// iPhone or iPad: true. A computer: false. Android: null, where there's no app to send anyone to, so nothing is held back.
const UA=navigator.userAgent,IOS=/Android/i.test(UA)?null:/iPhone|iPad|iPod/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1);
const STORE='https://apps.apple.com/app/id6850316163';
// The same drive slower and faster. The app's Pro shows each one; this only says whether it's worth a look.
function speeds(x){
  const mine=x.o.pace,all=[65,70,75,80].filter(v=>Math.abs(v-mine)>=4);
  const base=EV.plan(x.r,x.use,car,x.o);if(!base.ok)return null;const total=(p,v)=>p.minutes-x.o.minutes+x.o.at(v),b=total(base,mine);
  const rows=all.map(v=>{const p=EV.plan(x.r,x.use,car,{...x.o,pace:v});return p.ok?{v,min:total(p,v),stops:p.stops.length}:null}).filter(Boolean);if(!rows.length)return null;
  const n=base.stops.length,fewer=rows.filter(q=>q.v<mine&&q.stops<n).sort((a,c)=>c.v-a.v)[0],up=rows.find(q=>q.v>mine);
  const drive=up?x.o.at(mine)-x.o.at(up.v):0,back=up?Math.round(drive-(b-up.min)):0;
  const say=fewer?`Slow down a little and you'd skip ${n-fewer.stops>1?(n-fewer.stops)+' stops':'a stop'}.`:up&&back>=3&&back<drive?`Going faster saves less than you'd think: the extra charging takes back about ${back} min.`:up&&back>=drive&&drive>=3?"Going faster doesn't get you there any sooner on this one.":n?"What if you drove it faster or slower?":null;
  if(!say)return null;
  const d=el('div','pro');d.append(el('span','tag','PRO'),el('h3','',say),el('p','',IOS===null?'Compare Speeds in Treated EV Pro shows the time, stops and charging cost at each one. It\'s on iPhone and iPad.':'Compare Speeds in Treated EV Pro shows this drive at each speed: the time, the stops and what the charging costs.'));return d}
// The one thing to do next, right under the stops. On a computer, the code puts it on their phone.
function get(n){const g=el('div','cta'),t=el('div');t.append(el('h3','',n>1?`See the exact charger for stop${n>3?'s 2 to '+n:n>2?'s 2 and 3':' 2'}`:'Take this trip with you'),el('p','',n>1?'Plan this drive in Treated EV. It\'s free on iPhone and iPad.':'Treated EV plans it on your iPhone or iPad, and it\'s free.'));
  const a=el('a','get',IOS?'Get the free app':'Get it free on the App Store');a.href=STORE;t.append(a);g.append(t);
  if(!IOS){const f=el('figure'),i=el('img');i.src='get-app.svg';i.width=i.height=116;i.alt='Code that opens Treated EV in the App Store';f.append(i,el('figcaption','','Scan with your iPhone'));g.append(f)}return g}
function app(x){
  const d=el('div','app'),b=el('button','share','Copy a link to this trip'),ac=el('div','acts');b.type='button';
  b.onclick=async()=>{const u=location.href;try{if(navigator.share&&matchMedia('(pointer:coarse)').matches){await navigator.share({title:'EV trip',url:u});return}await navigator.clipboard.writeText(u);b.textContent='Copied'}catch(e){if(e.name!=='AbortError')b.textContent='Copy it from the address bar'}setTimeout(()=>b.textContent='Copy a link to this trip',2500)};
  if(IOS===null){d.append(el('p','','Treated EV is only on iPhone and iPad for now.'),b);return d}
  d.append(el('h3','','Try Pro free for 7 days'));
  const l=el('ul','perks');for(const t of['Compare speeds on any trip: time, stops and cost','A graph of every charge, so you can see if you got what you paid for','Every drive and charge, by day','Range and efficiency tests for your own car'])l.append(el('li','',t));
  const a=el('a','get','Start the free trial in the app');a.href=STORE;ac.append(a,b);
  d.append(l,ac,el('p','fine','The free trial comes with the yearly plan. After 7 days it\'s $24.99 a year unless you cancel, or skip the trial and pay $2.99 a month. US prices. The app is free to download, and so is planning trips in it.'));
  if(IOS){const o=el('a','','Already have it? Open this trip');const e=encodeURIComponent(x.B.name).replace(/[.!~*'();]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());o.href='treatedbattery://trip?p='+x.B.p.map(n=>n.toFixed(4)).join(',')+','+e;const p=el('p');p.style.margin='1rem 0 0';p.append(o);d.append(p)}
  return d}
function chart(p,x){const W=Math.max(300,Math.min(640,document.querySelector('main').clientWidth-90)),H=W<450?165:190,l=42,r=10,t=22,b=26,M=x.d.miles,X=m=>l+(W-l-r)*m/M,Y=v=>t+(H-t-b)*(1-v/100),ns='http://www.w3.org/2000/svg',S=(k,a,tx)=>{const e=document.createElementNS(ns,k);for(const i in a)e.setAttribute(i,a[i]);if(tx!=null)e.textContent=tx;return e};
  const s=S('svg',{viewBox:`0 0 ${W} ${H}`,class:'chart',role:'img','aria-label':'Battery level along the drive: '+p.stops.map(q=>`down to ${q.arrive}%, charged to ${q.to}%`).concat(`${p.end}% at the end`).join('; ')});
  for(const v of[0,50,100])s.append(S('line',{x1:l,x2:W-r,y1:Y(v),y2:Y(v),stroke:'#2C2C30'}),S('text',{x:l-7,y:Y(v)+4,'text-anchor':'end',fill:'#B4B4BB'},v+'%'));
  let d='',m0=0,soc=x.o.start;const pts=[];const leg=(m1,end)=>{const a=p.u.use(m0),z=p.u.use(m1)-a||1,k=Math.max(2,Math.round((m1-m0)/M*80));for(let i=0;i<=k;i++){const m=m0+(m1-m0)*i/k;pts.push([X(m),Y(soc-(soc-end)*(p.u.use(m)-a)/z)])}};
  for(const q of p.stops){leg(q.c.mile,q.arrive);m0=q.c.mile;soc=q.to;pts.push([X(m0),Y(soc)])}leg(M,p.end);
  d='M'+pts.map(q=>q.map(n=>n.toFixed(1)).join(',')).join('L');s.append(S('path',{d:d+`L${X(M)},${Y(0)}L${X(0)},${Y(0)}Z`,fill:'rgba(205,43,49,.18)'}),S('path',{d,fill:'none',stroke:'#FF5A60','stroke-width':3,'stroke-linejoin':'round'}));
  for(const q of p.stops)s.append(S('circle',{cx:X(q.c.mile),cy:Y(q.arrive),r:4.5,fill:'#FFC04D'}),S('text',{x:X(q.c.mile),y:Y(q.to)-7,'text-anchor':X(q.c.mile)>W-60?'end':'middle',fill:'#FFC04D'},q.to+'%'));
  s.append(S('circle',{cx:X(M),cy:Y(p.end),r:4.5,fill:p.end<15?'#FFC04D':'#5FD38A'}),S('text',{x:l,y:H-6,fill:'#B4B4BB'},x.A.name.slice(0,24)),S('text',{x:W-r,y:H-6,'text-anchor':'end',fill:'#B4B4BB'},x.B.name.slice(0,24)));return s}

$('src').textContent='Chargers: US Department of Energy station list, Dec 31, 2026. Weather: National Weather Service and Environment and Climate Change Canada. Hills: Terrain Tiles. '+(apple?'Roads: Apple Maps.':'Roads: © OpenStreetMap contributors, OSRM.')+' Towns: GeoNames (CC BY 4.0).'+' Your start and end go to the map and weather services to work out the drive. This site doesn\'t save them.';
// A link someone shared opens straight to their trip. One with only the places (or only the car) fills those in and waits.
async function fromLink(){const H=location.hash.slice(1).replace(/%3B(?=-?\d+(?:\.\d+)?(?:,|%2C))/gi,';').replace(/(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)%2C/gi,'$1,$2,').replace(/&amp;/g,'&'),q=new URLSearchParams(H),cars=await carsP.catch(()=>[]);let c=cars.find(c=>c.id===q.get('c'));
 const want=new URLSearchParams(location.search).get('car');
 if(!c&&!want){let id=null;try{id=localStorage.getItem('plan.car')}catch(e){}c=cars.find(c=>c.id===id)}
 if(c)pickCar(c);else if(want){$('car').value=want.slice(0,40);$('car').dispatchEvent(new Event('input'))}
 const at=s=>{const m=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(.{1,200})$/.exec(s||'');if(!m)return null;let n='';try{n=decodeURIComponent(m[3]).slice(0,60)}catch(e){}return{name:n||'Here',p:[+m[1],+m[2]]}};
 const raw=k=>(new RegExp('(?:^|&)'+k+'=([^&]+)').exec(H)||[])[1],t=(raw('t')||'').split(';').map(at),b=at(raw('b'));
 const set=(k,x)=>{place[k]=x;$(k).value=x.name};
 for(const k of['s','v','w'])if(q.get(k)&&[...$(k).options].some(o=>o.value===q.get(k)))$(k).value=q.get(k);
 if(q.get('ad')&&c)$('ad').checked=true;if(q.has('wt')||q.has('t'))$('wt').checked=q.get('wt')==='1';teslaOnly();if(q.has('n')||q.has('sc')){const w=(q.get('n')||'').split('.').concat(q.get('sc')?'tesla':[]);for(const[k]of NETS){const i=$('n-'+k);i.checked=w.includes(k)&&!i.parentNode.hidden}}else if(q.has('t'))for(const[k]of NETS)$('n-'+k).checked=false;netText();
 if(t.length===2&&t[0]&&t[1]){set('a',t[0]);set('b',t[1]);if(c)run();else{autorun=true;say('Pick your car and you\'ll see the stops for this drive.');if(!want)$('car').focus()}}
 else if(b){set('b',b);say('Where are you starting from?');(c?$('a'):$('car')).focus()}}
await fromLink();addEventListener('hashchange',()=>{if(!busy)fromLink()});
window.__ev={suggest,directions,heights,weather,carsP,dbP};
})();
