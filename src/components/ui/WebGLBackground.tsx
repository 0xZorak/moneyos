"use client";

import React, { useEffect, useRef, useState } from "react";

const VERTEX_SHADER_SOURCE = `
  attribute vec2 position;
  varying vec2 v_uv;
  void main() {
    v_uv = position * 0.5 + 0.5;
    // Flip Y for WebGL texture coordinate system mapping
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;

  uniform float u_time;
  uniform vec2 u_mouse;
  uniform vec2 u_resolution;
  varying vec2 v_uv;

  float noise(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
  }

  float smoothNoise(vec2 st) {
      vec2 ipos = floor(st);
      vec2 fpos = fract(st);
      fpos = fpos * fpos * (3.0 - 2.0 * fpos);
      float bl = noise(ipos);
      float br = noise(ipos + vec2(1.0, 0.0));
      float tl = noise(ipos + vec2(0.0, 1.0));
      float tr = noise(ipos + vec2(1.0, 1.0));
      float b = mix(bl, br, fpos.x);
      float t = mix(tl, tr, fpos.x);
      return mix(b, t, fpos.y);
  }

  void main() {
      vec2 uv = v_uv;
      float aspect = u_resolution.x / u_resolution.y;
      vec2 normalizedUV = vec2(uv.x * aspect, uv.y);
      vec2 normalizedMouse = vec2(u_mouse.x * aspect, u_mouse.y);

      // Subtle ripple distortion near mouse — purely visual shimmer
      float dist = length(normalizedUV - normalizedMouse);
      float ripple = sin(dist * 28.0 - u_time * 3.5) * 0.018 * smoothstep(0.55, 0.0, dist);

      // Soft glow spot on the page following the cursor
      float glow = smoothstep(0.35, 0.0, dist);
      float pulse = 0.5 + 0.5 * sin(u_time * 1.8);
      // Mint-green tinted glow, very translucent
      vec4 glowColor = vec4(0.09, 0.42, 0.31, 0.07 + 0.04 * pulse) * glow;

      // Ambient floating shimmer across the whole canvas
      vec2 noiseCoord = normalizedUV * 4.0 + u_time * 0.08;
      float shimmer = smoothNoise(noiseCoord) * 0.025;
      vec4 shimmerColor = vec4(0.09, 0.42, 0.31, shimmer * 0.4);

      // Blend everything — keep it nearly transparent
      gl_FragColor = glowColor + shimmerColor + vec4(0.0, 0.0, 0.0, ripple * 0.3);
  }
`;

export function WebGLBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglSupported, setWebglSupported] = useState(true);

  // Mouse tracking with interpolation
  const mouseRef = useRef({ x: 0.5, y: 0.5 });
  const targetMouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false }) || canvas.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: false }) as WebGLRenderingContext | null;
    if (!gl) {
      setWebglSupported(false);
      return;
    }

    // Helper: Compile shader
    const compileShader = (source: string, type: number): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Shader compile error:", gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    // Compile and link program
    const vertexShader = compileShader(VERTEX_SHADER_SOURCE, gl.VERTEX_SHADER);
    const fragmentShader = compileShader(FRAGMENT_SHADER_SOURCE, gl.FRAGMENT_SHADER);
    if (!vertexShader || !fragmentShader) {
      setWebglSupported(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(program));
      setWebglSupported(false);
      return;
    }

    gl.useProgram(program);

    // Geometry: Fullscreen quad
    const vertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
      -1,  1,
       1, -1,
       1,  1,
    ]);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    const positionLoc = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    // Uniform Locations
    const uTimeLoc = gl.getUniformLocation(program, "u_time");
    const uMouseLoc = gl.getUniformLocation(program, "u_mouse");
    const uResolutionLoc = gl.getUniformLocation(program, "u_resolution");

    // Resize Handler
    const resizeCanvas = () => {
      const displayWidth = window.innerWidth;
      const displayHeight = window.innerHeight;

      if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
    };
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    // Mouse Move Handler
    const handleMouseMove = (e: MouseEvent) => {
      targetMouseRef.current.x = e.clientX / window.innerWidth;
      targetMouseRef.current.y = 1.0 - (e.clientY / window.innerHeight);
    };
    window.addEventListener("mousemove", handleMouseMove);

    // Render Loop
    let animationFrameId: number;
    const startTime = performance.now();

    const render = () => {
      mouseRef.current.x += (targetMouseRef.current.x - mouseRef.current.x) * 0.08;
      mouseRef.current.y += (targetMouseRef.current.y - mouseRef.current.y) * 0.08;

      const elapsedSeconds = (performance.now() - startTime) / 1000.0;

      // Enable alpha blending so background shows through
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0.0, 0.0, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);

      gl.uniform1f(uTimeLoc, elapsedSeconds);
      gl.uniform2f(uMouseLoc, mouseRef.current.x, mouseRef.current.y);
      gl.uniform2f(uResolutionLoc, canvas.width, canvas.height);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    // Cleanup
    return () => {
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(animationFrameId);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  if (!webglSupported) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-10 h-full w-full pointer-events-none block"
      style={{ mixBlendMode: "screen" }}
    />
  );
}
