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
  gl.uniform1i(loc('image'), 0)
  gl.uniform1i(loc('lut'), 1)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  // isi awal 1 piksel agar sampler 3D selalu valid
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
        'mono', 'grain', 'vignette', 'intensity']) {
        gl.uniform1f(loc(key), s[key])
      }
      gl.uniform3fv(loc('shadow'), s.shadow)
      gl.uniform3fv(loc('highlight'), s.highlight)
      gl.uniform3fv(loc('mixer'), s.mix)
      gl.uniform1f(loc('lutSize'), lutSize)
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
