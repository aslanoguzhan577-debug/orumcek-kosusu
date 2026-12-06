// Stationary obstacle cars, seen tail-first from the run camera. Each complete
// vehicle is one coloured mesh. The dark sill, window frames and tyre lips form its ink.
import { CONFIG } from './config.js';
import { Panels } from './transit-art.js';
import { CAR_SECTIONS } from './car-profile.js';

const dark = 0x202a31, tyre = 0x252b30, rubber = 0x394249;
const chrome = 0xacb8b9, warmWhite = 0xeee5cd, redLens = 0xff7855;
const up = [0,1,0], rear = [0,0,-1], nose = [0,0,1];
const finishes = {
  taxi:        { body:0xe5a131, sill:0x9b6225, roof:0xf3bc55, window:0x385362, sheen:0x7995a0 },
  coupe:       { body:0x436f96, sill:0x29465d, roof:0x31526d, window:0x283f50, sheen:0x607e90 },
  pickupTruck: { body:0x54776b, sill:0x354b48, roof:0xd3d4c6, window:0x344d55, sheen:0x7c9a9d }
};

function mixPoint(a,b,t) {
  return a.map((v,i) => v+(b[i]-v)*t);
}

// Place paint or glazing inside a sloping body panel without making a texture.
function inset(p, corners, uv, color, normal, lift=.002) {
  const pts=uv.map(([u,v]) => {
    const q=mixPoint(mixPoint(corners[0],corners[1],u),mixPoint(corners[3],corners[2],u),v);
    return q.map((n,i) => n+normal[i]*lift);
  });
  p.face(pts,color,normal);
}

function windowPane(p, corners, color, normal, margin=.055) {
  p.face(corners,dark,normal);
  const a=margin, b=1-margin;
  inset(p,corners,[[a,.085],[b,.085],[b,.90],[a,.90]],color.window,normal);
  // One large reflection stays readable from above and avoids repetitive fine lines.
  inset(p,corners,[[a,.47],[a+.24,.90],[a+.43,.90],[a+.09,.31]],color.sheen,normal,.004);
}

function endPaint(p, xy, f, color, normal) {
  p.face(xy.map(([x,y])=>[x,y,f]),color,normal);
}

function ring(row) {
  const [f,w,waist,deckW,deckH]=row;
  return [
    [-w*.84,.215,f],[-w,.33,f],[-w,waist,f],[-deckW,deckH,f],
    [deckW,deckH,f],[w,waist,f],[w,.33,f],[w*.84,.215,f]
  ];
}

function bodyShell(p, model, paint) {
  const rows=CAR_SECTIONS[model];
  const rims=rows.map(ring);
  p.face(rims[0],paint.body,rear);
  p.face(rims.at(-1),paint.body,nose);
  for (let i=0; i+1<rows.length; i++) {
    const a=rims[i], b=rims[i+1], surface=rows[i][5];
    for (const s of [-1,1]) {
      const normal=[s,0,0];
      const rail=s<0 ? [0,1,2,3] : [7,6,5,4];
      const panel=(lo,hi) => [a[rail[lo]],b[rail[lo]],b[rail[hi]],a[rail[hi]]];
      p.face(panel(0,1),paint.sill,normal);
      const door=panel(1,2);
      p.face(door,paint.body,normal);
      const glass=panel(2,3);
      if (surface === 'roof' || surface === 'glass') {
        windowPane(p,glass,paint,normal,.09);
      } else {
        p.face(glass,paint.body,normal);
      }
      if (model==='taxi' && surface==='roof') {
        // Painted checker waist and a central B-pillar separate the four cab doors.
        for (let cell=0; cell<8; cell++) {
          const x=cell/8, next=(cell+1)/8;
          inset(p,door,[[x,.61],[next,.61],[next,.77],[x,.77]],cell%2?dark:warmWhite,normal);
          inset(p,door,[[x,.77],[next,.77],[next,.93],[x,.93]],cell%2?warmWhite:dark,normal);
        }
        inset(p,glass,[[.48,.04],[.54,.04],[.54,.95],[.48,.95]],dark,normal,.007);
        inset(p,door,[[.49,.02],[.51,.02],[.51,.58],[.49,.58]],paint.sill,normal);
      } else if (surface==='roof') {
        inset(p,door,[[.11,.64],[.36,.64],[.36,.75],[.11,.75]],chrome,normal);
      }
    }
    const deck=[a[3],a[4],b[4],b[3]];
    if (surface==='glass') {
      windowPane(p,deck,paint,up);
      if (model==='coupe' && rows[i][0] < 1.2) {
        for (const v of [.25,.48,.71]) {
          inset(p,deck,[[.07,v],[.93,v],[.93,v+.033],[.07,v+.033]],dark,up,.006);
        }
      }
    } else {
      const color = surface==='bed' ? 0x675b4c : surface==='roof' ? paint.roof : paint.body;
      p.face(deck,color,up);
      if (surface==='bed') {
        for (let plank=1; plank<7; plank++) {
          const u=plank/7;
          inset(p,deck,[[u-.006,.02],[u+.006,.02],[u+.006,.98],[u-.006,.98]],dark,up);
        }
      }
      if (model==='coupe' && rows[i][0] >= 2.30 && rows[i][0]<2.9) {
        for (const u of [.14,.74]) {
          inset(p,deck,[[u,.12],[u+.12,.12],[u+.08,.69],[u+.035,.69]],paint.sill,up);
        }
      }
    }
    p.face([a[0],a[7],b[7],b[0]],dark,[0,-1,0]);
  }
}

