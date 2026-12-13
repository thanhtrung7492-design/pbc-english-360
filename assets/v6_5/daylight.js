/* Local lighting shared by the r14x portal and the r180 lesson viewers.
   Values in this procedural latitude/longitude map are linear radiance. */
window.DaylightStudio = (() => {
  'use strict';
  function lightMap(T, renderer, scene, strength=1) {
    const width=256, height=128, pixels=new Float32Array(4*width*height);
    const panels=[
      // Surface normal, horizontal extent, height, radiance and colour.
      [-.72,.60,.35,.48,.59,4.3,[1,.89,.71]],
      [.43,.37,-.82,.16,.52,6.2,[.92,.98,1]],
      [.87,.30,.39,.09,.44,3.2,[.77,.92,1]],
      [-.17,.95,-.21,.32,.26,4.9,[1,.97,.84]]
    ].map(([x,y,z,w,h,gain,rgb])=>{
      const n=new T.Vector3(x,y,z).normalize(),u=new T.Vector3(-z,0,x).normalize();
      return {n,u,v:new T.Vector3().crossVectors(n,u),w,h,gain,rgb};
    });
    const dir=new T.Vector3();
    for(let row=0,i=0;row<height;row++) {
      const lat=((row+.5)/height-.5)*Math.PI;
      for(let col=0;col<width;col++,i+=4) {
        const lng=((col+.5)/width-.5)*Math.PI*2;
        dir.set(Math.cos(lng)*Math.cos(lat),Math.sin(lat),Math.sin(lng)*Math.cos(lat));
        const sky=Math.max(0,dir.y), ground=Math.max(0,-dir.y);
        pixels.set([.085+.19*sky+.16*ground,.1+.25*sky+.09*ground,.13+.30*sky+.04*ground,1],i);
        for(const p of panels) {
          const front=dir.dot(p.n);
          if(front<=0)continue;
          const a=Math.abs(dir.dot(p.u))/(front*p.w), b=Math.abs(dir.dot(p.v))/(front*p.h);
          const energy=p.gain*Math.min(1,Math.max(0,(1.08-Math.max(a,b))*6));
          for(let k=0;k<3;k++)pixels[i+k]+=p.rgb[k]*energy;
        }
      }
    }
    const map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType);
    map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;
    const generator=new T.PMREMGenerator(renderer);
    const env=generator.fromEquirectangular(map);
    scene.environment=env.texture;
    if('environmentIntensity' in scene)scene.environmentIntensity=strength;
    generator.dispose();map.dispose();
    return env;
  }

  // Keep the falloff in model space, so reflections change with the camera.
  function floor(T, scene, radius, y, tint, opacity) {
    const mat=new T.MeshPhysicalMaterial({color:tint,metalness:.09,roughness:.39,
      clearcoat:.28,clearcoatRoughness:.34,envMapIntensity:.59,
      transparent:true,depthWrite:false,opacity});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 floorUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfloorUV=uv*2.-1.;');
      shader.fragmentShader='varying vec2 floorUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.22,.99,dot(floorUV,floorUV));');
    };
    const mesh=new T.Mesh(new T.PlaneGeometry(2*radius,2*radius),mat);
    mesh.name='Studio floor';mesh.position.y=y;mesh.rotation.x=-Math.PI/2;
    mesh.receiveShadow=true;mesh.renderOrder=-5;scene.add(mesh);
    const spot=new T.SpotLight(0xfff0cc, .54,0,.48,.96,0);
    spot.position.set(-.14*radius,y+1.55*radius,.24*radius);
    spot.target.position.y=y;scene.add(spot,spot.target);
    if(document.getElementById('stage')){
      // One draw call. Depth-tested glints stay behind solid porcelain, clay and glass.
      const motion=matchMedia('(prefers-reduced-motion: reduce)');
      const xyz=[], rand=x=>x-Math.floor(x);
      for(let i=1;i<=32;i++){
        const theta=i*2.399963, r=radius*(.43+.36*rand(.41421*i));
        xyz.push(Math.sin(theta)*r,y+radius*(.06+.73*rand(.618*i)),Math.cos(theta)*r);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      const sparkle=new T.Points(geo,new T.ShaderMaterial({
        transparent:true,depthWrite:false,depthTest:true,
        uniforms:{elapsed:{value:0},size:{value:radius}},
        vertexShader:'uniform float elapsed,size; varying float strength; void main(){ vec3 point=position; float a=elapsed*.36+point.x*9./size; point.y+=.032*size*sin(a); point.z+=.046*size*cos(a); vec4 mv=modelViewMatrix*vec4(point,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(7.5*size/-mv.z,1.6,5.5); strength=.31+.15*sin(a*1.4); }',
        fragmentShader:'varying float strength; void main(){vec2 d=gl_PointCoord*2.-1.;float a=1.-smoothstep(.03,.95,dot(d,d)); gl_FragColor=vec4(1.,.84,.51,a*strength);}'
      }));
      sparkle.name='Studio motes';
      sparkle.onBeforeRender=()=>{sparkle.material.uniforms.elapsed.value=motion.matches?0:performance.now()*.001};
      scene.add(sparkle);
    }
    return mesh;
  }
  return {lightMap,floor};
})();