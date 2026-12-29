// Illustrative particles, not a catalog of individual trans-Neptunian objects.
// Units: AU from the Sun. The ecliptic lies in XZ and north points along +Y.
// Records are sorted by distance so the renderer can skip unresolved inner layers.
function makeOuterSystem() {
  const belt = 7600, scattered = 3400, inner = 10300, outer = 22400;
  const data = new Float32Array(8 * (belt + scattered + inner + outer));
  let index = 0, seed = 0x501a72;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const normal = () => (random() + random() + random() + random() - 2) * Math.sqrt(3);
  const mix = (a,b,t) => a + t*(b-a);
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x);
  const peak = x => Math.exp(-.5*x*x);

  // Each radial sample has an independent azimuth. Sampling sin(latitude)
  // uniformly gives a sphere without an artificial concentration at the poles.
  function particle(r, sinLat, tint, gain, warmth) {
    const a = 2*Math.PI*random(), plane = r*Math.sqrt(1-sinLat*sinLat);
    const glint = random()**6;
    const soft = random() < .043;
    const warm = random() < warmth;
    const white = .08 + random()*.21 + .56*glint;
    const blue = mix(.47,.25,tint);
    const green = mix(.74,.49,tint);

    data[index++] = plane*Math.cos(a);
    data[index++] = r*sinLat;
    data[index++] = plane*Math.sin(a);
    data[index++] = warm ? 1 : mix(blue,1,white);
    data[index++] = warm ? .73 + white*.22 : mix(green,1,white);
    data[index++] = warm ? .48 + white*.36 : 1;
    data[index++] = gain * (soft ? .012 + .018*random() : .14 + .21*random() + .52*glint);
    data[index++] = soft ? 4.1 + 5.5*random() : 1.12 + .96*random() + 1.32*glint;
  }

  // Integrate a visual density profile, then invert it in one pass. Jittered
  // quantiles avoid both regularly spaced rings and sparse radial gaps.
  function layer(count, start, end, density, emit) {
    const bins = 512;
    const cdf = new Float64Array(bins+1);
    const radius = t => start * (end/start)**t;
    for (let i=0; i<bins; i++) {
      const t = (i+.5)/bins;
      cdf[i+1] = cdf[i] + density(radius(t),t);
    }
    let k = 0;
    for (let i=0; i<count; i++) {
      const q = (i+random())/count * cdf[bins];
      while (k<bins-1 && cdf[k+1] < q) k++;
      const t = (k + (q-cdf[k])/(cdf[k+1]-cdf[k]))/bins;
      emit(radius(t),t);
    }
  }

  // Kuiper belt: a thin central population within a broader inclined component.
  // The layered widths, colors and relative counts serve the display only.
  layer(belt,30,50,
    r => .13 + .24*peak((r-35)/2.8) + .84*peak((r-39.4)/.56) +
      1.46*peak((r-44.1)/1.62) + .38*peak((r-47.5)/.58),
    (r,t) => {
      const thin = random() < .32 + .56*peak((r-44.1)/2.3);
      const height = normal() * (thin ? .026 : .085 + random()*.1);
      const rim = smooth(t/.19) * smooth((1-t)/.16);
      particle(r,Math.sin(height),.18+.42*t,.49+.36*rim,thin ? .2 : .1);
    });

  // A low-density transition for the scattered and detached populations.
  layer(scattered,50,2000,
    (_,t) => .63 + 2.2*Math.exp(-t*9),
    (r,t) => {
      const width = .095 + .22*t + .15*random();
      const height = random() < .07 ? 2*random()-1 : Math.sin(normal()*width);
      particle(r,height,.34+.28*t,.92,.105);
    });

  // Inner Oort cloud: gradually replace the flattened sample with a spherical one.
  layer(inner,2000,20000,
    (_,t) => .18 + .82*smooth(t),
    (r,t) => {
      const spherical = random() < .1 + .9*smooth(t);
      const height = spherical ? 2*random()-1 : Math.sin(normal()*(.26+.17*t));
      particle(r,height,.63-.41*t,.93,.064);
    });

  // A tenuous outer envelope. The falloff softens the illustrative outer limit.
  layer(outer,20000,100000,
    (_,t) => (.55 + 1.16*t) * (1-.88*smooth((t-.9)/.1)),
    (r,t) => {
      const fade = 1 - .8*smooth((t-.93)/.07);
      particle(r,2*random()-1,.22+.71*t,.93*fade,.046);
    });
  return data;
}
