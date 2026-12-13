/* A single batched, locally modelled study of the Thu Bồn riverfront. Units are model-space units. */
(() => {
  "use strict";
  window.createDaylightModel = function createDaylightModel(T) {
    const group = new T.Group();
    group.name = "Da Nang and Hoi An learning diorama";
    const batches = new Map(), colors = new Map();
    let station = "";
    const finishes = {
      masonry:[.94,.01], tile:[.64,.025], clay:[.32,.035], glaze:[.21,.07],
      water:[.13,.08], broth:[.105,.015], wood:[.58,.016], brass:[.29,.62]
    };
    const coating={clay:.67,glaze:.84,water:.72,broth:.96,brass:.28,tile:.13,wood:.065};
    const vector = a => new T.Vector3(...a);
    const matrix = new T.Matrix4(), orientation = new T.Quaternion(), rotation = new T.Euler();
    const palettes = { paper:0xf7f4ee, sand:0xe5b765, navy:0x0b3954, river:0x09677e,
      clay:0xb84920, tile:0x982909, ochre:0xe5a93c, wood:0x61402c, jade:0x296464 };
    const P = palettes;

    // Merge equally finished pieces. A tile, a shutter and a chopstick do not need separate draw calls.
    function put(geometry, color, at, scale=[1,1,1], angles=[0,0,0], finish="masonry", quaternion=null) {
      // Merge surfaces of each selectable object without losing its raycast identity.
      const key=station || ":"+finish;
      if (!batches.has(key)) batches.set(key,{station,finish,positions:[],normals:[],colors:[],indices:[],physical:[]});
      const b=batches.get(key);
      matrix.compose(vector(at),quaternion || orientation.setFromEuler(rotation.set(...angles)),vector(scale));
      geometry.applyMatrix4(matrix);
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      const pos=geometry.attributes.position, normal=geometry.attributes.normal;
      if (!colors.has(color)) colors.set(color,new T.Color(color).convertSRGBToLinear());
      const c=colors.get(color), offset=b.positions.length/3;
      for (let i=0;i<pos.count;i++) {
        b.positions.push(pos.getX(i),pos.getY(i),pos.getZ(i));
        b.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i)); b.colors.push(c.r,c.g,c.b);
        if(station)b.physical.push(...finishes[finish],coating[finish]||0);
      }
      const index=geometry.index;
      for (let i=0,n=index?index.count:pos.count;i<n;i++) b.indices.push(offset+(index?index.getX(i):i));
      geometry.dispose();
    }
    function box(x,y,z,w,h,d,c,angles=[0,0,0],finish="masonry") {
      put(new T.BoxGeometry(w,h,d),c,[x,y,z],[1,1,1],angles,finish);
    }
    function round(x,y,z,top,bottom,height,c,sides=24,stretch=[1,1,1],finish="masonry") {
      put(new T.CylinderGeometry(top,bottom,height,sides),c,[x,y,z],stretch,[0,0,0],finish);
    }
    function oval(x,y,z,rx,ry,rz,c,finish="masonry") {
      put(new T.SphereGeometry(1,12,8),c,[x,y,z],[rx,ry,rz],[0,0,0],finish);
    }
    function beam(start,end,radius,color,finish="masonry",sides=7) {
      const a=vector(start),b=vector(end),d=b.clone().sub(a);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
      put(new T.CylinderGeometry(radius,radius,d.length(),sides),color,a.add(b).multiplyScalar(.5).toArray(),[1,1,1],[0,0,0],finish,q);
    }
    function profile(x,y,z,points,color,finish="glaze",sides=32) {
      put(new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),sides),color,[x,y,z],[1,1,1],[0,0,0],finish);
    }
    function line(points,radius,color,segments=14,finish="masonry") {
      put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vector)),segments,radius,5,false),color,[0,0,0],[1,1,1],[0,0,0],finish);
    }
    function surfaces(triangles,color,finish="masonry") {
      const geometry=new T.BufferGeometry();
      geometry.setAttribute("position",new T.Float32BufferAttribute(triangles.flat(2),3)); geometry.computeVertexNormals();
      put(geometry,color,[0,0,0],[1,1,1],[0,0,0],finish);
    }

    // Enameled edge and the shallow, winding river cut across the sandstone top.
    round(0,-.42,0,1,.96,.19,P.navy,72,[4.45,1,2.58]);
    round(0,-.29,0,1,1,.07,0xc99440,72,[4.46,1,2.59],"brass");
    round(0,-.14,0,1,1,.24,0xc28d56,72,[4.43,1,2.56]);
    round(0,-.012,0,1,1,.055,0xd9b46b,72,[4.41,1,2.54]);
    for(let i=0;i<15;i++) {
      const a=(.17+i*.048)*Math.PI;
      box(Math.cos(a)*4.42,-.284,Math.sin(a)*2.58,.033,.055,.018,0xf6dca4,[0,-a+Math.PI/2,0]);
    }
    const river=[[.75,-2.44,.13],[.74,-2.03,.57],[.56,-1.4,.72],[.44,-.8,.79],
      [.1,-.16,.83],[-.18,.56,.89],[-.40,1.2,.94],[-.67,1.82,.8],[-.83,2.26,.48],[-.91,2.46,.035]];
    for(let i=1;i<river.length;i++){
      const [a,z,r]=river[i-1],[b,k,s]=river[i],y=.025;
      const l=[a-r,y,z],m=[a+r,y,z],n=[b-s,y,k],o=[b+s,y,k];
      surfaces([[l,n,m],[m,n,o]],P.river,"water");
    }
    for(const [x,z,w] of [[.70,-1.55,.37],[.52,-1.25,.22],[-.21,.9,.34],[-.91,1.42,.22],
      [-.86,1.95,.32],[-.46,2.07,.22],[-.08,1.68,.18]]) {
      line([[x-w,.041,z],[x,.043,z+.026],[x+w,.04,z-.015]],.012,0x96bfba,5,"water");
    }

    function roof(x,y,z,w,d,rise) {
      const stations=[-.5,-.4,0,.4,.5];
      function point(f,side,ridge=false) {
        const lift=Math.max(0,Math.abs(f)-.38)*(ridge?.85:1.45);
        return [x+w*f,y+(ridge?rise:0)+lift,z+(ridge?0:side*d*.5)];
      }
      for(let i=1;i<stations.length;i++) {
        const a=stations[i-1],b=stations[i],aR=point(a,0,true),bR=point(b,0,true);
        for(const side of [-1,1]) {
          const e=point(a,side),f=point(b,side);
          surfaces(side===1?[[aR,e,bR],[bR,e,f]]:[[aR,bR,e],[bR,f,e]],side===1?0xac472c:0xb35330,"tile");
          beam(e,f,.037,0x83482e);
        }
        beam(aR,bR,.059,0xd78a4e,"tile");
      }
      for(let j=0,n=Math.round(w/.17);j<=n;j++){
        const f=j/n-.5;
        for(const side of [-1,1]) beam(point(f,0,true),point(f,side),.018,j%3===0?0xd78552:0xbf6a40,"tile");
      }
      for(const side of [-1,1]){
        const f=side*.5; surfaces([[point(f,-1),point(f,0,true),point(f,1)]],0xe3af64);
      }
    }
    function lantern(x,y,z,tone,scale=1) {
      beam([x,y+.22*scale,z],[x,y+.39*scale,z],.011,P.wood);
      oval(x,y,z,.16*scale,.235*scale,.15*scale,tone,"brass");
      for(const sign of [-1,1])round(x,y+sign*.202*scale,z,.085*scale,.085*scale,.043*scale,P.ochre,12);
      beam([x,y-.21*scale,z],[x,y-.33*scale,z],.019*scale,P.clay);
    }
    function windowBay(x,y,z,w,h) {
      box(x,y,z,w,h,.034,0xf5d69a);
      box(x,y,z+.026,w*.85,h*.85,.033,0x28565a);
      box(x,y,z+.051,.027,h*.86,.023,0xf4ce83);
      box(x,y,z+.049,w*.87,.028,.024,0xeac283);
      box(x,y-h*.5,z+.048,w+.09,.049,.106,0xc18c4b);
    }
    function house(x,z,w,d,h,wall,withArcade) {
      box(x,.10,z,w+.10,.18,d+.10,0xc39966);
      box(x,.17+h/2,z,w,h,d,wall);
      box(x,h+.14,z,w+.095,.095,d+.08,0xf4cf82);
      const front=z+d/2+.014;
      for(const f of [-.29,0,.29])windowBay(x+w*f,h*.72+.15,front,w*.205,h*.28);
      box(x,.49,front,w*.205,.64,.06,0x345f5d);
      for(const f of [-.32,.32])windowBay(x+w*f,.54,front,w*.19,.42);
      if(withArcade){
        box(x,.91,front+.09,w+.10,.075,.28,0xd18b43);
        for(const f of [-.42,.42])box(x+w*f,.48,front+.18,.052,.82,.052,P.wood);
      }
      roof(x,h+.18,z,w+.30,d+.24,.42);
    }
    // An ochre riverfront school and a narrow Hội An shop house.
    station="classrooms";
    house(-2.03,-.96,2.05,.95,1.56,0xeab450,true);
    station="";
    house(-.58,-1.55,.86,.69,1.15,0xf3d49a,false);
    house(1.64,-1.32,1.34,.81,1.27,0xeabc67,true);
    lantern(1.24,.91,-.77,0xc95233,.76);lantern(2.02,.91,-.77,0xdba73c,.72);
    // Fan palms rise behind the school, with divided fronds folded along a central rib.
    function palm(x,z,h,spread) {
      const top=[x+.15,h,z-.04];
      beam([x,.04,z],[x+.03,h*.5,z+.03],.062,0x8d7250);
      beam([x+.03,h*.5,z+.03],top,.049,0xac8757);
      for(let i=0;i<7;i++){
        const a=i*2.39996,dx=Math.cos(a)*spread,dz=Math.sin(a)*spread;
        const mid=[top[0]+dx*.49,h+.16,top[2]+dz*.49];
        const tip=[top[0]+dx,h-.13-.055*(i%3),top[2]+dz];
        const left=[mid[0]-dz*.105,mid[1]-.045,mid[2]+dx*.105],right=[mid[0]+dz*.105,mid[1]-.038,mid[2]-dx*.105];
        surfaces([[top,left,mid],[mid,left,tip],[top,mid,right],[mid,tip,right]],i%2?0x345d4d:0x557451);
      }
    }
    palm(-3.32,-.62,2.13,.69);palm(1.28,-1.98,1.83,.52);

    // Covered timber bridge with stone stairs, railings, tiled eaves and hanging silk lanterns.
    const bridgeX=.12, bridgeZ=-.13;
    for(const sign of [-1,1]){
      box(bridgeX+sign*1.06,.26,bridgeZ,.38,.47,.91,0xb89c73);
      for(let i=0;i<3;i++)box(bridgeX+sign*(1.38+i*.12),.21-i*.051,bridgeZ,.18,.39-i*.096,.88,0xd9c29a);
    }
    box(bridgeX,.52,bridgeZ,2.86,.15,.91,0x77533a,[0,0,0],"wood");
    for(const side of [-1,1]){
      const z=bridgeZ+side*.39;
      for(let j=0;j<5;j++)box(bridgeX-1.23+j*.615,.99,z,.068,.88,.067,0x78412d,[0,0,0],"wood");
      box(bridgeX,.80,z,2.65,.054,.058,0x823d2c);
      box(bridgeX,1.37,z,2.75,.085,.079,0x5c3d2d);
      for(let j=0;j<12;j++)box(bridgeX-1.18+j*.215,.68,z,.030,.21,.031,0xaa663d);
    }
    roof(bridgeX,1.40,bridgeZ,3.02,1.15,.42);
    lantern(bridgeX-1.17,1.12,bridgeZ+.49,0xc55a37,.63);
    lantern(bridgeX+1.17,1.12,bridgeZ+.49,0xe2a533,.63);

    // Recessed teak cross braces and a small hanging lintel on both river approaches.
    for(const side of [-1,1]){
      const z=bridgeZ+side*.401;
      for(let j=0;j<=4;j++)for(const sign of [-1,1]){
        const x=bridgeX-1.23+j*.615;
        beam([x,1.10,z],[x+sign*.215,1.355,z],.024,0x974926,"wood");
      }
      box(bridgeX,1.28,z+side*.06,.41,.17,.043,P.ochre);
      box(bridgeX,1.28,z+side*.084,.36,.12,.014,0x83482e);
      for(const dx of [-.10,0,.10])box(bridgeX+dx,1.28,z+side*.095,.046,.046,.012,P.sand,[0,0,.78]);
    }
    // Low riverbank planting keeps the view over the bridge open when rotating.
    for(const [x,z,r] of [[-3.64,.06,.31],[-3.48,.38,.19],[-1.22,.61,.16],[.94,.66,.24],
      [1.12,.95,.14],[3.54,.52,.30],[3.25,.88,.20],[-1.32,-1.86,.21],[2.54,-1.29,.26]]){
      oval(x,r*.56,z,r,r*.71,r*.92,0x346557);
      oval(x-r*.32,r*.94,z+.05,r*.74,r*.51,r*.65,0x698447);
      oval(x+r*.44,r*.68,z+r*.40,r*.5,r*.46,r*.59,0x89a759);
    }
    // A hand-painted ceramic bowl, a visible broth surface, noodles, herbs and bamboo chopsticks.
    station="food";
    const bx=-2.48,bz=1.23;
    round(bx,.045,bz,.64,.64,.035,0xbe9968,28,[1,1,.76]);
    profile(bx,.065,bz,[[.06,0],[.31,0],[.36,.07],[.40,.12],[.64,.29],[.79,.53],[.84,.69],[.86,.72],[.80,.74],[.76,.63]],0xf6ead2);
    profile(bx,.065,bz,[[.813,.55],[.82,.58],[.837,.64]],0x185368);
    profile(bx,.065,bz,[[.73,.418],[.754,.46]],0x287584);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      oval(bx+.774*Math.cos(a),.567,bz+.774*Math.sin(a),.026,.035,.026,P.jade,"glaze");
    }
    round(bx,.744,bz,.795,.79,.045,0xa95d24,36,[1,1,1],"broth");
    for(let i=0;i<6;i++){
      const x=bx-.44+i*.13;
      line([[x,.78,bz+.36],[x+.13,.785,bz+.12],[x-.035,.78,bz-.14],[x+.14,.776,bz-.31]],.021,0xf4dba1,11);
    }
    for(const [dx,dz,a] of [[.23,-.26,.5],[.40,-.02,-.5],[.26,.21,.2]]){
      put(new T.SphereGeometry(1,10,6),0xc98764,[bx+dx,.786,bz+dz],[.16,.029,.088],[0,a,0]);
    }
    for(const [dx,dz] of [[-.38,.0],[-.32,.13],[-.48,-.12],[.01,-.35],[-.08,-.29]]){
      oval(bx+dx,.805,bz+dz,.12,.032,.069,0x315e3d);
    }
    for(const [dx,dz] of [[.10,.38],[.39,.10],[-.47,-.18]])round(bx+dx,.807,bz+dz,.049,.049,.014,0xa73519,9);
    for(const dx of [0,.13])beam([bx-.25+dx,.86,bz+.38],[bx+.96+dx,1.19,bz-.67],.029,0x976538);

    // Thanh Hà wheel and the turned ribs, flared lip and glaze of its terracotta vessels.
    station="pottery";
    const vx=2.20,vz=1.08;
    round(vx,.10,vz,.75,.62,.17,0x825634,32,[1,1,1],"wood");
    round(vx,.222,vz,.81,.81,.10,0xc49559,36,[1,1,1],"wood");
    profile(vx,.265,vz,[[.12,0],[.36,.02],[.37,.09],[.46,.18],[.52,.41],[.49,.62],[.37,.83],[.27,.94],
      [.26,1.12],[.34,1.18],[.35,1.22],[.28,1.24],[.23,1.17],[.22,1.01],[.12,.94]],P.clay,"clay");
    round(vx,1.422,vz,.238,.214,.015,0x512915,24,[1,1,1],"clay");
    for(const [h,r] of [[.27,.495],[.34,.513],[.41,.524],[.49,.517]]){
      profile(vx,.265,vz,[[r-.022,h-.016],[r+.006,h],[r-.015,h+.016]],0xd17b4b,"clay");
    }
    for(const [h,r] of [[.76,.425],[.80,.394],[1.16,.335]]){
      profile(vx,.265,vz,[[r,h-.028],[r+.012,h],[r-.02,h+.028]],h===.76?0x0b3954:0xe9ad45,"glaze");
    }
    const jx=2.97,jz=.24;
    profile(jx,.04,jz,[[.11,0],[.23,.04],[.32,.30],[.28,.46],[.15,.56],[.15,.69],[.21,.73],[.17,.77],[.12,.71]],0xc7804b,"clay");
    // An open exercise book and pencil at the riverfront study station.
    station="practice";
    const nx=3.28,nz=-.90;
    box(nx,.465,nz,.91,.88,.67,0xc7985c);
    box(nx,.93,nz,.99,.070,.74,P.navy);
    for(const sign of [-1,1]){
      box(nx+sign*.21,1.015,nz,.43,.09,.61,0xf7e9c9,[0,0,-sign*.14]);
      for(let i=0;i<3;i++)box(nx+sign*.22,1.072,nz-.14+i*.10,.25,.014,.012,0x678287,[0,0,-sign*.14]);
    }
    beam([nx+.10,1.085,nz+.19],[nx+.57,1.165,nz-.25],.023,P.ochre);
    station="";
    // Burnished brass and deep enamel on the plinth. Make the river read
    // as a slice through the rim even when the camera is just above it.
    round(0,-.166,0,1,1,.155,0x083553,128,[4.454,1,2.586],"glaze");
    for(let h of [-.231,-.096,-.404])round(0,h,0,1,1,.023,0xf4b746,128,[4.465,1,2.592],"brass");
    for(let i=0;i<84;i++){
      const a=i*Math.PI/42;
      box(4.46*Math.sin(a),-.161,2.596*Math.cos(a),.045,.045,.024,0xffcf69,[0,a,.785],"brass");
    }
    // Two lantern swags above the alley. Each cord is a little catenary.
    for(const hand of [-1,1]){
      const hook=u=>[.06+hand*(.68+u*2.47),2.06+.32*u-.39*Math.sin(Math.PI*u),-.91+u*.82];
      const cord=Array.from({length:13},(_,i)=>hook(i/12));
      line(cord,.01,0x733f29,24,"wood");
      const tip=hook(1);
      beam([tip[0],0,tip[2]],tip,.027,P.wood,"wood");
      round(tip[0],tip[1],tip[2],.044,.062,.115,P.ochre,8,[1,1,1],"brass");
      for(let k=1;k<=6;k++){
        const [x,y,z]=hook(k/7);
        lantern(x,y-.203,z,[0xdf4623,0xf49013,0x9f2231,0xf7a619,0x0b7380,0xed411c][k-1],.55);
      }
    }
    // Garden, stone steps and yellow flowers along the bank.
    for(let i=0;i<59;i++){
      const a=i*2.39996,x=(i%2===0?-1:1)*(1.17+.36*Math.cos(a)),z=.54+.42*Math.sin(a);
      const h=.082+.075*Math.cos(3.02*a);
      oval(x,h,z,.087,.15,.076,i%3===0?0x164b39:0x438241);
      if(i%3===0)oval(x,h+.138,z,.044,.054,.04,i%2===0?0xffaf10:0xe6411c);
    }
    for(let k=0;k<11;k++){
      const a=-.68+k*.13;
      box(4.07*Math.sin(a),.036,2.322*Math.cos(a),.46,.046,.16,0xb68049,[0,a*.6,0]);
    }
    for(let j=0;j<4;j++){
      const a=j*1.6;
      palm(Math.cos(a)*.3-3.30,-.73+Math.sin(a)*.20,1.46+j*.18,.43+j*.045);
    }
    // A small sampan, its benches and paddle.
    oval(-.46,.085,1.43,.21,.104,.51,0x75472d,"wood");
    oval(-.46,.156,1.43,.177,.032,.425,0xb98751);
    for(const dz of [-.13,.16])box(-.46,.199,1.43+dz,.32,.028,.061,0x7a4d31);
    beam([-.52,.22,1.48],[-.12,.085,1.88],.014,0xf1cb7b);

    for(const data of batches.values()){
      const {finish}=data;
      const geometry=new T.BufferGeometry();
      geometry.setAttribute("position",new T.Float32BufferAttribute(data.positions,3));
      geometry.setAttribute("normal",new T.Float32BufferAttribute(data.normals,3));
      geometry.setAttribute("color",new T.Float32BufferAttribute(data.colors,3));
      geometry.setIndex(data.indices); geometry.computeBoundingSphere();
      const [roughness,metalness]=finishes[finish];
      const mesh=new T.Mesh(geometry,new T.MeshPhysicalMaterial({vertexColors:true,roughness,metalness,
        clearcoat:coating[finish]||0,clearcoatRoughness:Math.max(.065,roughness*.78),
        envMapIntensity:finish==="brass"?1.1:roughness<.3?.86:.43,
        side:finish==="masonry"||finish==="tile"?T.DoubleSide:T.FrontSide}));
      if(data.station){
        geometry.setAttribute("finish",new T.Float32BufferAttribute(data.physical,3));
        mesh.material.clearcoat=1;
        mesh.material.envMapIntensity=.72;
        mesh.material.onBeforeCompile=shader=>{
          shader.vertexShader="attribute vec3 finish;varying vec3 surfaceFinish;\n"+
            shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nsurfaceFinish=finish;");
          shader.fragmentShader="varying vec3 surfaceFinish;\n"+shader.fragmentShader
            .replace("#include <roughnessmap_fragment>","float roughnessFactor=surfaceFinish.x;")
            .replace("#include <metalnessmap_fragment>","float metalnessFactor=surfaceFinish.y;")
            .replace("#include <lights_physical_fragment>",T.ShaderChunk.lights_physical_fragment
              .replace("material.clearcoat = clearcoat;","material.clearcoat = surfaceFinish.z;")
              .replace("material.clearcoatRoughness = clearcoatRoughness;","material.clearcoatRoughness = max(.065,surfaceFinish.x*.78);"));
        };
      }
      mesh.castShadow=finish!=="water"; mesh.receiveShadow=true; mesh.name=finish;
      mesh.userData.station=data.station;
      group.add(mesh);
    }
    // Radial contact patches share one translucent draw, under the directional shadow.
    // They sit just above their receiving surfaces, never participate in picking or camera fitting.
    const ground=[],patch=[],indices=[];
    function shadow(x,y,z,rx,rz,strength){
      const start=ground.length/3;
      for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
        ground.push(x+rx*u,y,z+rz*v);patch.push(u,v,strength);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
    shadow(.05,-.56,.04,5.08,3.1,.28);
    shadow(.10,-.55,.06,4.71,2.86,.36);
    for(const [x,z,r,d] of [[bx,bz,.91,.68],[vx,vz,.98,.83],[jx,jz,.47,.36],[nx,nz,.69,.51],
      [-2.03,-.96,1.5,.86],[1.64,-1.32,.92,.70],[-.58,-1.55,.60,.59],[-3.32,-.62,.52,.42]]){
      shadow(x+.05,.021,z,r,d,.53);
    }
    shadow(bridgeX,.032,bridgeZ,1.79,.74,.42);
    shadow(-.43,.032,1.43,.33,.58,.48);
    shadow(vx,.277,vz,.63,.51,.56);
    const contactGeometry=new T.BufferGeometry();
    contactGeometry.setIndex(indices);
    contactGeometry.setAttribute("position",new T.Float32BufferAttribute(ground,3));
    contactGeometry.setAttribute("contactUV",new T.Float32BufferAttribute(patch,3));
    const contact=new T.Mesh(contactGeometry,new T.ShaderMaterial({
      transparent:true, depthWrite:false,
      vertexShader:"attribute vec3 contactUV; varying vec3 p; void main(){p=contactUV;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"varying vec3 p; void main(){float a=1.-smoothstep(.08,1.,dot(p.xy,p.xy));gl_FragColor=vec4(.14,.105,.066,p.z*a);}"
    }));
    contact.name="contact";contact.raycast=()=>{};group.add(contact);

    // Each sight line ends inside its own solid, including when viewed from behind.
    return {group,bowlRim:vector([bx,.80,bz]),anchors:{
      food:vector([bx,.72,bz]), pottery:vector([vx,1.19,vz]),
      classrooms:vector([-2.03,1.87,-.96]), practice:vector([nx+.12,1.015,nz])
    }};
  };
})();
