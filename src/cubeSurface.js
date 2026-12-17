// An orthographic soft-edged solid. Rebuild the visible surface only when
// the camera moves. Pulses and breathing only change the light transport.
const { abs, exp, min, max, sin, cos, sqrt, sign } = Math;
const corner = .291;
const core = 1 - corner;
const stride = 9;

// Projecting the inner box gives a hexagon. The full silhouette sits
// exactly one corner radius outside it. Only visit a 5px contour band.
function silhouette(width, height, ax, az, by, bz, rows, cols) {
  const vertices = [[-1,1,1],[-1,1,-1],[1,1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]
    .map(([x,y,z]) => [core*(x*az-z*ax),core*(y*bz-(x*ax+z*az)*by)]);
  const edges = [];
  const visited = new Uint8Array(width*height);
  function sample(i, j) {
    const index = j*width+i;
    if (visited[index]) return;
    visited[index] = 1;
    const x = (i-width/2)*3.95/width, y = (height*.493-j)*3.95/width;
    let closest = Infinity, offset = 0;
    for (let side = 0; side < 6; side++) {
      const a = vertices[side], b = vertices[(side+1)%6];
      const u = b[0]-a[0], v = b[1]-a[1];
      const t = max(0, min(1, ((x-a[0])*u+(y-a[1])*v)/(u*u+v*v)));
      const dx = x-a[0]-t*u, dy = y-a[1]-t*v;
      const d = dx*dx + dy*dy;
      if (d < closest) {
        closest = d;
        offset = abs(dx) > abs(dy) ? sign(dx) : -width*sign(dy);
      }
    }
    const coverage = .5+(corner-sqrt(closest))*width/(1.45*3.95);
    if (coverage > 0 && coverage < 1) edges.push(index*4, offset*12, coverage);
  }
  for (let i = 0; i < width; i++) {
    if (!cols[i*2]) continue;
    for (let d = -2; d <= 2; d++) {
      sample(i,cols[i*2]+d);
      sample(i,cols[i*2+1]+d);
    }
  }
  for (let j = 0; j < height; j++) {
    if (!rows[j*2]) continue;
    for (let d = -2; d <= 2; d++) {
      sample(rows[j*2]+d,j);
      sample(rows[j*2+1]+d,j);
    }
  }
  return edges;
}

function bake(width, yaw, elevation, previous) {
  const height = Math.round(width / 1.13);
  const ax = sin(yaw), az = cos(yaw), by = sin(elevation), bz = cos(elevation);
  const nx = ax*bz, ny = by, nz = az*bz;
  const map = previous?.width === width
    ? previous.map
    : new Float32Array(width * height * stride);
  const boundX = corner + core*(abs(ax)+abs(az));
  const boundY = corner + core*(bz+by*(abs(ax)+abs(az)));
  const cols = new Uint16Array(width*2), rows = new Uint16Array(height*2);
  // Body samples grow from the start, the tabletop from the end.
  let body = 0, table = map.length;
  for (let j = 0; j < height; j++) {
    const Y = (height*.493 - j) * 3.95/width;
    for (let i = 0; i < width; i++) {
      const X = (i - width/2) * 3.95/width;
      let x = X*az - Y*ax*by, y = Y*bz, z = -X*ax - Y*az*by;
      let distance = 1.72;
      let hit = false;
      const steps = abs(X) > boundX || abs(Y) > boundY ? 0 : 42;
      for (let n = 0; n < steps && distance > -1.72; n++) {
        const px = x+nx*distance, py = y+ny*distance, pz = z+nz*distance;
        const u = max(0,abs(px)-core)*sign(px);
        const v = max(0,abs(py)-core)*sign(py);
        const w = max(0,abs(pz)-core)*sign(pz);
        const len = sqrt(u*u + v*v + w*w);
        if (len < corner+.00008) { hit = true; break; }
        // The shell is convex. Advance to its supporting plane so rays
        // grazing the sloped upper rim don't run out of steps.
        const facing = u*nx+v*ny+w*nz;
        if (facing <= 0) break;
        distance -= (len-corner)*len/facing;
      }
      const index = (i + j*width)*4;
      // Fixed film grain, independent of changes in brightness.
      const hash = Math.imul(index ^ (index >>> 7), 0x45d9f3b);
      const grain = ((Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 25) - 64) / 20;
      if (!hit) {
        if (Y > .05) continue;
        x += nx*(-1-y)/ny;
        z += nz*(-1-y)/ny;
        const r = max(abs(x)-.78, 0), t = max(abs(z)-.78, 0);
        const gap = max(0, sqrt(r*r+t*t)-.12);
        if (gap > 3) continue;
        const shade = .49*exp(-gap*13) + .2*exp(-gap*3.5) + .18*exp(-((x-.25)**2/1.6 + (z+.44)**2/2.2));
        const edge = min(1, max(0,(1-abs(X/1.975))*6), max(0,(1-abs(j/height*2-1))*8));
        table -= stride;
        map[table] = index;
        map[table+1] = x;
        map[table+2] = z;
        map[table+3] = shade*edge;
        map[table+4] = edge;
        map[table+5] = .28 + .72*(1-exp(-gap*14));
        map[table+6] = grain;
        continue;
      }
      if (!cols[2*i]) cols[2*i] = j;
      if (!rows[2*j]) rows[2*j] = i;
      cols[2*i+1] = j;
      rows[2*j+1] = i;
      x += nx*distance; y += ny*distance; z += nz*distance;
      const u = max(abs(x)-core,0)*sign(x)/corner;
      const v = max(abs(y)-core,0)*sign(y)/corner;
      const w = max(abs(z)-core,0)*sign(z)/corner;
      const rim = max(0,1-u*nx-v*ny-w*nz);
      const highlight = 27*max(0,-.25*u+.59*v+.768*w)**12 + 11*max(0,.84*u+.54*v)**12 + 19*rim**4;
      map[body] = index;
      map[body+1] = x;
      map[body+2] = y;
      map[body+3] = z;
      map[body+4] = 11*y-6*x+8*z+11*v-31*u+8*w-10*max(0,-v)+highlight;
      map[body+5] = v - u*.32 + .5*y;
      map[body+6] = grain + rim*rim*6;
      map[body+7] = rim;
      body += stride;
    }
  }
  const edges = silhouette(width,height,ax,az,by,bz,rows,cols);
  return {width, height, yaw, elevation, map, body, table, edges};
}

// Distance attenuation is identical across the whole diffuser.
const samples = 4096;
const curves = new Float32Array(samples*6);
function paint(geometry, light, pixels) {
  const {x, y, z, power, radius, night, red, green, blue} = light;
  const {map, body, table} = geometry;
  const day = 1-night;
  for (let i = 0; i < samples; i++) {
    const distance = i/(256*radius);
    const amount = (.96*exp(-distance/.69) + .39*exp(-distance/2.6))*power;
    const r = exp(-amount*3.5), g = exp(-amount*1.46);
    const tint = 1-exp(-amount*2.2);
    const k = i*6;
    curves[k] = day*r;
    curves[k+1] = day*g;
    curves[k+2] = day*263*(1-r) + night*175*(1-exp(-amount*2.5)) + red*tint;
    curves[k+3] = day*(248*(1-g)-44*amount*(1.25-amount)) + night*141*(1-exp(-amount*1.6)) + green*tint;
    curves[k+4] = day*(-101*amount+66*amount*amount) + night*(-28*amount+45*amount*amount) + blue*tint;
    curves[k+5] = exp(-distance);
  }
  for (let k = 0; k < body; k += stride) {
    const index = map[k];
    const dx=map[k+1]-x, dy=map[k+2]-y, dz=map[k+3]-z;
    const c = min(samples-1, (256*(dx*dx+dy*dy+dz*dz))|0)*6;
    const q=map[k+4], top=map[k+5], shine=map[k+6], edge=map[k+7];
    pixels[index] = (211+q*.8-top*8+shine)*curves[c] + night*(91+q*.62-top*6+shine+15*edge) + curves[c+2];
    pixels[index+1] = (207+q*.81+top+shine)*curves[c+1] + night*(98+q*.69+top*4+shine+17*edge) + curves[c+3];
    pixels[index+2] = day*(203+q*.84+top*12) + night*(128+q*.76+top*14+19*edge) + shine + curves[c+4];
    pixels[index+3] = 255;
  }
  const spill = (1-exp(-power*max(.05,.5-y)))*(.81+.31*night);
  for (let k = table; k < map.length; k += stride) {
    const index=map[k], dx=map[k+1]-x, dz=map[k+2]-z;
    const c = min(samples-1,(256*(dx*dx/1.36+dz*dz/1.48))|0)*6;
    const fire = spill*curves[c+5]*map[k+4];
    const bounce = fire*map[k+5];
    const alpha = min(.98, map[k+3]*exp(-fire*1.6)+bounce);
    const hot = bounce/max(.001, alpha);
    const grain = map[k+6];
    pixels[index] = 58-48*night + (197+52*night+red)*hot+grain;
    pixels[index+1] = 38-31*night + (151+2*night+green)*hot+grain;
    pixels[index+2] = 28-13*night + (76-12*night+blue)*hot+grain;
    pixels[index+3] = alpha*255;
  }
  // Blend the diffuser into its actual shadow, using premultiplied alpha.
  const { edges } = geometry;
  for (let i = 0; i < edges.length; i += 3) {
    const p = edges[i], outside = p+edges[i+1], inside = p-edges[i+1];
    const a = edges[i+2], b = (1-a)*pixels[outside+3]/255;
    for (let c = 0; c < 3; c++) {
      pixels[p+c] = (pixels[inside+c]*a + pixels[outside+c]*b)/(a+b);
    }
    pixels[p+3] = (a+b)*255;
  }
}

export function createRenderer() {
  let geometry;
  return ({ width, yaw, elevation, light, buffer }) => {
    const changed = !geometry || width !== geometry.width || yaw !== geometry.yaw || elevation !== geometry.elevation;
    if (changed) geometry = bake(width, yaw, elevation, geometry);
    const length = width*geometry.height*4;
    const pixels = buffer?.byteLength === length ? new Uint8ClampedArray(buffer) : new Uint8ClampedArray(length);
    if (changed) pixels.fill(0);
    paint(geometry, light, pixels);
    return { width, height: geometry.height, pixels };
  };
}
