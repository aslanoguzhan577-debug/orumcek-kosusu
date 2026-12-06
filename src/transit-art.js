// Hudson line stock and track furniture. Dimensions are in metres, with f measured
// into the track from the face the runner sees. All surfaces share the game's toon pass.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const ink = 0x192833, steel = 0x485967, silver = 0xb1c2c4;
const wine = 0x94394a, ivory = 0xf3e2bd;
const brass = 0xda9b50, gold = 0xffcf7e, glass = 0x234959, sky = 0x76abb5;
const teal = 0x286a68;

const headlamp = 0xffe8a5, lensGlint = 0xfffcde, tailLamp = 0xff7855;
const lensColors = new Set([headlamp,lensGlint,tailLamp]);

// Only the glass of an actual lamp has vertex RGB above 1. Split that light from
// its enamel colour in the same toon draw call, without a texture or a point light.
export function lightTransitLenses(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        float peak = max(1.0, max(vColor.r, max(vColor.g, vColor.b)));
        diffuseColor.rgb /= peak;
        totalEmissiveRadiance = emissive * diffuseColor.rgb; // own-colour glow: white emissive greyed every obstacle at night and in the tunnel
        totalEmissiveRadiance += (vColor.rgb / peak) * (peak - 1.0);
      #endif`);
  };
  return material;
}

export class Panels {
  constructor() {
    this.positions = [];
    this.colors = [];
    this.color = new THREE.Color();
  }

  // Convex face. Choose winding after the f -> -z conversion, including mirrored panels.
  face(points, color, outward) {
    const [a, b, c] = points;
    const ab = b.map((v, i) => v - a[i]), ac = c.map((v, i) => v - a[i]);
    const reverse = (ab[1] * ac[2] - ab[2] * ac[1]) * outward[0]
      + (ab[2] * ac[0] - ab[0] * ac[2]) * outward[1]
      + (ab[0] * ac[1] - ab[1] * ac[0]) * outward[2] > 0;
    this.color.setHex(color);
    if (lensColors.has(color)) this.color.multiplyScalar(1.85);
    for (let i = 1; i + 1 < points.length; i++) {
      for (const [x,y,f] of [a, points[reverse ? i+1 : i], points[reverse ? i : i+1]]) {
        this.positions.push(x,y,-f);
        this.colors.push(this.color.r,this.color.g,this.color.b);
      }
    }
  }

  // Stamped plate, including cut corners and re-entrant edges.
  plate(xy, front, back, enamel, edge, rear = edge) {
    const frontPoints = xy.map(([x,y]) => [x,y,front]);
    const backPoints = xy.map(([x,y]) => [x,y,back]);
    const contour = xy.map(([x,y]) => new THREE.Vector2(x,y));
    const winding = Math.sign(THREE.ShapeUtils.area(contour));
    for (const indices of THREE.ShapeUtils.triangulateShape(contour, [])) {
      this.face(indices.map(i => frontPoints[i]), enamel, [0,0,-1]);
      this.face(indices.map(i => backPoints[i]), rear, [0,0,1]);
    }
    xy.forEach(([x,y], i) => {
      const j = (i + 1) % xy.length;
      this.face([frontPoints[i],frontPoints[j],backPoints[j],backPoints[i]],edge,
        [winding*(xy[j][1]-y),winding*(x-xy[j][0]),0]);
    });
  }

  finish(scale, outline = false) {
    if (!this.positions.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions,3));
    if (!outline) g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors,3));
    g.scale(...scale);
    g.computeVertexNormals();
    return g;
  }
}

const front = [0,0,-1], back = [0,0,1], up = [0,1,0];
function endPanel(p, xy, f, color, direction = front) {
  p.face(xy.map(([x,y]) => [x,y,f]),color,direction);
}

function disc(p, cx, cy, rx, ry, f, color, direction = front, sides = 10) {
  const rim = Array.from({length:sides}, (_,i) => {
    const a = (i + 0.5) * Math.PI * 2 / sides;
    return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)];
  });
  endPanel(p,rim,f,color,direction);
}

