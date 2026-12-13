# Selvática — landing de perfume

Vite + GSAP ScrollTrigger + Lenis + Three.js. Página editorial controlada por scroll:
campaña con fotos (portada, la fórmula, la estela) → el frasco 3D como cierre
(órbita, elevación, destape y atomizador) → compra.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
```

## El frasco 3D

No se renderiza en tiempo real: son 300 cuadros de Cycles (`assets-src/frames2`) más la máscara
del frasco (`assets-src/mask2`, EEVEE) empaquetados en un solo video, `public/selvatica.mp4`
(color arriba, máscara abajo, todos los cuadros clave). El scroll elige el cuadro y funde entre
dos `<video>`; el frasco recortado se dibuja en un canvas encima del texto, así pasa por delante
de los titulares. La cámara de Blender está replicada en `src/choreo.js` para el polvo flotante.

Regenerar el video tras un render nuevo:

```
npm run video    # necesita ffmpeg
```

La escena de Blender (`assets-src/selvatica.blend`, escenas "Scene" y "Mask") no está en el
repositorio porque pesa más de 100 MB.

## Accesibilidad y fallback

- Todo el texto, la navegación y el formulario son HTML real; las fotos tienen texto alternativo
  y el 3D es `aria-hidden`.
- Sin WebGL2 o con `prefers-reduced-motion`: versión estática (Three.js no se descarga).
- Botón "Versión estática / inmersiva" en la cabecera; la elección se guarda en `localStorage`.
- Si el GPU pierde el contexto, cae a la versión estática.
