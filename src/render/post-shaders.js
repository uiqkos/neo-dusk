export const quadVertex = `
 varying vec2 uv0;
 void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }
`;
export const blurFragment = `
 varying vec2 uv0;
 uniform sampler2D src;
 uniform vec2 stepSize;
 uniform float threshold;
 void main(){
  vec3 c=vec3(0.);
  for(int i=-4;i<=4;i++){
   vec3 s=texture2D(src,uv0+stepSize*float(i)).rgb;
   c+=max(s-vec3(threshold),.0)*exp(-float(i*i)*.145);
  }
  gl_FragColor=vec4(c*.219,1.);
 }`;
// Low resolution horizontal dispersion. Filter bright light only so a
// white sky, signs and the cockpit instruments do not wash out the image.
export const dispersionFragment = `
 varying vec2 uv0;
 uniform sampler2D src;
 void main(){
  vec3 c=vec3(0.);
  for(int i=-8;i<=8;i++){
   float t=float(i)/8.;
   vec3 s=texture2D(src,uv0+vec2(.079*t*abs(t),0.)).rgb;
   c+=max(s-.19,vec3(0.))*exp(-abs(t)*2.6);
  }
  gl_FragColor=vec4(c*.155,1.);
 }`;
export const skylightFragment = `
 varying vec2 uv0;
 uniform sampler2D src,depth;
 uniform vec4 sun;
 void main(){
  vec3 c=texture2D(src,uv0).rgb;
  #ifdef USE_REVERSED_DEPTH_BUFFER
  float open=1.-smoothstep(.000001,.000007,texture2D(depth,uv0).x);
  #else
  float open=smoothstep(.999993,.999999,texture2D(depth,uv0).x);
  #endif
  vec2 q=(uv0-sun.xy)*vec2(sun.w,1.);
  float l=max(c.r,max(c.g,c.b));
  if(!(l<1e4))c=vec3(0.);
  c*=smoothstep(.05,.6,l)/(1.+.3*l);
  gl_FragColor=vec4(c*open*exp(-dot(q,q)*2.6),1.);
 }`;
export const scatterFragment = `
 varying vec2 uv0;
 uniform sampler2D src;
 uniform vec4 sun;
 uniform vec3 reach;
 void main(){
  vec2 stride=(sun.xy-uv0)*reach.x;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+reach.y));
  vec2 uv=uv0+stride*jitter;
  vec3 c=vec3(0.);
  float w=1.;
  for(int i=0;i<16;i++){
   vec2 lim=step(vec2(0.),uv)*step(uv,vec2(1.));
   c+=texture2D(src,uv).rgb*w*lim.x*lim.y;
   uv+=stride;w*=.93;
  }
  gl_FragColor=vec4(c*reach.z,1.);
 }`;