// Horizontal sections of a streamliner. The central prow and its two cheeks project
// ahead of the saloon. The opposite end stays square for the bridge to dock against.
function carriageRing([y,w,nose,cheek,shoulder], grow = 0) {
  const x = w+grow, n = nose-grow, rear = 9+grow;
  return [[0,y,n],[x*.7,y,n+cheek],[x,y,shoulder],[x,y,rear-.18],
    [x*.84,y,rear],[-x*.84,y,rear],[-x,y,rear-.18],[-x,y,shoulder],[-x*.7,y,n+cheek]];
}
function shell(p, levels, colors, grow = 0) {
  const rings = levels.map(level => carriageRing(level,grow));
  for (let row=0; row+1<rings.length; row++) {
    const a=rings[row], b=rings[row+1];
    for (let i=0; i<a.length; i++) {
      const j=(i+1)%a.length;
      p.face([a[i],a[j],b[j],b[i]],colors[row],
        [a[j][2]-a[i][2],0,a[i][0]-a[j][0]]);
    }
  }
  p.face(rings[0],ink,[0,-1,0]);
  p.face(rings.at(-1),ivory,up);
}

function carriage(p,hull) {
  const levels = [
    [.30,.78,.17,.23,1.26], [.54,.96,.045,.25,1.18],
    [1.28,1.01,.045,.23,1.07], [1.36,1.02,.07,.21,1.06],
    [1.54,1.02,.16,.20,1.07], [2.37,1.00,.73,.16,1.35],
    [2.47,1.01,.69,.16,1.31], [2.68,.96,.75,.17,1.37],
    [2.88,.80,.88,.16,1.42],
  ];
  // Sample the folded nose skin for trim that sits on both sides of the cheek crease.
  function nosePoint(side, across, y, relief) {
    const row = levels.findIndex(level => level[0] >= y);
    const lower = levels[row-1], upper = levels[row];
    const blend = (y-lower[0])/(upper[0]-lower[0]);
    const at = i => lower[i]+blend*(upper[i]-lower[i]);
    const tip = at(2), shoulder = at(4), corner = tip+at(3);
    const depth = across <= .7 ? tip+(corner-tip)*across/.7 : corner+(shoulder-corner)*(across-.7)/.3;
    return [side*at(1)*across,y,depth-relief];
  }
  shell(p,levels,[ink,wine,brass,ivory,glass,ink,ivory,0xb6c4bc]);
  shell(hull,[levels[0],levels[2],levels[5],levels.at(-1)], [ink,ink,ink],.018);

  for (const s of [-1,1]) {
    const facing = [s,0,0];
    // Flush side panels on the sill, the swept window band and the roof walk.
    const side = (yf,x,color) => p.face(yf.map(([f,y]) => [s*x,y,f]),color,facing);
    for (const f of [1.40, 3.84, 4.89, 7.08]) {
      const width = f === 1.40 ? 1.24 : f === 7.08 ? 1.50 : .94;
      side([[f,1.65],[f+width-.13,1.65],[f+width,1.80],[f+width,2.31],[f+.11,2.31],[f,2.20]],1.021,0x497789);
      side([[f+.04,1.98],[f+width*.52,2.31],[f+width*.82,2.31],[f+.21,1.81]],1.023,sky);
      if (f === 3.84 || f === 7.08) {
        // Two lowered shades keep the ribbon of glass from reading as one repeated tile.
        side([[f+.04,2.17],[f+width-.04,2.17],[f+width-.04,2.28],[f+.12,2.28]],1.025,0xd8b77d);
      }
      side([[f,1.64],[f+width-.12,1.64],[f+width-.17,1.70],[f,1.70]],1.024,ink);
    }
    for (const f of [2.75,5.92]) {
      side([[f,.55],[f+1.00,.55],[f+1,2.43],[f+.84,2.58],[f+.16,2.58],[f,2.43]],1.026,ink);
      for (const d of [.045,.515]) {
        const a=f+d;
        side([[a,.62],[a+.435,.62],[a+.435,2.38],[a+.37,2.46],[a+.07,2.46],[a,2.38]],1.029,0xb3c3bb);
        side([[a+.06,1.57],[a+.37,1.57],[a+.37,2.26],[a+.31,2.33],[a+.06,2.33]],1.032,glass);
      }
    }
    // A single swept brass wing along each flank fades into a pair of coachlines.
    side([[1.16,1.23],[2.23,1.21],[2.32,1.15],[1.16,1.16]],1.018,gold);
    side([[2.23,1.21],[2.80,1.02],[2.80,.96],[2.32,1.15]],1.018,gold);
    side([[2.80,.96],[8.76,.96],[8.76,1.02],[2.80,1.02]],1.018,gold);
    side([[1.18,1.08],[2.11,1.07],[2.48,.98],[1.18,1.025]],1.019,brass);

    // Wheel trucks sit inside the skirts. The polygon wheel faces read in the side view.
    for (const f of [1.62,7.41]) {
      side([[f-.70,.15],[f-.47,.43],[f+.49,.43],[f+.70,.16],[f+.45,.06],[f-.45,.06]],.79,steel);
      for (const d of [-.40,.40]) {
        const wheel=(r,x,col) => {
          const pts=Array.from({length:8},(_,i) => {
            const a=i*Math.PI/4+Math.PI/8;
            return [s*x,.265+r*Math.sin(a),f+d+r*Math.cos(a)];
          });
          p.face(pts,col,facing);
        };
        wheel(.27,.81,ink);
        wheel(.135,.82,0x82908b);
      }
    }

    // Each pane follows the rake of the cab, its inner post forming a split windscreen.
    const cab=(x,y,offset) => {
      const t=(y-1.54)/.83, w=1.02-.02*t;
      return [s*x,y,.16+.57*t+x/(.7*w)*(.20-.04*t)-offset];
    };
    p.face([cab(.045,1.61,.012),cab(.64,1.70,.012),cab(.64,2.29,.012),cab(.05,2.32,.012)],0x518491,front);
    p.face([cab(.08,1.96,.018),cab(.35,2.30,.018),cab(.55,2.30,.018),cab(.11,1.78,.018)],0xa0cbd0,front);
    // Chrome feathers sit on the projecting nose, beneath the Cyclops headlamp.
    for (let i=0;i<3;i++) {
      const y=.75+i*.15, tip=.55+i*.07;
      const cheek=(x,yy) => nosePoint(s,x,yy,.019);
      p.face([cheek(.09,y+.01),cheek(tip,y+.13),cheek(tip-.08,y+.045),cheek(.10,y-.045)],i===2?ivory:brass,front);
    }
    // The pilot folds at the same crease as the body. Its steel lip is proud of the paint.
    const nose=(x,y,relief=.042) => nosePoint(s,x,y,relief);
    for (const [left,right] of [[.055,.70],[.70,.89]]) {
      for (const [bottom,top] of [[.37,.54],[.54,.63]]) {
        p.face([nose(left,bottom),nose(right,bottom),nose(right,top),nose(left,top)],0x596b73,front);
      }
      p.face([nose(left,.63),nose(right,.63),nose(right,.69,.018),nose(left,.69,.018)],silver,up);
    }
    for (const x of [.18,.34,.50]) {
      p.face([nose(x,.39,.053),nose(x+.035,.39,.053),nose(x+.035,.62,.053),nose(x,.62,.053)],ink,front);
    }
    // Twin visor blades shade the swept glass. Their thickness is visible from the side.
    const brim=[cab(.025,2.33,.073),cab(.64,2.30,.083),cab(.67,2.38,.030),cab(.026,2.38,.031)];
    p.face(brim,brass,front);
    p.face([brim[0],brim[1],cab(.64,2.29,.006),cab(.025,2.32,.006)],ink,[0,-1,-.2]);
    // Tapered car-end marker housings either side of the service door.
    endPanel(p,[[s*.51,1.26],[s*.77,1.30],[s*.77,1.61],[s*.51,1.60]],9.004,ink,back);
    disc(p,s*.64,1.48,.083,.087,9.010,tailLamp,back,8);
  }

  // Keystoned lamp bezel with a dark gasket and a small off-centre glint.
  const bezel = Array.from({length:10},(_,i)=>{
    const a=(i+.5)*Math.PI/5;
    return [.279*Math.cos(a),1.32+.269*Math.sin(a)];
  });
  p.plate(bezel,.003,.142,ink,0x9c703e);
  disc(p,0,1.32,.222,.219,-.004,brass);
  disc(p,0,1.32,.163,.160,-.008,headlamp);
  disc(p,-.043,1.365,.069,.056,-.012,lensGlint,front,8);

  // H-line rollsign, enamel with a cast brass edge above the two windscreens.
  const sign=[[-.31,2.51],[-.24,2.48],[.24,2.48],[.31,2.51],[.31,2.67],[.23,2.71],[-.23,2.71],[-.31,2.67]];
  p.plate(sign,.659,.835,ink,brass);
  for (const x of [-.074,.045]) endPanel(p,[[x,2.52],[x+.03,2.52],[x+.03,2.665],[x,2.665]],.654,ivory);
  endPanel(p,[[-.05,2.58],[.07,2.58],[.07,2.606],[-.05,2.606]],.652,gold);

  // A fluted portal gives the square vestibule its own silhouette at the dock.
  const arch=[[-.49,.46],[-.49,2.20],[-.39,2.39],[-.19,2.49],[.19,2.49],[.39,2.39],[.49,2.20],[.49,.46]];
  endPanel(p,arch,9.002,brass,back);
  for (const s of [-1,1]) {
    for (let i=0;i<3;i++) {
      const x=.50+i*.093, y=2.20-i*.12;
      endPanel(p,[[s*x,1.68],[s*(x+.045),1.68],[s*(x+.045),y],[s*x,y+.08]],9.007,brass,back);
    }
    endPanel(p,[[s*.48,.65],[s*.79,.70],[s*.79,.82],[s*.48,.77]],9.006,silver,back);
  }
  endPanel(p,[[-.40,.46],[.40,.46],[.40,2.23],[.32,2.37],[-.32,2.37],[-.40,2.23]],9.004,ink,back);
  endPanel(p,[[-.32,.55],[.32,.55],[.32,2.20],[.23,2.29],[-.23,2.29],[-.32,2.20]],9.009,teal,back);
  endPanel(p,[[-.24,1.50],[.24,1.50],[.24,2.13],[-.24,2.13]],9.014,sky,back);
  endPanel(p,[[-.27,1.03],[.27,1.03],[.27,1.10],[-.27,1.10]],9.014,brass,back);

  // A clerestory inset in the walkable roof, finished in the same green as city shopfronts.
  const roof=(xf,y,col) => p.face(xf.map(([x,f]) => [x,y,f]),col,up);
  roof([[-.54,1.08],[0,.72],[.54,1.08],[.54,8.28],[0,8.69],[-.54,8.28]],2.882,steel);
  for (let i=0;i<5;i++) {
    const f=1.20+i*1.41;
    roof([[-.44,f],[.44,f],[.44,f+1.18],[-.44,f+1.18]],2.887,0x62888a);
    roof([[-.43,f+.04],[.10,f+.04],[-.43,f+.64]],2.89,0xa5c3bb);
  }
  for (const x of [-.065,.065]) roof([[x-.020,.92],[x+.020,.92],[x+.020,8.45],[x-.020,8.45]],2.895,gold);
}

