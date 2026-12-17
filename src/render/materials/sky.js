// Atmosphere and planetary sky, evaluated in direction space so that the
// view through the road's reflection camera uses identical sky coordinates.
export const skydome = `
 varying vec3 dir;
 uniform float seaHeight,cloudShift;
 uniform sampler2D moonMap,cloudPlate,cityMap;
 const vec3 moonDir=vec3(-.249,.217,-1.);
 vec3 cityPlane(vec3 v, float y){
  float d=abs((y-cameraPosition.y)/v.y);
  vec2 ground=(cameraPosition.xz+d*v.xz);
  vec2 grid=mat2(.954,-.3,.3,.954)*ground;
  vec2 warp=texture2D(noiseMap,grid*.000043).gb;
  grid+=warp*97.;
  float zone=texture2D(noiseMap,grid*.00023).g;
  vec3 block=texture2D(noiseMap,grid*.00096).rgb;
  vec2 roads=abs(fract(grid/vec2(531.,367.))-.5);
  vec2 stride=abs(fract(grid/vec2(87.,104.))-.5);
  float lanes=1.-smoothstep(.006,.018,min(roads.x,roads.y));
  float lit=1.-smoothstep(.011,.026,min(stride.x,stride.y));
  float clusters=smoothstep(.57,.942,block.r);
  vec3 base=vec3(.047,.063,.078)+zone*vec3(.047,.063,.078);
  vec3 lights=mix(vec3(.58,.8,1.),vec3(1.,.51,.18),smoothstep(.42,.52,zone));
  float avenue=exp(-abs(147.*sin(.004*grid.x)+.21*grid.x-grid.y+184.)*.067);
  base+=lights*(clusters*.88+.35*lanes+.25*lit)*smoothstep(.25,.65,block.g);
  base+=vec3(.96,.69,.32)*avenue;
  return mix(base,haze,.07+.93*smoothstep(1460.,6500.,d));
 }
 vec3 plate(vec2 uv){
  vec3 c=texture2D(cloudPlate,uv,.85).rgb;
  float l=dot(c,vec3(.26,.6,.14));
  vec3 air=haze/max(.06,dot(haze,vec3(.26,.6,.14)));
  c=mix(vec3(l),c,.4+.25*day)*mix(vec3(1.),air,.55);
  return .035+c*(.93-.2*l);
 }
 float fb(vec2 p){
  return .47*texture2D(noiseMap,p).g+.29*texture2D(noiseMap,p*2.19+.23).g+
      .155*texture2D(noiseMap,p*5.56).g+.085*texture2D(noiseMap,p*12.7).g;
 }
 float stars(vec2 p,float m){
  vec2 id=floor(p);
  vec2 st=fract(p)-.5;
  float h=fract(52.982*fract(dot(id,vec2(.06711056,.00583715))));
  float spark=pow(max(0.,(h-.91)*11.11),5.);
  return spark*exp(-dot(st,st)*m);
 }
 vec3 vacuum(vec3 v){
  vec2 p=v.xy/max(.16,-v.z);
  float neb=fb(p*.17+vec2(.57,.4));
  float dust=fb(p*.97);
  vec3 outc=vec3(.012,.017,.041);
  float belt=exp(-abs(p.y-p.x*.34-.2+(neb-.5)*.8)*4.);
  outc+=mix(vec3(.108,.32,.69),vec3(.59,.22,.48),smoothstep(.31,.65,neb))*belt*(dust*.6+neb*.49);
  outc+=(stars(p*87.,126.)*.85+stars(p*173.,48.)*.47+stars(p*32.,313.))*vec3(.89,.94,1.);
  // Oblique rings intersect the planet both in front and behind the limb.
  vec3 planet=normalize(vec3(-.278,.256,-1.))*3.65;
  vec3 up=normalize(vec3(-.296,.972,-.078));
  float dv=dot(v,planet),disc=dv*dv-dot(planet,planet)+1.;
  float t=dv-sqrt(max(.0,disc));
  float edge=sqrt(max(0.,1.-disc));
  vec3 sun=normalize(vec3(.78,.32,-.69));
  if(disc>0.){
   vec3 norm=normalize(v*t-planet);
   float latitude=dot(norm,up);
   float cloud=fb(norm.xy*.37+.18);
   float f=latitude+.026*sin(latitude*44.+cloud)+cloud*.098;
   float stripes=sin(f*76.)*.06+sin(f*29.)*.08+sin(f*273.)*.026;
   float illum=dot(sun,norm);
   vec3 color=mix(vec3(.21,.29,.47),vec3(.94,.71,.595),smoothstep(-.32,.81,latitude+cloud*.35));
   color*=.9+stripes+cloud*.16;
   outc=color*(.13+.92*smoothstep(-.28,.9,illum));
   outc+=vec3(.34,.53,.76)*pow(edge,13.)*max(.19,.62+illum);
   outc*=1.-.39*(1.-smoothstep(.023,.055,abs(latitude+.31)));
  }
  outc+=vec3(.28,.5,.92)*(.28+.62*max(.0,dot(sun,normalize(v*t-planet))))*exp(-abs(1.-edge)*66.);
  float rt=dot(planet,up)/dot(v,up);
  float rad=length(v*rt-planet);
  if(rt>0.&&rad>1.17&&rad<2.34&&(disc<0.||rt<t)){
   float shade=smoothstep(1.17,1.35,rad)*(1.-smoothstep(2.15,2.34,rad));
   float bands=.49+.13*sin(125.*rad)+.11*sin(384.*rad)+.12*sin(44.*rad)+.14*sin(rad*7.);
   bands*=1.-.95*(1.-smoothstep(.033,.043,abs(rad-1.77)));
   outc=mix(outc,vec3(1.,.823,.72),shade*bands);
  }
  // The illuminated blue limb of the world far below the freeway.
  float horizon=p.y+.204+p.x*p.x*.198;
  float glare=exp(-abs(horizon)*26.);
  outc+=glare*vec3(.19,.52,.99);
  if(horizon<0.){
   vec2 st=vec2(p.x,sqrt(-horizon)*2.);
   float land=fb(st*.265);
   float cities=texture2D(noiseMap,st*vec2(.52,1.8)).r;
   outc=vec3(.018,.056,.115)+vec3(.19,.43,.8)*glare+vec3(.5,.71,.95)*pow(land,4.);
   outc+=vec3(1.,.58,.21)*smoothstep(.66,.93,cities)*smoothstep(.47,.59,land);
  }
  return outc;
 }
 vec3 curtain(vec2 p){
  vec3 c=vec3(0.);
  for(int i=0;i<3;i++){
   float n=float(i);
   float a=p.x*3.1+n*2.4+time*.083;
   float front=.096+.19*n+.072*sin(a)+.045*sin(a*3.9+.3*time)+.032*sin(a*1.6);
   float h=p.y-front;
   float f=smoothstep(-.044,.018,h)*exp(-abs(h)*5.8);
   float q=texture2D(noiseMap,vec2(a*.35+.025*time,.2*n+h*.057)).g;
   float ray=texture2D(noiseMap,vec2(a*.22,.31*n+h*.016)).r;
   c+=mix(vec3(.084,.97,.71),vec3(.55,.14,1.),smoothstep(.0,.24,h))*f*(q*.66+.21*ray);
  }
  return c;
 }
 void main(){
  vec3 v=normalize(dir);
  vec2 screen=v.xy/max(.18,-v.z);
  vec2 p=v.xz/(abs(v.y+.065)+.045)*.065+vec2(time*(.00045+.002*storm),0.);
  vec2 q=vec2(p.x-p.y*.48,p.y+p.x*.48);
  float cloud=fb(q*.54+texture2D(noiseMap,p*.15).g*.067);
  vec3 col=airColor(v);
  float r=length(v-normalize(vec3(.12,.165,-1.)));
  float sun=1./(1.+r*r*7.);
  col+=(cloud-.52)*smoothstep(-.02,.35,v.y)*vec3(.52,.56,.63);
  col+=vec3(.27,.255,.24)*sun*(1.-inside)*(.5+cloud);
  col=mix(col,haze,smoothstep(.26,.65,-v.y)*.4);
  if(eclipse>.001){
   vec3 axis=normalize(vec3(.554,.415,-1.));
   vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
   vec2 xy=vec2(dot(v,side),dot(v,cross(side,axis)));
   float disk=length(xy),angle=atan(xy.y,xy.x);
   vec2 curl=vec2(cos(angle+disk*2.7),sin(angle+disk*2.7));
   float grain=fb(curl*.185+.088*disk+.002*time);
   float body=.186;
   float edge=abs(disk-body),spread=exp(-edge*8.);
   vec3 bank=plate(clamp(vec2(.43+screen.x*.39,.068+v.y*.94),.002,.998));
   vec3 dawn=mix(haze,zenith,smoothstep(.02,.53,v.y));
   dawn+=bank*mix(vec3(.33,.31,.39),vec3(.42,.47,.51),umbra)*smoothstep(.035,.41,v.y);
   dawn+=vec3(.295,.17,.116)*exp(-abs(v.y-.084)*13.);
   if(dot(v,axis)>0.){
    float rays=(.006/(edge+.003)+(.51+1.71*grain*grain)*spread);
    vec3 corona=mix(vec3(.255,.146,.11),vec3(1.,.78,.41),grain)*rays;
    vec3 sphere=vec3(.026,.029,.057)+.098*vec3(.86,.61,.41)*fb(xy*.61);
    sphere+=vec3(.76,.342,.107)*pow(min(1.,disk/body),16.)*max(0.,xy.x*4.+.39);
    dawn=mix(dawn,sphere,1.-smoothstep(body-.002,body+.001,disk));
    dawn+=corona*smoothstep(body-.001,body+.001,disk);
   }
   col=mix(col,dawn,eclipse);
  }
  if(storm>.01){
   float mass=smoothstep(.06,.33,v.y);
   col=mix(col,zenith*.87+vec3(.24,.26,.38)*smoothstep(.39,.75,cloud),mass*storm);
   col+=vec3(.48,.53,.82)*flash*(.38+cloud);
  }
  // The view and its reflection share a distant photographic cloud layer,
  // plus a drifting lower layer for the passages through dark rain fronts.
  float az=atan(v.x,-v.z);
  vec2 uv=vec2(.5+cloudShift+az*(.362+cloudShift*.5)+.027*sin(time*.008),.038+asin(clamp(v.y,-1.,1.))*1.17);
  vec3 banks=plate(clamp(uv,.001,.999));
  vec3 dome=mix(banks*(.49+.44*storm)+haze*.229,banks*1.41+vec3(.025,.079,.13),day);
  dome=mix(dome,banks*vec3(1.34,1.24,1.08)+vec3(.027,.051,.092)+vec3(.31,.237,.115)*sun,citadel);
  dome+=flash*(banks+vec3(.12,.23,.46));
  float open=smoothstep(-.06,.124,v.y)*(1.-smoothstep(.76,1.08,uv.y))*(1.-smoothstep(1.11,1.42,abs(az)));
  col=mix(col,dome,open*(.66+.34*max(day,lunar))*(1.-max(eclipse,inside)));
  col=mix(col,mix(haze,zenith,smoothstep(.04,.64,v.y))+banks.g*vec3(.084,.106,.08),lantern*.96);
  if(lunar>.001){
   vec3 axis=normalize(moonDir);
   vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
   vec3 up=cross(side,axis);
   vec2 xy=vec2(dot(v,side),dot(v,up))/.245;
   float rad=length(xy);
   float rim=exp(-abs(rad-1.)*7.);
   vec3 moonSky=col*.54+vec3(.15,.26,.4)*exp(-rad*rad*.55);
   moonSky+=vec3(.12,.19,.23)*rim+vec3(.38,.47,.68)*stars(screen*82.,148.);
   if(rad<1.008&&dot(v,axis)>0.){
    vec3 n=vec3(xy,sqrt(max(.0,1.-dot(xy,xy))));
    float key=dot(n,normalize(vec3(.91,.42,.11)));
    float albedo=texture2D(moonMap,.5+xy*.498).r;
    vec3 disk=vec3(.094,.147,.194)+vec3(.93,1.,1.11)*(.053+1.65*sqrt(max(.0,key+.085)))*albedo;
    disk+=vec3(.56,.76,.9)*pow(min(1.,rad),22.)*max(.0,key);
    moonSky=mix(moonSky,disk,1.-smoothstep(.997,1.003,rad));
   }
   moonSky=mix(moonSky,banks*.76,.69*open*smoothstep(.23,.72,banks.b));
   col=mix(col,moonSky,lunar*smoothstep(-.022,.052,v.y));
  }
  if(urban>.0&&v.y<-.01)col=mix(col,cityPlane(v,urbanFloor),urban*smoothstep(.044,.144,-v.y));
  if(citadel>.01&&v.y<.03){
   vec2 ground=(cameraPosition.xz+v.xz*((cameraPosition.y+337.)/max(.026,-v.y)))*.0012;
   vec3 floorCloud=vec3(.561,.64,.738)+vec3(.39,.392,.32)*fb(ground+.006*time);
   col=mix(col,floorCloud,citadel*(1.-smoothstep(-.19,.03,v.y)));
  }
  if(inverted>.0&&v.y>.01)col=mix(col,cityPlane(v,630.),inverted*smoothstep(.095,.29,v.y));
  if(cityLight>.001){
   float el=asin(clamp(v.y,-1.,1.));
   vec2 horizon=vec2(.5+az*.276+.28*cloudShift,.482+el*1.01+cameraPosition.y*.000094);
   vec3 city=texture2D(cityMap,clamp(horizon,.002,.998)).rgb;
   city=mix(city,city*vec3(1.26,.68,1.05)+vec3(.067,.009,.057),neon);
   float view=smoothstep(.001,.155,horizon.y)*(1.-smoothstep(.608,.915,horizon.y))*(1.-smoothstep(1.3,1.62,abs(az)));
   col=mix(col,city*(1.09+flash*.41)+haze*.14,cityLight*view);
  }
  if(ocean>.0&&v.y<-.001){
   float dist=max(.01,(seaHeight-cameraPosition.y)/v.y);
   vec2 water=(cameraPosition.xz+v.xz*dist);
   float wave=texture2D(noiseMap,water*vec2(.0022,.0071)+time*.008).g;
   // Compressed wave normals remain visible just below the horizon.
   vec2 slope=vec2(az*.22,v.y*3.1)+time*vec2(.003,.011);
   float ripples=texture2D(noiseMap,slope).b*.7+texture2D(noiseMap,slope*.37).g*.3;
   float crest=smoothstep(.56,.727,wave*.36+ripples*.64);
   vec3 sea=mix(haze*.28,haze*(.65+wave*.39),exp(v.y*7.))+vec3(.17)*crest;
   if(lunar>.0||day>.0){
    float glitter=texture2D(noiseMap,water*vec2(.0009,.0063)+.011*time).r;
    float trail=exp(-abs(az-atan(moonDir.x,-moonDir.z)+(wave-.5)*.23)*2.5);
    float sheen=smoothstep(.41,.78,wave)*(.29+glitter);
    trail+=.96*exp(-abs(az-.46)*4.)*(.59+sheen);
    float shimmer=texture2D(noiseMap,vec2(az*.109,v.y*1.74)+time*.007).r;
    crest+=smoothstep(.52,.81,ripples*.59+shimmer*.41);
    vec3 silver=vec3(.67,.84,1.)*trail*(.11+.45*glitter+2.7*crest+.77*sheen)*exp(v.y*2.);
    sea=mix(sea,sea*.46+silver,lunar)+day*glitter*.19;
    sea+=vec3(.3,.52,.67)*crest*.28;
   }
   col=mix(col,sea,ocean*(1.-smoothstep(1500.,5600.,dist)));
  }
  if(polar>.001){
   vec3 night=mix(vec3(.012,.034,.115),vec3(.131,.268,.42),exp(-max(.0,v.y)*8.));
   night+=curtain(screen)+.64*stars(screen*111.,91.);
   float ridge=texture2D(noiseMap,vec2(.59*screen.x,.71)).g*.36-.08;
   night=mix(mix(haze*.4,haze*.82,smoothstep(.15,-.15,v.y)),night,smoothstep(ridge-.035,ridge+.015,v.y));
   col=mix(col,night,polar);
  }
  if(ascent>.001){
   float radius=length(v-normalize(vec3(.1,.197,-1.)));
   vec3 goldSky=mix(zenith,haze,smoothstep(.67,.02,v.y));
   goldSky+=vec3(1.,.56,.21)*(.09/(radius+.039)+.38*exp(-abs(v.y-.115)*13.));
   goldSky+=vec3(1.45,.92,.6)*(1.-smoothstep(.067,.07,radius));
   vec3 clouds=mix(vec3(.22,.15,.265),vec3(1.,.835,.705),smoothstep(.27,.64,cloud));
   goldSky=mix(goldSky,clouds,.77*smoothstep(.22,.015,v.y+(cloud-.5)*.31));
   col=mix(col,goldSky,ascent);
  }
  if(space>.0)col=mix(col,vacuum(v),space);
  gl_FragColor=vec4(max(col,.0)*max(col,.0),1.);
 }`;
