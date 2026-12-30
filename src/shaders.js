export const quadVert = `precision highp float; in vec3 position; out vec2 uv; void main(){ uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

// velocity (xy) + agitation (z) left behind by the pointer, slowly healing
export const trailFrag = `precision highp float; in vec2 uv; out vec4 o; uniform sampler2D prev; uniform vec2 a, b, vel; uniform float aspect, power, dt;
void main(){
  vec4 c = texture(prev, uv - texture(prev, uv).xy * dt * .5);
  c *= exp(-dt * 1.15); c.z = max(0., c.z - dt * .04);
  vec2 s = vec2(aspect, 1.), p = uv * s, A = a * s, B = b * s, d = B - A;
  float h = clamp(dot(p - A, d) / max(dot(d, d), 1e-7), 0., 1.), r = length(p - A - d * h);
  float w = exp(-r * r / .0085) * power;
  c.xy += clamp(vel * 14., -1., 1.) * w * .6; c.xy = clamp(c.xy, -1., 1.); c.z = min(1., c.z + w * .75);
  o = c; }`;

export const pointsVert = `precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D tSrc, tTrail; uniform vec2 grid, res; uniform float cell, src, morph, time, flash, build; uniform vec4 boxA, boxB; uniform vec2 core; uniform vec4 fade;
in float position;
float bayer(ivec2 p){ int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[(p.y & 3) * 4 + (p.x & 3)]) + .5) / 16.; }
vec3 hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i).x, hash(i+vec2(1,0)).x, f.x), mix(hash(i+vec2(0,1)).x, hash(i+vec2(1,1)).x, f.x), f.y); }
vec2 curl(vec2 p){ float e = .05; return vec2(vn(p + vec2(0,e)) - vn(p - vec2(0,e)), vn(p - vec2(e,0)) - vn(p + vec2(e,0))) / (2.*e); }
vec2 remap(vec2 p, vec4 a, vec4 b){ return b.xy + (p - a.xy) / (a.zw - a.xy) * (b.zw - b.xy); }
void main(){
  ivec2 id = ivec2(gl_VertexID % int(grid.x), gl_VertexID / int(grid.x));
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = cell;
  vec4 s = texelFetch(tSrc, id, 0);
  if (s.g < .5) { if (flash <= 0.) return; s = vec4(0., 1., 0., 1.); }
  // on phones the marble dithers out to plain red behind the text
  float fy = (float(id.y) + .5) / grid.y; s.r *= smoothstep(fade.x, fade.y, fy) * (1. - smoothstep(fade.z, fade.w, fy));
  if (build < 1.9) { // the loader: courses rise from the ground, each cell waiting its turn
    float when = fy * 1.15 - .12 + (hash(vec2(id) * 1.7).x - .5) * .34; s.r *= smoothstep(when, when + .16, build); }
  if (min(s.r / s.g, .96) + flash <= bayer(id)) return;                      // ordered dither

  vec2 px = (vec2(id) + .5) * cell, uv = px / res; float asp = res.x / res.y;
  vec3 h = hash(vec2(id) + src * 71.7), h2 = hash(vec2(id) + 19.3);
  if (morph > 0. && morph < 1.) {
    // t runs source -> destination of the transition, k = how far along this grain is
    float t = morph;
    bool leaving = src < .5;
    float far = length((uv - core) * vec2(asp, 1.));
    far += (vn(uv * vec2(asp, 1.) * 5.) - .5) * .35;
    float delay = clamp(far * .42, 0., .42) + h.x * .05;
    float k = clamp((t - delay) / .53, 0., 1.);
    if (leaving == (k > mix(.30, .72, h.y))) return;
    vec4 mine = leaving ? boxA : boxB, other = leaving ? boxB : boxA;
    float e = k * k * (3. - 2. * k), travel = leaving ? e : 1. - e;  // distance from my own crisp cell
    float loose = sin(min(1., (leaving ? k : 1. - k) * 1.25) * 1.5708); loose *= loose;
    vec2 q = uv * vec2(asp, 1.);
    vec2 drift = curl(q * 2.6 + time * .02) * .085 + curl(q * 7. + 4.) * .026;
    vec2 grain = (h2.xy + h.zy - 1.) * (.03 + .09 * h.z * h.z);
    vec2 spray = (h2.xy - .5) * step(.93, h2.z) * .42;
    vec2 to = clamp(remap(uv, mine, other), -.05, 1.05);
    vec2 uv2 = mix(uv, to, travel) + (drift + grain + spray) * loose / vec2(asp, 1.);
    px = uv2 * res; gl_PointSize = loose > .001 ? max(1., floor(cell * mix(1., .55 + .4 * h.z, min(1., loose * 3.)) + .5)) : cell;
  }
  vec4 tr = texture(tTrail, uv);
  float ag = smoothstep(.02, .85, tr.z);
  if (ag > .001) {
    vec2 j = (h.xy + h2.xy - 1.);
    vec2 sw = curl(uv * vec2(asp, 1.) * 6. + tr.xy);
    px += (j * .085 + tr.xy * (.02 + .10 * h.z) + sw * .012) * ag * res.y;
    gl_PointSize = max(1., floor(cell * mix(1., .72, ag) + .5));
  }
  gl_Position = vec4(px / res * 2. - 1., 0., 1.);
}`;
export const pointsFrag = `precision mediump float; uniform vec3 color; out vec4 o; void main(){ o = vec4(color, 1.); }`;