function bridge(p, hull) {
  const length=6, rise=2.88, halfWidth=1.025;
  const height=f => rise*f/length;
  const lip=f => Math.min(.15,height(f));
  const top=(x,f,offset=0) => [x,height(f)+offset,f];
  const inlay=(xf,col,lift=.004) => p.face(xf.map(([x,f])=>top(x,f,lift)),col,up);

  // A cantilever deck with daylight visible through the three truss bays.
  p.face([top(-halfWidth,0),top(halfWidth,0),top(halfWidth,6),top(-halfWidth,6)],0x3c6565,up);
  p.face([[-halfWidth,0,0],[halfWidth,0,0],[halfWidth,rise-.15,6],[-halfWidth,rise-.15,6]],steel,[0,-1,0]);
  p.face([top(-halfWidth,6),top(halfWidth,6),[halfWidth,rise-.15,6],[-halfWidth,rise-.15,6]],ink,back);
  for (const s of [-1,1]) {
    const x=s*halfWidth;
    p.face([top(x,0),top(x,6),[x,rise-.15,6]],brass,[s,0,0]);
    // Flat bar with a visible flange, made in the f/y plane like a riveted bridge truss.
    const bar=(f0,y0,f1,y1,width,col) => {
      const len=Math.hypot(f1-f0,y1-y0);
      const df=-(y1-y0)*width/(2*len), dy=(f1-f0)*width/(2*len);
      const fy=[[f0+df,y0+dy],[f1+df,y1+dy],[f1-df,y1-dy],[f0-df,y0-dy]];
      const outer=fy.map(([f,y])=>[s*.95,y,f]);
      const inner=fy.map(([f,y])=>[s*.83,y,f]);
      p.face(outer,col,[s,0,0]); p.face(inner,teal,[-s,0,0]);
      p.face([outer[0],outer[1],inner[1],inner[0]],silver,[0,dy,df]);
      p.face([outer[2],outer[3],inner[3],inner[2]],ink,[0,-dy,-df]);
    };
    bar(.44,.09,5.90,.09,.13,teal);
    for (const [f0,f1] of [[.55,2.25],[2.25,4.10],[4.10,5.87]]) {
      const mid=(f0+f1)/2;
      bar(f0,height(f0)-lip(f0),mid,.15,.12,teal);
      bar(mid,.15,f1,height(f1)-.15,.12,teal);
    }
    bar(5.87,.11,5.87,height(5.87)-.11,.18,steel);
    // Cast hinge hubs on the landing and foot reinforce the drawbridge silhouette.
    for (const f of [.66,4.10,5.85]) {
      const y=height(f)-.14, r = f < 1 ? .105 : .14;
      const hub=(radius,xx,col) => p.face(Array.from({length:8},(_,i)=>{
        const a=Math.PI*(i+.5)/4;
        return [s*xx,y+radius*Math.sin(a),f+radius*Math.cos(a)];
      }),col,[s,0,0]);
      hub(r,.963,brass); hub(r*.46,.97,ink);
    }
    inlay([[s*.83,.08],[s*.96,.08],[s*.96,5.98],[s*.83,5.98]],gold);
    inlay([[s*.63,.42],[s*.70,.50],[s*.70,5.88],[s*.63,5.88]],0x162e38);
  }
  // Expansion joints and broad enamel arrows follow the real running plane.
  for (const f of [1.50,3.06,4.62]) inlay([[-.82,f],[.82,f],[.82,f+.055],[-.82,f+.055]],ink);
  for (const f of [.50,2.06,3.62]) {
    for (const s of [-1,1]) inlay([[0,f+.68],[s*.55,f+.19],[s*.55,f-.03],[0,f+.40]],ivory,.009);
  }
  for (const s of [-1,1]) {
    const x=s*(halfWidth+.012);
    hull.face([[x,0,0],[x,rise+.009,6],[x,rise-.16,6]],ink,[s,0,0]);
  }
}

