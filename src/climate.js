import {sector,SEG,smooth,mix,tunnel,INTRO} from './route.js';

// Four weather fronts per district. Blend them independently of geometry
// streaming, including when a player enters in the middle of the route.
export const forecasts=[
 'Луна над морем','Грозовые сады','Двойной горизонт',
 'Затяжной дождь','Холодный туман','Гроза на высоте','Пар и пепел','Сумерки','Неоновый ливень',
 'Ледяная дымка','Шквальный ветер','Снег и сияние','Над облаками','В открытом космосе'
];
const climates=[
 [[.213,.292,.36],[.028,.051,.101],[.184,.231,.272],[.73,.88,.98],.62],
 [[.305,.372,.499],[.045,.061,.132],[.209,.241,.326],[.85,.75,1.],.914],
 [[.211,.256,.323],[.033,.036,.063],[.172,.208,.251],[.81,.873,1.],.736],
 // Horizon, zenith, ambient light, running lights, haze falloff per km
 [[.34,.436,.554],[.055,.087,.16],[.197,.242,.292],[.55,.82,1],1.0],
 [[.55,.59,.63],[.075,.114,.18],[.29,.337,.367],[1,.59,.245],.86],
 [[.50,.593,.713],[.116,.132,.24],[.31,.416,.52],[.51,.93,1],.75],
 [[.34,.222,.193],[.072,.048,.077],[.245,.205,.211],[1,.321,.083],1.4],
 [[.505,.435,.532],[.073,.063,.14],[.229,.203,.268],[.986,.71,.5],.76],
 [[.31,.129,.332],[.071,.024,.149],[.204,.165,.29],[.17,.77,1],1.69],
 [[.143,.267,.296],[.013,.028,.064],[.132,.192,.212],[.37,.97,.86],2.96],
 [[.28,.329,.458],[.029,.026,.097],[.175,.212,.29],[1,.41,.16],1.07],
 [[.146,.318,.43],[.016,.031,.128],[.18,.34,.49],[.25,1,.85],1.12],
 [[.834,.538,.341],[.087,.098,.254],[.415,.308,.32],[1,.7,.35],.826],
 [[.036,.049,.107],[.008,.01,.036],[.229,.222,.302],[.36,.63,1],.71]
];
// Rain, fog density, ambient exposure, electrical activity, suspended mist.
const fronts=[
 [.18,.87,.94,0,.059],[.45,1.03,.86,.15,.23],[.07,.91,1.08,0,.17],[0,1.4,1.16,0,.24],
 [1.01,1.04,.93,1,.29],[.51,.85,.85,.41,.13],[0,.91,1.26,0,.2],[.39,1,.74,.15,.27],
 [.25,.86,1,0,.16],[.09,1,.98,0,.26],[.81,1.2,.72,.4,.32],[.56,1,.92,0,.15],
 [1,1,1,0,.13],[1.32,1.66,.84,.2,.29],[.44,.83,1.19,.1,.25],[1.05,1.52,.79,.69,.32],
 [.8,1,.95,0,.33],[1.35,1.7,.67,1,.39],[.83,1.7,.59,.2,.4],[.23,.84,1.12,0,.27],
 [.48,.91,1.08,0,.12],[1.38,1.8,.47,1,.41],[.7,1.31,.74,.9,.42],[.25,1.2,.91,0,.13],
 [0,1,.85,0,.12],[.36,1.04,1,0,.22],[.06,1.6,.59,0,.22],[.1,1.26,.89,0,.37],
 [.44,1,.92,0,.28],[0,1.58,.74,0,.22],[.1,1.1,.68,0,.16],[.31,.8,1.04,0,.13],
 [1.32,1,.83,0,.18],[.27,1.21,.64,0,.32],[1.64,1.21,.8,.42,.18],[.82,1.03,1,0,.24],
 [.69,.82,.62,0,.49],[.76,1.44,.98,0,.66],[.03,.86,.43,0,.29],[.54,1.06,1.17,.6,.54],
 [1.41,.84,.87,1,.25],[1.65,1.13,.62,1,.22],[1.1,1.83,.56,1,.59],[.84,.77,1.18,1,.36],
 [0,1,.85,0,.21],[0,1.16,1.21,0,.32],[0,1.97,.91,0,.53],[0,.91,.85,0,.18],
 [.1,1.24,.92,0,.35],[0,.95,1.16,0,.2],[0,1.53,.81,0,.48],[0,.68,.6,0,.07],
 [0,1,.95,0,0],[0,.91,.82,0,0],[0,1,.61,0,0],[0,.89,1.11,0,0]
];
const front=(s)=>fronts[Math.max(0,Math.min(fronts.length-1,Math.floor(s/1200)))];
const values=['rain','density','exposure','storm','mist'];
export function region(s,from,to,length=540){
 return smooth((s-from+length*.5)/length)*(1-smooth((s-to+length*.5)/length));
}
export function climate(u,s,t,reduced=false){
 const a=sector(s-390),b=sector(s+390),k=a===b?0:smooth((s-b*SEG+390)/780);
 const g=front(s-215),h=front(s+215),v=smooth(((s+215)%1200)/430);
 for(let i=0;i<5;i++)u[values[i]].value=mix(g[i],h[i],v);
 let z=tunnel(s),ex=u.exposure.value;
 const storm=u.storm.value,cycle=Math.floor((t+1.6)/6.7),d=(t+1.6)-cycle*6.7;
 const lightning=(1-smooth((d-.11)/.66))*(.71+.28*Math.sin(cycle*41.82))*storm;
 u.flash.value=lightning*(reduced?.14:1);
 u.strike.value=cycle;
 for(const [i,name] of ['haze','zenith','tint','glow'].entries()){
  let dest=u[name].value;
  for(let n=0;n<3;n++)dest.setComponent(n,mix(climates[a][i][n],climates[b][i][n],k));
  if(i<3)dest.multiplyScalar(ex);
 }
 u.time.value=t;u.inside.value=z;
 u.haze.value.multiplyScalar(1-z*.62);
 u.haze.value.addScalar(.32*u.flash.value);
 u.zenith.value.addScalar(.19*u.flash.value);
 u.tint.value.addScalar(.32*u.flash.value);
 u.range.value=mix(climates[a][4],climates[b][4],k)*u.density.value*.001+.002*z;
 u.lunar.value=Math.max(region(s,-1200,2660,510),region(s,8820,9900,680),region(s,INTRO+5450,INTRO+7040,690),region(s,INTRO+36320,INTRO+38620,780));
 u.day.value=Math.max(region(s,2790,4500,830),region(s,7300,8640,740),region(s,INTRO+9410,INTRO+10880,800),region(s,INTRO+42500,INTRO+44500,1100));
 u.urban.value=Math.max(region(s,4120,INTRO+4800,600),region(s,INTRO+21800,INTRO+32600,900));
 u.urbanFloor.value=mix(-845,-470,smooth((s-13500)/1260));
 u.inverted.value=region(s,9750,14100,900);
 u.urbanFloor.value=mix(u.urbanFloor.value,-630,u.inverted.value);
 u.cloudShift.value=Math.sin(Math.max(0,s-2950)*.00057)*.129;
 u.citadel.value=region(s,7130,8620,420);
 u.tint.value.addScalar(.145*u.day.value);
 u.haze.value.addScalar(.28*u.day.value);
 u.cityLight.value=Math.max(region(s,4170,18880,1130),region(s,21700,28800,990),region(s,37300,43900,1080))*(1.-u.day.value)*(1.-u.lunar.value*.69);
 const sun=u.citadel.value,towers=region(s,25110,26380,520);
 u.lantern.value=towers;
 u.sakura.value=region(s,41795,42490,202);
 const streetRain=region(s,15270,16840,600),club=region(s,27590,28840,510),
       alleys=region(s,38100,40100,660),port=region(s,48300,50400,940);
 u.pool.value=Math.max(streetRain,towers*.92,club*.91,alleys*.91,port*.89,region(s,43140,46930,840));
 u.mist.value+=.22*u.pool.value+.14*region(s,9200,12600,810)+.09*region(s,0,59900,680);
 u.haze.value.lerp({x:.164,y:.271,z:.257},streetRain*.91).lerp({x:.148,y:.217,z:.305},club*.86);
 u.tint.value.lerp({x:.122,y:.156,z:.162},streetRain*.88);
 u.zenith.value.lerp({x:.034,y:.07,z:.071},streetRain);
 u.cityLight.value*=1.-streetRain*.62;
 u.range.value*=1.+streetRain*.81+towers*.86+club*.62+alleys*.54+port*.51;
 u.rain.value*=1.-.94*u.sakura.value;
 u.tint.value.lerp({x:.551,y:.539,z:.454},sun);
 u.range.value*=1.+region(s,7910,8340,260)*.48+sun*.55;
 u.haze.value.lerp({x:.877,y:.906,z:.921},sun);
 u.haze.value.lerp({x:.114,y:.172,z:.169},towers);
 u.tint.value.lerp({x:.125,y:.163,z:.139},towers);
 u.zenith.value.lerp({x:.025,y:.049,z:.055},towers);
 u.glow.value.lerp({x:1,y:.464,z:.139},towers);
 u.cityLight.value*=1.-.86*towers;
 u.flash.value*=1.-.75*towers;
 u.market.value=Math.max(region(s,39330,40040,297),region(s,41780,42520,430));
 const plaza=region(s,40050,41060,450);
 u.haze.value.lerp({x:.14,y:.21,z:.34},plaza*.81);
 u.range.value*=1.-plaza*.42;
 u.glow.value.lerp({x:1,y:.378,z:.102},u.market.value*.94);
 // Silver daylight, copper penumbra, the blue shadow, then an amber horizon.
 const disk=region(s,33590,34430,630),dust=region(s,34400,35400,610),shade=region(s,35420,36840,640),dawn=region(s,36800,37980,840);
 u.umbra.value=disk;
 u.haze.value.lerp({x:.957,y:.819,z:.601},disk).lerp({x:.876,y:.424,z:.346},dust).lerp({x:.274,y:.379,z:.437},shade).lerp({x:.694,y:.537,z:.425},dawn);
 u.tint.value.lerp({x:.5,y:.523,z:.517},disk).lerp({x:.243,y:.139,z:.158},dust).lerp({x:.135,y:.209,z:.281},shade);
 u.zenith.value.lerp({x:.142,y:.302,z:.498},disk).lerp({x:.179,y:.086,z:.144},dust).lerp({x:.021,y:.049,z:.091},shade);
 u.range.value*=1.-.24*disk-.33*dust;
 u.urban.value*=1.-dawn;
 s-=INTRO;
 u.eclipse.value=region(s,19200,24000,1090);
 u.humidity.value=(1-z)*u.rain.value;
 u.neon.value=Math.max(region(s,1200,2400),region(s,13200,14400),region(s,24000,28800));
 u.abyss.value=region(s,28800,33600);
 u.polar.value=region(s,38400,43200,750);
 u.ascent.value=region(s,43200,47900,1090);
 u.space.value=smooth((s-46500)/1700);
 u.ocean.value=Math.max(region(s,-17000,-INTRO+4530,610),region(s,5980,7180),region(s,12020,13200),region(s,19200,23460,710),region(s,33600,38400));
 u.seaHeight.value=s<0?mix(-350,-407,smooth((s+INTRO-2150)/470)):s<9600?-80:s<14400?33:s<24000?-41:-145;
 u.snow.value=u.polar.value*(.17+.83*region(s,39700,42100,1700));
 u.ash.value=region(s,14400,19200)*(1-z);
}
