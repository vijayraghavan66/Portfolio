import { Color, DepthTexture, HalfFloatType, LinearMipmapLinearFilter, Matrix4, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, type Scene, type Texture, type WebGLRenderer } from 'three'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

/** Polished dark floor. It mirrors the scene, softly, and still takes light and shadow. */
export class Floor {
  mesh: Mesh; private rt = new WebGLRenderTarget(16, 16, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); private cam = new PerspectiveCamera(); private m = { value: new Matrix4() }
  constructor(private y: number) {
    const mat = new MeshPhysicalMaterial({ color: '#12100f', roughness: 0.9, metalness: 0, specularIntensity: 0 })
    mat.onBeforeCompile = (s) => {
      s.uniforms.tMirror = { value: this.rt.texture }; s.uniforms.mMirror = this.m
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mMirror; varying vec4 vMirror; varying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz; vMirror = mMirror * vec4(vAt, 1.0);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMirror; varying vec4 vMirror; varying vec3 vAt;').replace('#include <emissivemap_fragment>', `
        vec2 mu = vMirror.xy / vMirror.w; vec3 mc = vec3(0.0);
        for (int i = 0; i < 6; i++) { float a = float(i) * 2.4; mc += textureLod(tMirror, mu + vec2(cos(a), sin(a) * 1.8) * 0.0034 * float(i), 1.4 + float(i) * 0.5).rgb; }
        float fres = 0.06 + 0.3 * pow(1.0 - clamp(normalize(cameraPosition - vAt).y, 0.0, 1.0), 3.0);
        totalEmissiveRadiance += mc / 6.0 * fres;`)
    }
    this.mesh = new Mesh(new PlaneGeometry(80, 80), mat); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.y = y; this.mesh.receiveShadow = true
  }
  size(w: number, h: number) { this.rt.setSize(Math.max(8, w >> 1), Math.max(8, h >> 1)) }
  render(r: WebGLRenderer, s: Scene, c: PerspectiveCamera, at: Vector3) {
    const v = this.cam, f = (p: Vector3) => p.clone().setY(2 * this.y - p.y)
    v.position.copy(f(c.position)); v.up.set(0, -1, 0); v.lookAt(f(at)); v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrix.elements[8] *= -1 /* the mirror flips left and right, so its lens shift flips too */; v.projectionMatrixInverse.copy(v.projectionMatrix).invert()
    this.m.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse)
    const shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.mesh.visible = false
    r.setRenderTarget(this.rt); r.clear(); r.render(s, v); r.setRenderTarget(null); this.mesh.visible = true; r.shadowMap.autoUpdate = shadows
  }
}

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
/** The lens: focus, glow, exposure and grain. The blur and the glow are worked out at half size, which nobody can see, and laid over the full sharp picture. */
export class Lens {
  private a = new WebGLRenderTarget(16, 16, { type: HalfFloatType, samples: 4 }); private b = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false })
  /** Round dots have soft edges of their own, so the portrait alone goes here, without the smoothing hard edges need. */
  private c = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false })
  private bloom = new UnrealBloomPass(new Vector2(16, 16), 0.09, 0.3, 2.3)
  private dof: FullScreenQuad; private out: FullScreenQuad; private d: ShaderMaterial; private o: ShaderMaterial
  constructor(taps: number) {
    this.a.depthTexture = new DepthTexture(16, 16)
    const tex = (t: Texture | null) => ({ value: t }), near = { value: 0.05 }, far = { value: 60 }, focus = { value: 5 }, wide = { value: 0 }, z = tex(this.a.depthTexture)
    const blur = `uniform sampler2D z; uniform float near, far, focus, wide;
      float dist(vec2 u) { float n = texture2D(z, u).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - n * (far - near)); }
      float coc(float d) { return clamp(abs(1.0 - focus / d) * wide - 1.1, 0.0, 26.0); }`
    this.d = new ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader, uniforms: { t: tex(this.a.texture), z, near, far, focus, wide, px: { value: new Vector2() } }, fragmentShader: `
      uniform sampler2D t; uniform vec2 px; varying vec2 vUv; ${blur}
      void main() {
        vec3 sum = texture2D(t, vUv).rgb; float n = 1.0, spill = 0.0;
        /* a hairline highlight is an edge, not a lamp: it is held under the level that glows. The sharp picture keeps it at full strength. */
        if (max(sum.r, max(sum.g, sum.b)) > 2.2) { vec2 o = px * 5.0; vec3 x = min(texture2D(t, vUv + vec2(o.x, 0.0)).rgb, texture2D(t, vUv - vec2(o.x, 0.0)).rgb), y = min(texture2D(t, vUv + vec2(0.0, o.y)).rgb, texture2D(t, vUv - vec2(0.0, o.y)).rgb); sum = min(sum, max(vec3(2.2), min(x, y))); }
        if (wide > 0.01) { float d0 = dist(vUv), c0 = coc(d0); for (int i = 1; i < ${taps}; i++) {
          float k = float(i), r = sqrt(k / ${taps}.0) * 26.0, a = k * 2.39996; vec2 u = vUv + vec2(cos(a), sin(a)) * r * px;
          float d = dist(u), c = coc(d); bool behind = d > d0; if (behind) c = min(c, c0 * 1.4);
          float w = smoothstep(r - 2.0, r + 1.0, c); sum += min(texture2D(t, u).rgb, vec3(9.0)) * w; n += w; if (!behind) spill += w; } }
        gl_FragColor = vec4(min(sum / n, vec3(3.6)), clamp(spill * 3.0 / ${taps}.0, 0.0, 1.0)); /* capped, so a bright edge stays an edge */ }` })
    this.o = new ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader, uniforms: { t: tex(this.a.texture), soft: tex(this.b.texture), glow: tex((this.bloom as unknown as { renderTargetsHorizontal: WebGLRenderTarget[] }).renderTargetsHorizontal[0].texture), lit: { value: 1 }, z, near, far, focus, wide, px: { value: new Vector2() }, time: { value: 0 }, veil: { value: 0 }, low: { value: 0 }, lift: { value: 0.4 }, fade: { value: 0 }, tint: { value: new Color('#070605') }, deep: { value: new Color('#070605') } }, fragmentShader: `
      uniform sampler2D t, soft, glow; uniform vec2 px; uniform float time, veil, low, lift, lit, fade; uniform vec3 deep, tint; varying vec2 vUv; ${blur}
      vec3 film(vec3 x) { x *= 0.82; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 raw(vec2 u) { return min(texture2D(t, u).rgb, vec3(3.6)); }
      float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      void main() {
        vec2 q = vUv - 0.5; vec3 g = lit > 0.5 ? texture2D(glow, vUv).rgb : vec3(0.0), c = film(raw(vUv) + g), n = film(raw(vUv + vec2(0.0, px.y)) + g), s = film(raw(vUv - vec2(0.0, px.y)) + g), e = film(raw(vUv + vec2(px.x, 0.0)) + g), w = film(raw(vUv - vec2(px.x, 0.0)) + g);
        vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w))); c = clamp(c + (c * 4.0 - n - s - e - w) * 0.16, lo, hi);
        /* the half size picture already carries the glow */
        if (lit > 0.5 && wide > 0.01) { vec4 b = texture2D(soft, vUv); c = mix(c, film(b.rgb), max(smoothstep(1.0, 3.0, coc(dist(vUv))), min(1.0, b.a))); }
        c *= 1.0 - dot(q, q) * 0.4;
        float side = veil > 0.0 ? vUv.x : 1.0 - vUv.x; c = mix(c, deep, abs(veil) * (1.0 - smoothstep(0.36, 0.6, side)) * 0.99); c = mix(c, deep, low * max((1.0 - smoothstep(lift - 0.24, lift, vUv.y)) * 0.998, smoothstep(0.88, 1.0, vUv.y) * 0.9));
        c = mix(c, tint, fade); c = pow(c, vec3(1.0 / 2.2)); c += (rnd(vUv) - 0.5) * 0.012; gl_FragColor = vec4(c, 1.0); }` })
    this.dof = new FullScreenQuad(this.d); this.out = new FullScreenQuad(this.o)
  }
  /** Shaders are built for the kind of picture they draw into, so anything that prepares them ahead of time needs this one. */
  get target() { return this.a }
  /** The lit picture can be smaller than the screen; the dots never are, since they are cheap to draw and show it at once. */
  size(w: number, h: number, W: number, H: number) { this.a.setSize(w, h); this.c.setSize(W, H); this.b.setSize(w >> 1, h >> 1); this.bloom.setSize(w >> 1, h >> 1); const k = h / 900; this.d.uniforms.px.value.set(k / w, k / h); }
  /** Draws the lit picture into a few pixels nobody sees. A graphics card puts away what it has not used for a while, and fetching it back takes long enough to notice. */
  warm(r: WebGLRenderer, s: Scene, c: PerspectiveCamera) { const a = this.a; a.scissor.set(0, 0, 4, 4); a.scissorTest = true; r.setRenderTarget(a); r.clear(); r.render(s, c); r.setRenderTarget(null); a.scissor.set(0, 0, a.width, a.height); a.scissorTest = false }
  /** `lit` is false while only the portrait is on screen: nothing glows and nothing is out of focus. */
  render(r: WebGLRenderer, s: Scene, c: PerspectiveCamera, o: { focus: number; wide: number; veil: number; low: number; time: number; lit: boolean; fade?: number; tint?: Color }) {
    const into = o.lit ? this.a : this.c; r.setRenderTarget(into); r.clear(); r.render(s, c)
    const u = this.d.uniforms; u.near.value = c.near; u.far.value = c.far; u.focus.value = o.focus; u.wide.value = o.wide
    if (o.lit) { r.setRenderTarget(this.b); this.dof.render(r); this.bloom.render(r, this.a, this.b, 0, false) }
    const v = this.o.uniforms; v.t.value = into.texture; v.px.value.set(1 / into.width, 1 / into.height); v.lit.value = +o.lit; v.time.value = o.time % 10; v.veil.value = o.veil; v.low.value = o.low; v.fade.value = o.fade ?? 0; if (o.tint) v.tint.value.copy(o.tint); v.lift.value = c.aspect < 0.9 ? 0.5 : 0.36; r.setRenderTarget(null); this.out.render(r)
  }
}