// Galvanised posts, ballast feet and folded sheet are shared hardware on both barriers.
const zinc = 0x899597, zincShadow = 0x58686b, rubber = 0x303739;
const reflectorWhite = 0xe8e5d5, oxideRed = 0xab4637, safetyOchre = 0xd1a343;

function clippedRect(left, bottom, right, top, cut) {
  return [[left+cut,bottom], [right-cut,bottom], [right,bottom+cut], [right,top-cut],
    [right-cut,top], [left+cut,top], [left,top-cut], [left,bottom+cut]];
}

function mountPost(p, x, height, footHalfWidth) {
  // The base is deep in the track direction to resist tipping.
  p.plate(clippedRect(x-footHalfWidth, 0, x+footHalfWidth, .085, .018),
    .006, .344, rubber, 0x454c4b);
  const collar = Math.min(.11,footHalfWidth);
  p.plate([[x-collar,.08],[x+collar,.08],[x+collar*.75,.15],[x-collar*.75,.15]],
    .09, .29, zincShadow, zinc);
  p.plate([[x-.056,.095],[x+.056,.095],[x+.056,height],[x-.056,height]],
    .144, .254, zinc, zincShadow);
  endPanel(p, [[x-.052,.145],[x-.031,.145],[x-.031,height-.015],[x-.052,height-.015]],
    .141, 0xb2babc);
}

