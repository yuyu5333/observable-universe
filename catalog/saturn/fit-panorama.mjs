// Reproduce the image-to-plane approximation from named features on
// PIA06175. Radii are in km. Pixels are [row, column] from the upper left.
// See README for the image, literature, and limitations of this display fit.
const anchors=[
  // Colombo Gap
  [77837,[[350,182],[400,267],[440,287],[450,286],[475,271],[500,238],[550,125]]],
  // Maxwell Gap
  [87477,[[200,420],[250,706],[300,921],[350,1067],[400,1150],[450,1172],[475,1161],[500,1134],[550,1034],[600,874],[650,645],[700,344]]],
  // Outer B ring edge
  [117565,[[0,1788],[100,2673],[200,3297],[300,3699],[350,3826],[400,3904],[450,3937],[465,3938],[475,3936],[500,3925],[550,3866],[600,3764],[650,3613],[700,3412],[750,3161],[800,2857],[900,2055],[999,972]]],
  // Dark lane of the Laplace Gap
  [119940,[[0,2026],[100,2900],[200,3515],[300,3913],[350,4040],[400,4120],[450,4155],[465,4157],[475,4156],[500,4145],[550,4090],[600,3991],[650,3844],[700,3651],[800,3110],[900,2339],[999,1292]]],
  // Encke Gap
  [133584,[[0,3445],[100,4227],[200,4793],[300,5168],[350,5291],[400,5372],[450,5412],[465,5416],[475,5417],[500,5412],[550,5371],[600,5290],[650,5169],[700,5005],[800,4546],[900,3891],[999,3021]]],
  // Outer A ring edge
  [136770,[[0,3777],[100,4540],[200,5091],[300,5462],[350,5584],[400,5664],[450,5705],[465,5710],[475,5711],[500,5707],[550,5671],[600,5595],[650,5479],[700,5323],[800,4881],[900,4252],[999,3417]]]
];

function correction(rows){
  // Seven coefficients with an arbitrary in-plane rotation fixed.
  const M=Array.from({length:7},(_,i)=>Array.from({length:8},(_,j)=>
    rows.reduce((s,row)=>s+row[i]*row[j],0)));
  for(let i=0;i<7;i++){
    let p=i;
    for(let j=i+1;j<7;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;
    [M[i],M[p]]=[M[p],M[i]];
    const pivot=M[i][i];
    if(!pivot)throw Error('Need more independent landmarks');
    M[i]=M[i].map(x=>x/pivot);
    for(let j=0;j<7;j++)if(j!==i){
      const k=M[j][i];
      M[j]=M[j].map((n,l)=>n-M[i][l]*k);
    }
  }
  return M.map(row=>row[7]);
}

function residuals([a,b,c,d,e,f,g]){
  return anchors.flatMap(([km,points])=>points.map(([y,x])=>{
    const u=(x-2900)/3000,v=(y-500)/500;
    const X=a+b*u+c*v,Y=d+e*v,Z=1+f*u+g*v;
    const r=Math.hypot(X,Y),predicted=r/Z;
    const dx=X/(r*Z),dy=Y/(r*Z),dz=-predicted/Z;
    return [dx,u*dx,v*dx,dy,v*dy,u*dz,v*dz,km-predicted];
  }));
}

export function fitPanorama(){
  let coefficients=[106000,32000,0,7800,70000,0,-.04];
  for(let i=0;i<8;i++){
    const step=correction(residuals(coefficients));
    coefficients=coefficients.map((v,j)=>v+step[j]);
  }
  const errors=residuals(coefficients).map(row=>Math.abs(row[7]));
  return {coefficients,count:errors.length,maxError:Math.max(...errors),
    rmse:Math.sqrt(errors.reduce((s,v)=>s+v*v,0)/errors.length)};
}