export const finishFragment = `
 varying vec2 uv0;
 uniform sampler2D hdr,glare,halo,streaks,depth,noiseMap,shafts;
 uniform vec3 shadeTint,paper;
 uniform vec4 grade,film;
 uniform vec2 air;
 uniform float grainSize;
 uniform mat4 prevClip;
 uniform float shutter,radial,tracking;
 uniform mat4 toVehicle;
 uniform vec3 bounds;
 uniform float speed,time,boost,hit,humidity,motion,cockpit;
 uniform vec2 focus;
 // Refraction in scattered rain beads outside the central field of view.
 vec3 bead(vec2 pos){
  vec2 id=floor(pos);
  float mask=fract(sin(dot(mod(id,327.),vec2(57.34,92.57)))*4235.3);
  float age=fract(mask*72.+time*(.21+mask*.19));
  vec2 center=vec2(fract(9.1*mask),fract(7.7*mask))*.58+.21;
  vec2 q=fract(pos)-center;
  q.y+=age*age*.118;
  q*=vec2(1.,.79);
  float size=.045+.132*fract(mask*14.1);
  float r=length(q)/size;
  float life=smoothstep(.0,.11,age)*(1.-smoothstep(.42,.93,age));
  float a=life*step(.74,mask)*(1.-smoothstep(.72,1.,r));
  return vec3(q*a,a*smoothstep(.5,.8,r)*max(.0,q.y));
 }
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 #ifdef USE_REVERSED_DEPTH_BUFFER
 float deviceDepth(vec2 p){return texture2D(depth,p).x;}
 #else
 float deviceDepth(vec2 p){return texture2D(depth,p).x*2.-1.;}
 #endif
 float subject(vec4 clip){
  vec4 local=toVehicle*clip;
  vec3 q=local.xyz/max(.0001,local.w);
  vec3 delta=abs(q-vec3(0.,bounds.y,0.))-bounds;
  return (1.-smoothstep(.0,.16,max(delta.x,max(delta.y,delta.z))))*smoothstep(.005,.051,q.y);
 }
 void main(){
  vec2 p=uv0-.5;
  float edge=dot(p,p);
  vec2 axis=uv0-focus;
  float weight=smoothstep(.021,.34,dot(axis,axis));
  // Keep the cluster, taillights and distant sky legible at full throttle.
  float windscreen=mix(1.,smoothstep(.102,.216,uv0.y),cockpit);
  float nearEdge=max(smoothstep(.15,.55,abs(axis.x)),1.-smoothstep(.06,.32,axis.y));
  weight*=windscreen*(.15+.85*nearEdge);
  // Resolve the moving subject in its own local space. In a low lateral
  // tracking shot the rear tyre can occupy a whole corner of the image.
  vec4 clip=vec4(uv0*2.-1.,deviceDepth(uv0),1.);
  float protect=subject(clip)*(1.-cockpit);
  weight*=1.-protect;
  float streak=motion*weight*(.053*speed*speed+.073*boost+.064*hit)*radial;
  vec2 drift=axis*streak;
  drift*=min(1.,.061/max(.0001,length(drift)));
  // Reproject static geometry through last frame's camera. The approach
  // to a bend, near railings and the skyline all have different velocities.
  if(shutter>0.){
   vec4 then=prevClip*clip;
   vec2 velocity=uv0-.5-.5*then.xy/max(.25,then.w);
   float response=motion*windscreen*(1.-protect)*shutter;
   vec2 real=velocity*response;
   real*=min(1.,.064/max(.0001,length(real)));
   drift=mix(drift,real,.77)+drift*.41;
   weight=max(weight,(1.-protect)*smoothstep(.0011,.013,length(real))*.77);
   streak=length(drift);
  }
  float seed=grain(gl_FragCoord.xy+fract(time)*485.);
  vec3 water=bead(uv0*vec2(27.,17.))*windscreen*humidity*smoothstep(.114,.27,edge);
  vec3 c=texture2D(hdr,uv0+water.xy*.13).rgb+vec3(water.z*.78);
  // Shutter length follows vehicle speed. Preserve the subject and the apex.
  if(streak>.001){
   vec3 smear=c;
   float taps=1.;
   for(int i=0;i<11;i++){
    vec2 sampleUv=uv0+drift*(.2-(float(i)+seed)*.0955);
    float accept=1.;
    // Keep hot reflections on the suit from bleeding through the
    // silhouette as the background crosses it on a side tracking shot.
    if(tracking>.5)accept-=subject(vec4(sampleUv*2.-1.,deviceDepth(sampleUv),1.));
    smear+=texture2D(hdr,sampleUv).rgb*accept;
    taps+=accept;
   }
   c=mix(c,smear/taps,min(.97,weight*1.58*motion)*smoothstep(.025,.82,speed+boost+hit));
   float fringe=(.0031*speed+.005*boost+.009*hit)*weight*motion;
   c.r+=.21*(texture2D(hdr,uv0+axis*fringe).r-texture2D(hdr,uv0).r);
   c.b+=.24*(texture2D(hdr,uv0-axis*fringe).b-texture2D(hdr,uv0).b);
  }
  vec3 sharp=texture2D(glare,uv0).rgb;
  vec3 soft=texture2D(halo,uv0).rgb;
  vec3 line=texture2D(streaks,uv0).rgb;
  c+=(sharp*.39+soft*vec3(.66,.62,.56)+line*vec3(.19,.21,.25))*grade.w;
  c+=soft*vec3(.5,.53,.58)*air.x+texture2D(shafts,uv0).rgb*air.y;
  float burn=dot(sharp*.42+soft,vec3(.38,.5,.12));
  c+=vec3(1.,.235,.07)*burn*film.x*(.55+.45*grade.w);
  c*=grade.x*(1.08-.94*edge);
  c=max(c,0.);
  // Expose in linear light. A soft shoulder preserves the hue of lamps.
  float hot=max(c.r,max(c.g,c.b));
  c=mix(c,vec3(hot),film.y*smoothstep(1.15,7.5,hot));
  vec3 curve=sqrt(c/(1.+.39*c+.18*hot));
  float y=dot(curve,vec3(.245,.681,.074));
  float sat=grade.y+.26*smoothstep(.04,.68,hot)-.13*smoothstep(.57,1.2,y);
  float low=min(curve.r,min(curve.g,curve.b)),peak=max(curve.r,max(curve.g,curve.b));
  float cool=smoothstep(.02,.4,(curve.b-min(curve.r,curve.g))/max(.04,peak));
  float leaf=smoothstep(.03,.34,(curve.g-max(curve.r,curve.b))/max(.04,peak));
  sat*=1.-film.z*(cool+1.35*leaf)*(1.-.7*smoothstep(.45,.95,peak-low));
  vec3 printColor=mix(vec3(y),curve,sat);
  float mid=smoothstep(.085,.67,y);
  vec3 shade=shadeTint/max(.1,dot(shadeTint,vec3(.245,.681,.074)));
  vec3 lamp=paper/max(.1,dot(paper,vec3(.245,.681,.074)));
  printColor*=mix(mix(vec3(1.),shade,.52),mix(vec3(1.),lamp,.52),mid);
  c=max(vec3(0.),printColor);
  c=(c-.296)*grade.z+.296;
  c=.014*shade+.5*(c+sqrt(c*c+.00064));
  c-=max(vec3(0.),c-.75)*.26;
  c+=boost*edge*vec3(.015,.15,.25)+hit*edge*vec3(.92,.15,.07);
  vec2 gate=gl_FragCoord.xy/grainSize;
  vec2 jump=vec2(fract(time*7.13),fract(time*11.57));
  float fine=texture2D(noiseMap,gate*.00195+jump).r;
  float clump=texture2D(noiseMap,gate*.00081+jump.yx+.37).r;
  float body=dot(c,vec3(.245,.681,.074));
  float density=film.w*(.3+1.9*body)*(1.-smoothstep(.5,1.02,body));
  c+=((fine-.5)*.72+(clump-.5)*.5)*density;
  c.rb+=(vec2(texture2D(noiseMap,gate*.0013-jump+.61).r,seed)-.5)*density*.24;
  gl_FragColor=vec4(c,1.);
 }`;
