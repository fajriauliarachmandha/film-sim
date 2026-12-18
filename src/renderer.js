import { curveTable } from './lib/curve.js'

const VERTEX = `#version 300 es
in vec2 p;
out vec2 uv;
void main() {
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 uv;
out vec4 color;

uniform sampler2D image;
uniform sampler3D lut;
uniform float lutSize, useLut;
uniform float exposure, contrast, saturation, temp, tint, fade, mono, grain, vignette, intensity;
uniform vec3 shadow, highlight, mixer;
uniform vec2 grainScale;
uniform float halation, leak, lod, aspect, leakSize;
uniform vec2 leakPos;
uniform vec3 leakColor;
uniform sampler2D curve;
uniform vec3 hsl[8];

vec3 toHsv(vec3 c) {
  vec4 p = mix(vec4(c.bg, -1.0, 2.0 / 3.0), vec4(c.gb, 0.0, -1.0 / 3.0), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}

vec3 toRgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

// atur hue/saturasi/terang hanya pada rentang warna tertentu
vec3 applyHsl(vec3 c) {
  float centers[9] = float[9](0.0, 30.0, 60.0, 120.0, 180.0, 240.0, 275.0, 320.0, 360.0);
  vec3 v = toHsv(c);
  float h = v.x * 360.0;
  vec3 adj = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (h >= centers[i] && h < centers[i + 1]) {
      float t = (h - centers[i]) / (centers[i + 1] - centers[i]);
      adj = mix(hsl[i], hsl[(i + 1) % 8], t);
    }
  }
  adj *= min(1.0, v.y * 4.0); // abu-abu tidak ikut berubah
  v.x = fract(v.x + adj.x / 12.0);
  v.y = clamp(v.y * (1.0 + adj.y), 0.0, 1.0);
  return clamp(toRgb(v) + adj.z * 0.25, 0.0, 1.0);
}

float toneAt(float x) {
  return texture(curve, vec2(x * (255.0 / 256.0) + 0.5 / 256.0, 0.5)).r;
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec3 original = texture(image, uv).rgb;
  vec3 c = original * pow(2.0, exposure);

  c *= vec3(1.0 + temp * 0.2, 1.0 - tint * 0.15, 1.0 - temp * 0.2);
  c = clamp(c, 0.0, 1.0);

  // kontras: kurva S (positif) atau diratakan (negatif)
  vec3 curve = c * c * (3.0 - 2.0 * c);
  c = contrast >= 0.0 ? mix(c, curve, contrast) : mix(c, vec3(0.5), -contrast * 0.5);

  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(luma), c, saturation);
  c = mix(c, vec3(dot(c, mixer)), mono);

  // warna terpisah untuk area gelap dan terang
  c += shadow * (1.0 - smoothstep(0.0, 0.6, luma));
  c += highlight * smoothstep(0.4, 1.0, luma);
  c = fade + c * (1.0 - fade);
  c = clamp(c, 0.0, 1.0);

  if (useLut > 0.5) {
    c = texture(lut, c * ((lutSize - 1.0) / lutSize) + 0.5 / lutSize).rgb;
  }

  c = mix(original, c, intensity);
  c = applyHsl(clamp(c, 0.0, 1.0));
  c = vec3(toneAt(c.r), toneAt(c.g), toneAt(c.b));

  // halation: pendar jingga di sekitar area sangat terang
  if (halation > 0.0) {
    float glow = 0.0;
    vec2 radius = vec2(0.018 / aspect, 0.018) * max(1.0, aspect);
    for (int i = 0; i < 24; i++) {
      float a = float(i) * 2.39996;
      vec2 offset = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 24.0) * radius;
      float l = dot(textureLod(image, uv + offset, lod).rgb, vec3(0.2126, 0.7152, 0.0722));
      glow += smoothstep(0.65, 1.0, l);
    }
    c = 1.0 - (1.0 - c) * (1.0 - clamp(vec3(1.0, 0.32, 0.08) * (glow / 24.0) * halation, 0.0, 1.0));
  }

  // light leak: bocoran cahaya dari tepi
  if (leak > 0.0) {
    // bocoran utama di posisi pilihan, ditambah bocoran tipis dengan warna bergeser di sisi seberang
    vec2 d = (uv - leakPos) * vec2(1.0, 1.0 / max(aspect, 0.4)) * vec2(1.4, 1.0);
    vec3 light = leakColor * (1.0 - smoothstep(0.0, leakSize, length(d)))
      + leakColor.gbr * 0.55 * (1.0 - smoothstep(0.0, leakSize * 0.7, length(uv - (vec2(1.0) - leakPos))));
    c = 1.0 - (1.0 - c) * (1.0 - clamp(light * leak, 0.0, 1.0));
  }

  float noise = hash(floor(uv * grainScale)) - 0.5;
  float midtone = 1.0 - abs(dot(c, vec3(0.333)) - 0.5);
  c += noise * grain * 0.18 * midtone;

  float d = distance(uv, vec2(0.5));
  c *= 1.0 - vignette * smoothstep(0.3, 0.75, d);

  color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader))
  }
  return shader
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true })
  if (!gl) throw new Error('Browser ini tidak mendukung WebGL2.')

  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  gl.useProgram(program)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const loc = (name) => gl.getUniformLocation(program, name)

  function createTexture(unit, target) {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(target, texture)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (target === gl.TEXTURE_3D) gl.texParameteri(target, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
    return texture
  }

  createTexture(0, gl.TEXTURE_2D)
  createTexture(1, gl.TEXTURE_3D)
  createTexture(2, gl.TEXTURE_2D)
  gl.uniform1i(loc('curve'), 2)
  gl.activeTexture(gl.TEXTURE0)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.uniform1i(loc('image'), 0)
  gl.uniform1i(loc('lut'), 1)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  // isi awal 1 piksel agar sampler 3D selalu valid
  gl.activeTexture(gl.TEXTURE1)
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, 1, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3))

  let lutSize = 0

  return {
    setImage(bitmap, maxSide = Infinity) {
      const limit = Math.min(maxSide, gl.getParameter(gl.MAX_TEXTURE_SIZE))
      const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)

      let source = bitmap
      if (scale < 1) {
        source = document.createElement('canvas')
        source.width = canvas.width
        source.height = canvas.height
        source.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      }
      gl.activeTexture(gl.TEXTURE0)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
    },

    setLut(cube) {
      lutSize = cube ? cube.size : 0
      if (!cube) return
      gl.activeTexture(gl.TEXTURE1)
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, cube.size, cube.size, cube.size, 0,
        gl.RGB, gl.UNSIGNED_BYTE, cube.data)
    },

    render(s) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      for (const key of ['exposure', 'contrast', 'saturation', 'temp', 'tint', 'fade',
        'mono', 'grain', 'vignette', 'intensity', 'halation', 'leak']) {
        gl.uniform1f(loc(key), s[key])
      }
      gl.uniform3fv(loc('shadow'), s.shadow)
      gl.uniform3fv(loc('highlight'), s.highlight)
      gl.uniform3fv(loc('mixer'), s.mix)
      gl.uniform1f(loc('lutSize'), lutSize)
      gl.uniform2f(loc('leakPos'), s.leakX, s.leakY)
      gl.uniform1f(loc('leakSize'), s.leakSize)
      gl.uniform3fv(loc('leakColor'), s.leakColor)
      gl.uniform3fv(loc('hsl'), s.hsl.flat())
      gl.uniform1f(loc('aspect'), canvas.width / canvas.height)
      gl.uniform1f(loc('lod'), Math.max(0, Math.log2(Math.max(canvas.width, canvas.height) / 250)))
      gl.activeTexture(gl.TEXTURE2)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE,
        Uint8Array.from(curveTable(s.curve), (v) => Math.round(v * 255)))
      gl.uniform1f(loc('useLut'), lutSize ? 1 : 0)
      // ukuran grain relatif terhadap foto, jadi preview = hasil unduhan
      const k = 1800 / Math.max(canvas.width, canvas.height)
      gl.uniform2f(loc('grainScale'), canvas.width * k, canvas.height * k)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },

    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
