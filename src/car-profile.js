// Cross-sections from the bumper facing the runner towards the far bumper, in metres.
// [distance, body half-width, waist height, deck half-width, deck height, surface ahead].
// Art and collision both use this profile. The bed edge and cab light are separate solids.
import { CONFIG } from './config.js';

export const CAR_SECTIONS = {
  taxi: [
    [0,.67,.50,.60,.65,'paint'], [.13,.76,.59,.67,.74,'paint'],
    [.55,.78,.62,.68,.76,'glass'], [1.00,.77,.63,.54,1.065,'roof'],
    [1.94,.76,.64,.54,1.065,'glass'], [2.42,.77,.61,.68,.77,'paint'],
    [2.90,.75,.61,.66,.75,'paint'], [3.20,.65,.51,.59,.66]
  ],
  coupe: [
    [0,.72,.47,.64,.65,'paint'], [.18,.79,.55,.72,.73,'paint'],
    [.48,.795,.59,.68,.76,'glass'], [1.17,.775,.60,.55,.945,'glass'],
    [1.48,.75,.59,.50,1.005,'roof'], [1.81,.735,.57,.49,1.005,'glass'],
    [2.30,.745,.56,.64,.704,'paint'], [2.93,.71,.47,.62,.626,'paint'],
    [3.20,.62,.39,.54,.51]
  ],
  pickupTruck: [
    [0,.725,.51,.70,.723,'paint'], [.095,.77,.51,.70,.723,'paint'],
    [.12,.77,.47,.71,.555,'bed'], [1.23,.77,.47,.71,.555,'paint'],
    [1.27,.775,.61,.70,.73,'glass'], [1.43,.775,.67,.62,1.105,'roof'],
    [1.99,.77,.66,.60,1.105,'glass'], [2.29,.765,.62,.69,.77,'paint'],
    [3.04,.76,.60,.69,.76,'paint'], [3.20,.72,.55,.64,.70]
  ]
};

const kinds = ['taxi','coupe','pickupTruck'];
export const CAR_CAPACITY = 24;

// The six original seeded paint IDs still consume exactly one generator draw.
export function carModelFor(style = 0) {
  return kinds[(Number.isInteger(style) && style >= 0 ? style : 0) % kinds.length];
}

export function carShape(model) {
  const c = CONFIG.obstacles.car;
  const sx = c.width / 1.6, sy = c.height / 1.13, sf = c.length / 3.2;
  const parts = [];
  const add = (x0,x1,y,f0,f1) => parts.push({
    x0:x0*sx, x1:x1*sx, y0:0, y1:y*sy, f0:f0*sf, f1:f1*sf
  });
  const sections = CAR_SECTIONS[model];
  for (let i=1; i<sections.length; i++) {
    const a=sections[i-1], b=sections[i];
    // The existing physics consumes flat slabs. Keep the maximum centreline
    // height error below 4 cm on sloping glass, without another per-frame solver.
    const steps = Math.max(1, Math.ceil(Math.abs(b[4]-a[4])/.078));
    for (let j=0; j<steps; j++) {
      const t=(j+.5)/steps;
      const width=a[1]+(b[1]-a[1])*t;
      add(-width,width,a[4]+(b[4]-a[4])*t,
        a[0]+(b[0]-a[0])*j/steps,a[0]+(b[0]-a[0])*(j+1)/steps);
    }
  }
  if (model === 'pickupTruck') {
    for (const side of [-1,1]) {
      const a=side*.653, b=side*.765;
      add(Math.min(a,b),Math.max(a,b),.735,.095,1.27);
    }
  } else if (model === 'taxi') {
    add(-.228,.228,1.13,1.32,1.61);
  }
  return {parts, visuals:[{ art:'car', f:0 }]};
}
