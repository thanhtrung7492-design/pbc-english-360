/* An original miniature of the Hàn river. The ridge, towers and bridge sit at
   different depths. Bake the fine joinery once. The lake samples their reflection. */
window.hanRiver = function (T,scene) {
  const tex=(paint)=>{
    const plate=document.createElement('canvas');plate.width=2048;plate.height=512;
    const ctx=plate.getContext('2d');paint(ctx);
    const t=new T.CanvasTexture(plate); t.anisotropy=2;return t;
  };
  let seed=1949;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const distance=tex(g=>{
    for(let plane=0;plane<5;plane++){
      const col=['#a6c5ca','#89aeb8','#6595a0','#407984','#285b6b'][plane];
      g.beginPath(); g.moveTo(0,512);let drift=0;
      for(let x=0;x<=2048;x++){
        drift=drift*.96+(rnd()-.5)*3;
        const h=321+plane*36-44*Math.sin(x*.006+plane*2)-23*Math.sin(x*.015+plane)-12*Math.cos(x*.031+plane*2.2)-6*Math.cos(x*.079+plane)-drift;
        g.lineTo(x,h+Math.sin(x*.004-2)*40);
      }
      g.lineTo(2048,512);g.closePath();let wash=g.createLinearGradient(0,205+plane*49,0,475+plane*17);
      wash.addColorStop(0,col);wash.addColorStop(1,'#f1d5ac');g.fillStyle=wash;g.fill();
    }
    for(let j=0;j<40;j++){
      let x=rnd()*2048,h=20+rnd()*75,w=8+rnd()*30;
      if(x>430&&x<1360)continue;
      if(j%13===0)h*=1.55;
      g.fillStyle='#557e89';g.fillRect(x,512-h,w,h);g.fillStyle='#ecc795';g.fillRect(x,512-h,4,h);
      g.fillStyle='#b6c6c0'; for(let z=5;z<h;z+=6)g.fillRect(x+6,512-z,w-8,1.3);
    }
  });
  const bridge=tex(g=>{
    function line(x,y,u,v,w,c){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=w;g.strokeStyle=c;g.stroke()}
    for(let k=0;k<6;k++){
      const x=k*378-96;
      g.fillStyle='#27546a';g.fillRect(x-8,446,16,66);
      line(x-25,448,x,481,11,'#356179');line(x+24,448,x,481,11,'#38667a');
      const arch=u=>452-90*Math.sin(Math.PI*u);
      for(let j=0;j<100;j++){
        let a=x+j*3.78,b=arch(j/100),z=arch((j+1)/100);
        if(j%4===0){line(a,b,a,445,2,'#845934');line(a,b,a+7,arch((j+2)/100)-14,2,'#d88932')}
        line(a,b,a+3.9,z,6,'#bd6921');line(a,b-13,a+3.9,z-13,7,'#f4ae32');line(a,b-17,a+3.9,z-17,2,'#fff4ad');
      }
    }
    for(let i=0;i<2048;i+=45){line(i,445,i,415,2,'#345c69');line(i,415,i+6,414,3,'#fff7c2')}
    line(0,449,2048,449,13,'#285267');line(0,442,2048,442,4,'#ffbc51');
    for(let i=0;i<3;i++){
      const x=704+107*i+rnd()*47,y=126+rnd()*68;
      g.beginPath();g.moveTo(x-22,y-4);g.quadraticCurveTo(x-7,y-8,x,y+6);g.quadraticCurveTo(x+4,y-10,x+18,y-16);
      g.quadraticCurveTo(x+6,y-4,x,y+13);g.fillStyle='#254555';g.fill();
    }
  });
  const uniforms={ridge:{value:distance},city:{value:bridge},seconds:{value:0},ratio:{value:1},view:{value:new T.Vector2()}};
  const quad=new T.PlaneGeometry(2,2);
  function pass(src,z,order){
    const m=new T.Mesh(quad,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,
      vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,'+z+',1.);}',
      fragmentShader:'varying vec2 st;uniform float seconds,ratio;uniform vec2 view;uniform sampler2D ridge,city;'+src}));
    m.frustumCulled=false;m.renderOrder=order;scene.add(m);
  }
  pass(`
    float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      vec2 uv=st;float t=seconds*.075;
      float alt=uv.y-.562-view.y*.011;
      float x=(uv.x-.5)*ratio;
      vec2 sun=vec2(x-.216+view.x*.05,alt-.213);
      float d=length(sun);float h=max(.0,alt);
      float mist=noise(vec2(x*5.+t*.6,h*21.))*.65+noise(vec2(x*17.+t,h*47.))*.35;
      vec3 c=mix(vec3(1.,.86,.65),vec3(.15,.54,.72),smoothstep(.02,.43,h));
      c=mix(c,vec3(1.,.937,.84),.42*smoothstep(.42,.81,mist)); 
      c=mix(c,vec3(1.,.80,.44),.70*exp(-6.*d));
      c=mix(c,vec3(1.,.99,.84),1.-smoothstep(.089,.092,d));
      float z=max(-alt,0.);float wave=noise(vec2(x*29.+t*1.6,z*278.-t*2.))+noise(vec2(x*80.-t*3.,z*755.+t))*0.48;
      float y=abs(alt)+((alt<0.)?(wave-.69)*(.013+z*.115):0.);
      vec2 q=vec2(.5+(uv.x-.5)*.73+view.x*.029,y*2.12);
      vec4 m=texture2D(ridge,clamp(q,0.,1.));c=mix(c,m.rgb,m.a*.74);
      vec4 b=texture2D(city,vec2(.50+.83*(uv.x-.5)+.071*view.x,y*2.18));
      c=mix(c,b.rgb,b.a*.79);
      if(alt<0.){
        vec3 sea=mix(vec3(.14,.55,.61),vec3(.028,.234,.324),smoothstep(.045,.54,z));
        c=mix(c,sea,.48+.43*smoothstep(.0,.32,z));
        c+=(wave-.61)*.109;
        float path=abs(sun.x+(wave-.69)*.12);
        c=mix(c,vec3(1.,.84,.56),(.22+.72*smoothstep(.73,1.,wave))*exp(-path*10.));
        c+=vec3(1.,.95,.72)*smoothstep(1.215,1.42,wave)*.63;
      }
      c+=(hash(floor(uv*vec2(1030.,936.)))-.5)*.016;
      float fade=smoothstep(0.,.10,uv.y)*(1.-smoothstep(.91,1.,uv.y));
      float edge=smoothstep(.0,.115,uv.x)*(1.-smoothstep(.94,1.,uv.x));
      // Burnished oval bezel. The buildings and the edges of the miniature
      // project beyond its rim. Sunlight catches the upper-left edge.
      vec2 pos=(uv-vec2(.5,.50))/vec2(.448,.446);
      float r=length(pos);
      float ao=1.-.49*exp(-2.3*pow(abs(pos.x),4.)-26.*(pos.y+.44)*(pos.y+.44));
      if(alt<0.)c*=ao;
      float bevel=abs(r-.981);
      c=mix(c,vec3(.95,.727,.347),1.-smoothstep(.002,.0045,bevel));
      float gleam=.5+.49*cos(atan(pos.y,pos.x)*4.);
      vec3 metal=mix(vec3(.42,.215,.08),vec3(1.,.893,.592),gleam);
      c=mix(c,metal,smoothstep(.996,1.,r));
      c=mix(c,vec3(1.,.952,.80),smoothstep(1.004,1.011,r));
      float a=1.-smoothstep(1.012,1.017,r);
      gl_FragColor=vec4(c,a);
    }`,'0.99999',-90);
  pass(`
    // Integrate extinction through slanted gaps in a bank of high cloud.
    void main(){
      vec2 ray=vec2((st.x-.5)*ratio-.216+view.x*.05,st.y-.775-view.y*.011);
      float light=0.;
      for(int i=0;i<8;i++){
        float z=(float(i)+.5)*.125;
        vec3 p=vec3(ray*(.9+z*.17),z);
        float q=p.x+(.64+.107*p.z)*(-p.y);
        float a=sin(q*38.+.3*seconds)+.42*sin(q*83.-.15*seconds)+.25*cos(q*158.);
        light+=smoothstep(.18,1.28,a)*exp(-1.45*z);
      }
      float mask=smoothstep(0.,.20,st.x)*(1.-smoothstep(.84,1.,st.x))*smoothstep(.08,.39,st.y)*(1.-smoothstep(.77,.97,st.y));
      float fog=exp(-3.8*length(ray));
      gl_FragColor=vec4(1.,.949,.726,mask*(.054*light+.50*fog));
    }`,'-0.9999',45);
  return function(time,aspect,x,y){
    uniforms.seconds.value=time;uniforms.ratio.value=aspect;uniforms.view.value.set(x,y);
  };
};