function bolt(p, x, y, f, radius = .023) {
  disc(p, x, y, radius, radius, f, zincShadow, front, 8);
  disc(p, x, y, radius*.68, radius*.68, f-.0025, 0xc2c8c5, front, 6);
}

// Colour boundaries are edges in the folded metal face. This keeps the diagonal tape
// clean at distance and lets it follow the real folds without stacked decal planes.
function warningRail(p, halfWidth, levels, rear, stripes, field, stripe, edge) {
  const bottom = levels[0][0], top = levels.at(-1)[0];
  const pitch = 2*halfWidth/stripes;
  const shift = y => pitch*(.07 + .36*(y-bottom)/(top-bottom));
  for (let row=1; row<levels.length; row++) {
    const [y0,f0] = levels[row-1], [y1,f1] = levels[row];
    for (let i=0; i<stripes; i++) {
      const left = -halfWidth + i*pitch, right = left+pitch;
      const a = left+shift(y0), b = left+shift(y1);
      const band = (lo0, hi0, lo1, hi1, color) => p.face(
        [[lo0,y0,f0],[hi0,y0,f0],[hi1,y1,f1],[lo1,y1,f1]], color, front);
      band(left, a, left, b, field);
      band(a, a+.49*pitch, b, b+.49*pitch, stripe);
      band(a+.49*pitch, right, b+.49*pitch, right, field);
    }
    for (const s of [-1,1]) {
      const x = s*halfWidth;
      p.face([[x,y0,f0],[x,y1,f1],[x,y1,rear],[x,y0,rear]],edge,[s,0,0]);
    }
  }
  for (const [y,f] of [levels[0],levels.at(-1)]) {
    p.face([[-halfWidth,y,f],[halfWidth,y,f],[halfWidth,y,rear],[-halfWidth,y,rear]],
      y === top ? zinc : zincShadow, [0,y === top ? 1 : -1,0]);
  }
  endPanel(p,[[-halfWidth,bottom],[halfWidth,bottom],[halfWidth,top],[-halfWidth,top]],rear,zinc,back);
}

