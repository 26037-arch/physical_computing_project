export function makeRobot(T,scene,model,pieces,checks){
  const r=Math.PI/180;
  const local=new T.Group();
  local.rotation.x=model.tilt_deg*r;
  scene.add(local);
  const invTilt=new T.Matrix4().makeRotationX(-local.rotation.x);
  const groups={};
  for(const name of ['cup','hood','lifter','crank','link','base','fixed','panel']){
    const group=new T.Group();
    group.matrixAutoUpdate=false;
    groups[name]=group;
    local.add(group);
  }

  function geometry(part){
    const data=part.finished_mesh||part.mesh;
    if(data){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
      g.setIndex(data.indices);
      return g.toNonIndexed();
    }
    if(part.kind==='box') return new T.BoxGeometry(...part.size);
    const shape=new T.Shape(part.outline.map(([x,y])=>new T.Vector2(x,y)));
    for(const {c,d} of part.holes){
      const path=new T.Path();
      path.absarc(...c,d/2,0,2*Math.PI,true);
      shape.holes.push(path);
    }
    for(const contour of part.cutouts) shape.holes.push(new T.Path(contour.map(([x,y])=>new T.Vector2(x,y))));
    return new T.ExtrudeGeometry(shape,{depth:model.thickness,bevelEnabled:false,curveSegments:10});
  }

  const items=[];
  const effects={cup:'turn',hood:'hood',lifter:'flip',crank:'flip',link:'flip',NEMA17:'turn',MG996R:'hood',SG90:'flip'};
  for(const part of [...model.pieces,...model.parts]){
    if(part.inst==='CUBE') continue;
    const g=geometry(part);
    g.applyMatrix4(invTilt.clone().multiply(new T.Matrix4().fromArray(part.matrix)));
    g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
    const mesh=new T.Mesh(g,mat);
    groups[part.motion].add(mesh);
    const laminated=/^(P01|P02|H0[234])/.test(part.inst);
    const edges=(!laminated&&!/^F\d/.test(part.inst)) ?
      new T.LineSegments(new T.EdgesGeometry(g,36),new T.LineBasicMaterial({transparent:true,depthWrite:false})) : null;
    if(edges) groups[part.motion].add(edges);
    const emphasis=effects[part.inst]||effects[part.motion];
    items.push({part,mesh,edges,laminated,emphasis});
  }
  scene.add(new T.HemisphereLight('#dceaff','#8f9bae',1.65));
  const light=new T.DirectionalLight('#fff5e3',2.05);
  light.position.set(-220,285,420);
  scene.add(light);
  const fill=new T.DirectionalLight('#a3caff',.85);
  fill.position.set(200,-240,240);
  scene.add(fill);

  const highlight={turn:'#5f9dc4',hood:'#a5cef0',flip:'#deb46d',idle:'#8098ac'};
  let last;
  function style(action){
    const normalized=action==='spin'?'turn':action;
    if(normalized===last) return;
    last=normalized;
    for(const {part,mesh,edges,laminated,emphasis} of items){
      const active=emphasis===normalized || (normalized==='idle' && part.motion==='cup');
      const shade=active ? highlight[normalized] : '#8399ae';
      // Keep a low alpha on the stationary structure so the linkage stays visible.
      mesh.material.color.set(shade);
      mesh.material.opacity=active ? (normalized==='idle'? .38 : .64)
        : (part.motion==='panel'? .145 : laminated? .065 : .17);
      mesh.renderOrder=active?4:2;
      if(edges){
        edges.material.color.set(active?'#c1d7e5':'#8fa9bf');
        edges.material.opacity=active?.46:.27;
        edges.renderOrder=active?5:3;
      }
    }
  }

  const point=([y,z])=>new T.Vector3(0,y,z);
  const hinge=new T.Vector3(...model.motion.hood.axis_point_world).applyMatrix4(invTilt);
  const {servo,pin0,D,N,B0}=pieces.lift;
  const servoPoint=point(servo), pinHome=point(pin0);
  const homeAngle=Math.atan2(B0[1]-pin0[1],B0[0]-pin0[0]);
  const radius=Math.hypot(servo[0]-pin0[0],servo[1]-pin0[1]);
  const length=Math.hypot(B0[0]-pin0[0],B0[1]-pin0[1]);
  const top=checks.checks.D_flip_topples_forward;
  const trace=[{s:0,theta_deg:0,yf:28.5},...checks.flip_trace,top];
  function pivotX(p,angle){
    return new T.Matrix4().makeTranslation(p.x,p.y,p.z)
      .multiply(new T.Matrix4().makeRotationX(angle))
      .multiply(new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
  }
  function pose(cup,hood,stroke,action){
    style(action);
    groups.cup.matrix.makeRotationZ(cup);
    groups.hood.matrix.copy(pivotX(hinge,(hood-model.motion.hood.open_deg)*r));
    let lo=0,hi=Math.PI;
    for(let i=0;i<20;i++){
      const mid=(lo+hi)/2,side=radius*Math.sin(mid);
      const s=length+radius*(1-Math.cos(mid))-Math.sqrt(length**2-side**2);
      if(s<stroke) lo=mid;
      else hi=mid;
    }
    const theta=stroke ? (lo+hi)/2 : 0;
    const pin=servo.map((v,i)=>v-radius*Math.cos(theta)*D[i]+radius*Math.sin(theta)*N[i]);
    const slider=B0.map((v,i)=>v+stroke*D[i]);
    const delta=Math.atan2(slider[1]-pin[1],slider[0]-pin[0])-homeAngle;
    groups.lifter.matrix.makeTranslation(0,D[0]*stroke,D[1]*stroke);
    groups.crank.matrix.copy(pivotX(servoPoint,theta));
    groups.link.matrix.makeTranslation(0,pin[0]-pin0[0],pin[1]-pin0[1]).multiply(pivotX(pinHome,delta));
    for(const group of Object.values(groups)) group.matrixWorldNeedsUpdate=true;
  }
  function traceAt(s){
    let i=1;
    while(i<trace.length-1 && trace[i].s<s) i++;
    const a=trace[i-1], b=trace[i];
    const ratio=T.MathUtils.clamp((s-a.s)/(b.s-a.s||1),0,1);
    return [T.MathUtils.lerp(a.theta_deg,b.theta_deg,ratio),T.MathUtils.lerp(a.yf,b.yf,ratio)];
  }
  return {local,pose,traceAt,top};
}
