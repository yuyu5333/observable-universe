'use strict';
// A small geometric reconstruction while the full GLB is in transit.
// Centers and outer dimensions follow the NASA mesh in meters. Keep
// the same support plane and leave the virtual mast lenses clear.
function perseveranceOutline(s,t,detail=null){
  const part=detail?.bones[0]||0;
  const {box,tube,strut,face,glass,vtx}=craftKit();
  const {center,right:x,up:y,aft:z}=t,axes=[x,y,z];
  const pale=[212,209,201,1],silver=[159,157,156,1],brace=[108,104,104,1],
    tread=[46,43,43,1],rib=[81,77,74,1],alloy=[178,173,168,1],black=[31,30,31,1],
    wrap=[174,171,162,2],bronze=[144,101,56,2],cream=[235,234,229,5];
  const at=(a,b,c)=>add(add(add(center,x,a),y,b),z,c);
  const panel=(a,b,c,w,h,d,m)=>box(at(a,b,c),[w,h,d],m,axes);
  const pin=(a,b,r,m,n=9)=>tube(at(...a),at(...b),r,m,r,n);
  const vertical=(a,b,c,h,r,m,n)=>pin([a,b,c],[a,b+h,c],r,m,n);
  const lens=(a,b,c,r)=>{
    pin([a,b,c],[a,b,c-.058],r,silver,12);
    pin([a,b,c-.051],[a,b,c-.066],r*.86,black,12);
    pin([a,b,c-.066],[a,b,c-.068],r*.696,glass,10);
  };

  // Chassis, instrument deck, sample handling door and hazard cameras.
  panel(0,.859,.101,1.206,.359,1.967,brace);
  panel(0,.933,.11,1.401,.342,2.009,pale);
  panel(0,1.111,.127,1.533,.061,2.048,silver);
  for(let i=0;i<4;i++){
    const w=.096+.119*i;
    panel(w,1.202,-.228,.093,.124,.217,wrap);
    panel(w,1.219,-.224,.096,.013,.226,black);
    panel(-w,1.196,.039,.102,.087,.34,silver);
  }
  for(const i of [-1,1]){
    strut(at(i*.249,1.112,-.882),at(i*.526,.791,-.962),.016,black);
    strut(at(i*.393,1.262,.47),at(i*.682,1.143,.818),.022,black);
    for(let k=0;k<6;k++)panel(.722*i,.94,.27+k*.096,.045,.272,.017,bronze);
  }
  panel(0,1.152,.069,1.441,.027,1.878,cream);
  panel(0,.99,-.894,.997,.402,.093,wrap);
  panel(-.034,1.187,-.689,.54,.231,.4,brace);
  panel(-.034,1.218,-.896,.427,.258,.069,pale);
  pin([-.038,1.21,-.922],[-.038,1.21,-1.082],.197,brace,16);
  pin([-.038,1.21,-1.083],[-.038,1.21,-1.093],.168,wrap,16);
  pin([-.038,1.21,-1.093],[-.038,1.21,-1.097],.122,brace,16);
  panel(.074,.761,-.954,.402,.112,.104,black);
  for(const u of [-.074,.012,.146,.232])lens(u,.766,-.999,.04);
  panel(.434,1.239,.459,.41,.185,.3,wrap);
  panel(.434,1.37,.459,.367,.067,.314,cream);
  vertical(-.425,1.153,.379,.19,.043,brace);
  vertical(-.425,1.35,.379,.058,.17,alloy,10);
  panel(.11,1.182,.045,.728,.082,.274,silver);
  for(const i of [-1,1]){
    for(const a of [-.742,-.414,.118,.898]){
      panel(.713*i,.941,a,.045,.319,.043,silver);
      panel(.687*i,1.183,a,.07,.062,.078,brace);
    }
    panel(.708*i,1.044,.265,.021,.019,1.529,brace);
    panel(.682*i,1.124,.527,.057,.039,.593,black);
    panel(.674*i,1.151,.527,.03,.022,.58,bronze);
    panel(.491*i,1.198,.906,.17,.22,.23,wrap);
    for(const a of [.022,.148,.245])panel(i*.274,1.205,a,.152,.071,.06,brace);
    for(const a of [.454,.521])lens(i*a,.808,1.228,.053);
  }

  // Six thin-walled rims. The curved spokes are visible even through
  // the far side of the wheel. Place every tread on the local slope.
  for(const [u,v] of roverAxles){
    const side=Math.sign(u),hub=at(u,.263,v);
    hub[1]=walkFloor(s.mesh,hub[0],hub[2])+.263;
    const wheel=d=>add(hub,x,side*d);
    if(part!==3||u<0||v>0){
      const start=vtx.length;
      tube(wheel(-.164),wheel(.164),.251,tread,.251,48,true);
      for(const edge of [-.162,.162])tube(wheel(edge),wheel(edge+Math.sign(edge)*.005),.251,rib,.241,32,true);
      for(let j=0;j<48;j++){
        const a=j*TAU/48,normal=add(mul(y,cos(a)),z,sin(a));
        const tangent=add(mul(y,-sin(a)),z,cos(a)),along=mul(x,.331);
        face(add(hub,normal,.244),along,mul(tangent,.033),black,mul(normal,-1));
        face(add(hub,normal,.262),along,mul(tangent,.005),rib,normal);
        face(add(hub,normal,.256),along,mul(normal,.013),tread,tangent);
      }
      tube(wheel(-.223),wheel(.068),.065,brace,.072,10);
      tube(wheel(.064),wheel(.098),.073,alloy,.064,12);
      tube(wheel(.097),wheel(.105),.063,brace,.047,12);
      for(let j=0;j<6;j++){
        const a=j*TAU/6;
        let last;
        for(const [d,r,b] of [[.086,.052,0],[.118,.093,.12],[.15,.136,.331],
          [.154,.169,.39],[.126,.206,.451],[.066,.231,.49],[.005,.249,.512]]){
          const point=add(add(wheel(d),y,r*cos(a+b)),z,r*sin(a+b));
          if(last)strut(last,point,.009,alloy);
          last=point;
        }
      }
      let gap=Infinity;
      for(let i=start;i<vtx.length;i+=12)if(vtx[i+1]<hub[1]-.11){
        gap=min(gap,vtx[i+1]-walkFloor(s.mesh,vtx[i],vtx[i+2]));
      }
      const drop=clamp(gap+.005,-.155,.155);
      for(let i=start+1;i<vtx.length;i+=12)vtx[i]-=drop;
      hub[1]-=drop;
    }
    const front=v<0;
    const fork=at(side*(abs(u)-.153),.667,v);
    strut(wheel(-.216),fork,.043,brace);
    tube(add(fork,y,-.072),add(fork,y,.052),.085,silver,.085,9);
    const bearing=at(side*.785,.962,.015),bogie=at(side*.98,.721,.624);
    strut(fork,front?bearing:bogie,.045,brace);
    strut(add(fork,y,.051),add(front?bearing:bogie,y,.047),.012,silver);
    if(v>0)strut(add(fork,y,-.037),add(bogie,y,-.041),.012,black);
    if(front){
      tube(add(bearing,x,-side*.124),add(bearing,x,side*.06),.11,brace,.081,10);
      strut(bogie,bearing,.049,brace);
      const top=add(fork,y,.152);
      strut(top,fork,.039,alloy);
      strut(top,at(side*.541,.847,-.881),.018,black);
    }
  }

  // Aft generator, cooling fins and antennae.
  if(part!==4){
    const axial=norm(add(z,y,.38)),normal=cross(axial,x);
    const back=at(0,1.147,1.248);
    tube(add(back,axial,-.373),add(back,axial,.376),.261,brace,.252,15);
    for(const d of [.247,.381,.402]){
      tube(add(back,axial,d),add(back,axial,d+.018),d>.4?.126:.228,silver,d>.4?.121:.224,16);
    }
    tube(add(back,axial,.415),add(back,axial,.422),.095,brace,.092,16);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,v=add(mul(normal,cos(a)),x,sin(a));
      box(add(back,v,.321),[.012,.322,.701],silver,[cross(v,axial),v,axial]);
      strut(add(add(back,v,.481),axial,-.356),add(add(back,v,.481),axial,.356),.009,brace);
    }
    for(const i of [-1,1]){
      strut(at(i*.513,1.127,.846),at(i*.49,1.416,1.206),.039,brace);
      strut(at(i*.49,1.416,1.206),at(i*.279,1.099,1.683),.035,silver);
      strut(at(i*.49,1.416,1.206),at(i*.33,.762,1.331),.033,brace);
    }
  }
  vertical(.505,1.232,1.079,.331,.033,brace);
  vertical(.505,1.534,1.079,.3,.104,tread,14);
  vertical(-.496,1.197,.943,.397,.019,alloy);

  // Mast, sensor bar and stereo assembly.
  vertical(.554,1.17,-.663,.652,.068,silver,14);
  for(const [b,r,m] of [[1.184,.137,wrap],[1.419,.081,brace],[1.571,.099,cream],[1.694,.094,black]]){
    vertical(.554,b,-.663,.075,r,m);
  }
  panel(.622,1.601,-.657,.48,.055,.075,pale);
  strut(at(.492,1.21,-.638),at(.487,1.725,-.647),.018,black);
  if(s.instrument?.type!=='mast'){
    panel(.557,1.865,-.692,.234,.2,.191,brace);
    panel(.557,1.956,-.686,.487,.129,.145,silver);
    for(const sign of [-1,1]){
      lens(.554+sign*.121,1.984,-.776,.056);
      lens(.554+sign*.212,1.965,-.768,.043);
    }
    panel(.553,2.125,-.698,.517,.181,.272,cream);
    panel(.717,2.123,-.69,.196,.185,.269,brace);
    panel(.44,2.222,-.693,.236,.024,.226,pale);
    pin([.409,1.852,-.696],[.708,1.852,-.696],.068,brace,12);
    lens(.446,2.131,-.792,.084);
    vertical(.448,1.776,-.729,.09,.071,bronze);
  }

  // Shoulder, elbow, paired booms and raised science turret.
  if(part!==2){
    const nodes=[[-.391,1.014,-.86],[-.448,.766,-1.292],[-.28,.641,-2.15],
      [-.419,1.503,-2.12],[-.272,1.695,-2.012]];
    for(let i=0;i<nodes.length;i++){
      const [a,b,c]=nodes[i];
      pin([a-.096,b,c],[a+.096,b,c],.095,brace,13);
      pin([a-.106,b,c],[a-.097,b,c],.064,bronze,12);
      if(!i)continue;
      const u=at(...nodes[i-1]),v=at(a,b,c);
      tube(u,v,.061,alloy,.064,8);
      for(const offset of [-.044,.044])strut(add(u,x,offset),add(v,x,offset),.027,pale);
      strut(add(u,z,.074),add(v,z,.074),.015,black);
    }
    vertical(-.295,1.677,-2.01,.149,.125,brace,14);
    vertical(-.294,1.79,-2.006,.154,.272,tread,12);
    panel(-.323,1.896,-2.243,.297,.227,.157,silver);
    lens(-.301,1.89,-2.316,.071);
    panel(-.07,1.894,-1.946,.247,.168,.237,cream);
    panel(-.529,1.919,-1.947,.172,.231,.295,wrap);
    panel(-.347,1.865,-1.717,.217,.175,.286,brace);
    pin([-.05,1.858,-2.181],[-.05,1.858,-2.315],.071,brace);
    pin([-.521,1.884,-2.061],[-.521,1.884,-2.176],.088,pale);
    vertical(-.131,1.742,-1.894,.087,.037,bronze);
    vertical(-.307,1.479,-1.747,.311,.038,brace);
    vertical(-.307,1.627,-1.747,.108,.057,black);
    vertical(-.307,1.553,-1.747,.027,.046,alloy);
    pin([-.499,1.927,-2.095],[-.499,1.927,-2.173],.045,brace);
    lens(-.499,1.927,-2.171,.045);
    panel(-.027,1.963,-2.018,.188,.033,.113,silver);
    panel(-.062,1.873,-2.069,.191,.035,.012,brace);
    for(const i of [-1,1])lens(-.061+.063*i,1.872,-2.067,.018);
    pin([-.449,1.889,-2.102],[-.289,1.904,-2.206],.04,bronze);
    pin([-.629,1.526,-2.12],[-.455,1.526,-2.12],.045,alloy);
    strut(at(-.612,1.526,-2.12),at(-.531,1.851,-2.102),.021,silver);
  }
  if(!part)return Float32Array.from(vtx);
  // A component may arrive before the chassis, or survive a failed
  // chassis request. Show the actual insert as soon as it is usable.
  const patch=perseveranceMesh(s,detail,t);
  const out=new Float32Array(vtx.length+patch.length);
  out.set(vtx);out.set(patch,vtx.length);
  return out;
}