function siteBarrier(p, hull) {
  for (const x of [-.75,.75]) mountPost(p,x,.768,.195);

  // Hemmed top and bottom edges stiffen the reflector board between its two posts.
  const levels = [[.416,.125],[.443,.069],[.473,.052],[.743,.052],[.772,.070],[.80,.115]];
  warningRail(p,.95,levels,.142,4,reflectorWhite,oxideRed,zincShadow);
  hull.plate(clippedRect(-.959,.409,.959,.805,.010),.052,.147,ink,ink);
  for (const x of [-.75,.75]) {
    for (const y of [.512,.703]) bolt(p,x,y,.048);
    const saddle = clippedRect(x-.099,.488,x+.099,.714,.014);
    p.plate(saddle,.252,.273,zincShadow,zinc,zinc);
    disc(p,x,.602,.032,.032,.276,zincShadow,back,6);
  }
}

// Letter paths are in stencil units. Inner paths are the unpainted counters.
const stencil = {
  D: [[[0,0],[0,10],[5.5,10],[8,7.6],[8,2.4],[5.5,0]],
    [[2,2],[4.8,2],[6,3.1],[6,6.9],[4.8,8],[2,8]]],
  İ: [[[0,0],[2,0],[2,10],[0,10]]],
  K: [[[0,0],[2,0],[2,3.8],[3.4,5.2],[6.1,0],[8.4,0],[4.9,6.7],
    [8.2,10],[5.5,10],[2,6.4],[2,10],[0,10]]],
  A: [[[0,0],[3,10],[5,10],[8,0],[6,0],[5.4,2],[2.6,2],[2,0]],
    [[3.1,4],[4,7.5],[4.9,4]]],
  T: [[[0,8],[0,10],[8,10],[8,8],[5,8],[5,0],[3,0],[3,8]]],
};

function paintPlaque(p, outlines, color) {
  const paths = outlines.map(path => path.map(([x,y]) => new THREE.Vector2(x,y)));
  const points = paths.flat();
  for (const triangle of THREE.ShapeUtils.triangulateShape(paths[0],paths.slice(1))) {
    endPanel(p, triangle.map(i => [points[i].x,points[i].y]), .049, color);
  }
}