function wheel(p, side, f, radius, alloy) {
  const normal=[side,0,0], count=10;
  const rim=(x,r) => Array.from({length:count},(_,i) => {
    const a=(i+.5)*Math.PI*2/count;
    return [side*x,radius+r*Math.sin(a),f+r*Math.cos(a)];
  });
  const inner=rim(.668,radius), outer=rim(.799,radius), wheelFace=rim(.797,radius*.57);
  for (let i=0; i<count; i++) {
    const j=(i+1)%count;
    p.face([inner[i],inner[j],outer[j],outer[i]],tyre,
      [0,outer[i][1]+outer[j][1]-2*radius,outer[i][2]+outer[j][2]-2*f]);
    p.face([outer[i],outer[j],wheelFace[j],wheelFace[i]],rubber,normal);
  }
  p.face(wheelFace,alloy,normal);
  p.face(rim(.800,radius*.25),dark,normal);
}

function addBumpers(p, model) {
  // Tail and grille are different pressings: the elevated camera sees both on curves.
  const coupe=model==='coupe', truck=model==='pickupTruck';
  const bumper=[[-.66,.25],[.66,.25],[.70,.32],[.64,.37],[-.64,.37],[-.70,.32]];
  p.plate(bumper,-.006,.065,truck?chrome:rubber,dark);
  endPaint(p,[[-.147,.329],[.147,.329],[.147,.418],[-.147,.418]],-.010,0xe9c56b,rear);
  if (coupe) {
    endPaint(p,[[-.67,.47],[.67,.47],[.60,.594],[-.60,.594]],-.009,dark,rear);
    endPaint(p,[[-.635,.526],[.635,.526],[.59,.569],[-.59,.569]],-.013,0xc3493f,rear);
  }
  for (const s of [-1,1]) {
    const face=(xy,f,color,direction) => endPaint(p,xy.map(([x,y])=>[s*x,y]),f,color,direction);
    if (truck) {
      face([[.58,.37],[.69,.37],[.69,.648],[.58,.648]],-.006,dark,rear);
      face([[.60,.40],[.67,.40],[.67,.61],[.60,.61]],-.010,redLens,rear);
    } else if (!coupe) {
      face([[.37,.435],[.637,.435],[.637,.58],[.37,.58]],-.006,dark,rear);
      face([[.392,.462],[.616,.462],[.616,.554],[.392,.554]],-.011,redLens,rear);
    }
    const tip = coupe ? .50 : .56;
    face([[.34,tip-.085],[.60,tip-.065],[.58,tip],[.32,tip+.012]],3.204,0xffe8a5,nose);
  }
  endPaint(p,[[-.30,.35],[.30,.35],[.25,.46],[-.25,.46]],3.204,dark,nose);
  if (truck) {
    endPaint(p,[[-.46,.41],[.46,.41],[.46,.45],[-.46,.45]],-.007,0x83978c,rear);
    endPaint(p,[[-.099,.56],[.099,.56],[.099,.603],[-.099,.603]],-.007,dark,rear);
  }
}

function cabLight(p) {
  const sign=[[-.23,1.066],[.23,1.066],[.195,1.13],[-.195,1.13]];
  p.plate(sign,1.32,1.61,warmWhite,0xc8b180,warmWhite);
  // Small black grille on the cab light, with its amber pilot light beside it.
  endPaint(p,[[-.155,1.08],[.075,1.08],[.075,1.111],[-.155,1.111]],1.318,dark,rear);
  endPaint(p,[[.112,1.08],[.166,1.08],[.166,1.111],[.112,1.111]],1.318,0xe19a32,rear);
}

function bedRails(p) {
  for (const s of [-1,1]) {
    const rim=[[s*.653,.55],[s*.765,.55],[s*.765,.735],[s*.653,.735]];
    p.plate(rim,.095,1.27,0x506c61,0x4a635c);
    p.face([[s*.653,.737,.095],[s*.765,.737,.095],[s*.765,.737,1.27],[s*.653,.737,1.27]],chrome,up);
    for (const f of [.23,1.08]) {
      p.face([[s*.665,.740,f],[s*.751,.740,f],[s*.751,.740,f+.055],[s*.665,.740,f+.055]],dark,up);
    }
  }
}

export function buildCarArt(model) {
  const p=new Panels(), paint=finishes[model];
  bodyShell(p,model,paint);
  addBumpers(p,model);
  const radius=model==='pickupTruck' ? .237 : model==='coupe' ? .213 : .224;
  for (const s of [-1,1]) {
    wheel(p,s,.58,radius,model==='coupe'?0x828c93:chrome);
    wheel(p,s,2.62,radius,model==='coupe'?0x828c93:chrome);
  }
  if (model==='taxi') cabLight(p);
  if (model==='pickupTruck') bedRails(p);
  const c=CONFIG.obstacles.car;
  return {geometry:p.finish([c.width/1.6,c.height/1.13,c.length/3.2]), outline:null};
}