function clearancePlaque(p) {
  p.plate(clippedRect(-.766,1.502,.766,1.891,.034), .055,.086,reflectorWhite,zincShadow);
  for (const x of [-.724,.724]) bolt(p,x,1.697,.052,.014);

  // The warning symbol is tessellated like printed enamel. Adjacent colours
  // share their edges at one depth so neither shimmers as the runner approaches.
  const border = [[-.682,1.559],[-.352,1.559],[-.517,1.845]];
  const yellow = [[-.649,1.579],[-.385,1.579],[-.517,1.806]];
  const stem = [[-.533,1.728],[-.501,1.728],[-.506,1.638],[-.528,1.638]];
  const dot = clippedRect(-.532,1.594,-.502,1.624,.005);
  paintPlaque(p,[border,yellow],ink);
  paintPlaque(p,[yellow,stem,dot],0xf0bf46);
  endPanel(p,stem,.049,ink);
  endPanel(p,dot,.049,ink);

  const unit = .0188, baseline = 1.601;
  let left = -.289;
  for (const letter of 'DİKKAT') {
    const outlines = stencil[letter].map(path =>
      path.map(([x,y]) => [left+x*unit, baseline+y*unit]));
    paintPlaque(p,outlines,ink);
    if (letter === 'İ') {
      const dot = [[0,11.3],[2,11.3],[2,13.3],[0,13.3]];
      endPanel(p,dot.map(([x,y]) => [left+x*unit,baseline+y*unit]),.049,ink);
    }
    const width = letter === 'İ' ? 2 : 8;
    left += (width+1.48)*unit;
  }
}

function clearanceGate(p, hull) {
  for (const x of [-.874,.874]) mountPost(p,x,2.463,.076);

  const frame = clippedRect(-.95,1.101,.95,2.5,.027);
  p.plate(frame,.105,.242,zincShadow,0x47565b,zinc);
  hull.plate(clippedRect(-.96,1.096,.96,2.508,.031),.097,.247,ink,ink);
  // The lower scuff bar marks the lowest hard edge across the full opening.
  warningRail(p,.95,[[.95,.105],[.972,.053],[1.106,.053],[1.135,.101]],
    .173,5,reflectorWhite,oxideRed,zincShadow);
  warningRail(p,.938,[[2.085,.099],[2.111,.073],[2.411,.073],[2.435,.098]],
    .112,5,safetyOchre,rubber,zincShadow);

  const sheet = clippedRect(-.899,1.157,.899,2.061,.024);
  p.plate(sheet,.092,.104,0x7d898a,zincShadow);
  // Shallow pressed ribs catch light at their top lips; the sign mounts between them.
  for (const y of [1.252,1.396,1.932]) {
    p.face([[-.808,y,.092],[.808,y,.092],[.765,y+.027,.079],[-.765,y+.027,.079]],zincShadow,front);
    p.face([[-.765,y+.027,.079],[.765,y+.027,.079],[.782,y+.045,.092],[-.782,y+.045,.092]],silver,up);
  }
  clearancePlaque(p);
  for (const x of [-.867,.867]) {
    for (const y of [1.215,2.002]) bolt(p,x,y,.088,.020);
    for (const y of [1.29,2.23]) {
      p.plate(clippedRect(x-.071,y-.058,x+.071,y+.058,.010),.253,.273,zincShadow,zinc,zinc);
      disc(p,x,y,.025,.025,.277,zincShadow,back,6);
    }
  }
}

// Art uses the same meter dimensions as collision and roof traversal. The near end
// of the parked stock is selected by its instance transform in obstacle-art.js.
export function buildTransitShape(kind) {
  const O=CONFIG.obstacles, p=new Panels(), hull=new Panels();
  let scale;
  switch(kind) {
    case 'wagon': carriage(p,hull); scale=[O.wagon.width/2.05,O.wagon.height/2.88,O.wagon.length/9]; break;
    case 'ramp': bridge(p,hull); scale=[O.wagon.width/2.05,O.wagon.height/2.88,O.rampLength/6]; break;
    case 'low': siteBarrier(p,hull); scale=[O.low.width/1.9,O.low.height/.8,O.low.depth/.35]; break;
    case 'high': clearanceGate(p,hull); scale=[O.high.width/1.9,1,O.high.depth/.35]; break;
    default: throw new Error('Unknown transit shape: '+kind);
  }
  const result={geometry:p.finish(scale),outline:hull.finish(scale,true)};
  if (kind === 'high') {
    // Anchor the opening and the upper beam independently when the clearance is tuned.
    for (const geo of [result.geometry,result.outline]) {
      const pos=geo.getAttribute('position');
      for (let i=0;i<pos.count;i++) {
        const y=pos.getY(i);
        pos.setY(i,y<=.95 ? y*O.high.bottom/.95 : O.high.bottom+(y-.95)*(O.high.top-O.high.bottom)/1.55);
      }
      geo.computeVertexNormals();
    }
  }
  return result;
}
