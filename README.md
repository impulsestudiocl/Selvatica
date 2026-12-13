# Selvática · Eau de Parfum

Landing en español contada con el scroll (GSAP ScrollSmoother en escritorio; en pantallas táctiles, scroll nativo): un frasco 3D acompaña la entrada, el manifiesto y la pirámide olfativa; luego vienen la campaña, la estela, el recorrido en vídeo del frasco, un carrusel horizontal de formatos y la compra. El sitio usa Vite, GSAP (ScrollTrigger, ScrollSmoother y SplitText) y Three.js. Las fotografías y las fuentes se sirven desde el proyecto.

## Frasco 3D del primer acto

`src/bottle.js` carga `public/models/frasco.glb` y `public/env/estudio-selva.hdr`. El GLB es el `BottleRig` de `assets-src/selvatica.blend` exportado en el fotograma 0, sin materiales: los materiales de vidrio, líquido y oro se crean en Three.js según el nombre de cada pieza (`glass`, `liquid`, `cap`, `collar`, `nozzle`, `label`). El líquido refracta el entorno a través de su volumen con absorción de Beer-Lambert (`uAbsorb`), y el tubo del atomizador se añade en código. El HDR es `assets-src/env/bottle_reflect.hdr` reducido a 1024 × 512.

`src/story.js` define las poses del frasco (`POSES`) y los colores del fondo para cada tramo del scroll. Con movimiento reducido no hay cargador, ni frasco 3D, ni animaciones; sin WebGL2 se muestran fotografías en su lugar.

## Ejecutar el sitio

Abre una terminal en la carpeta del proyecto con Node.js 22.12 o una versión posterior compatible con Vite.

```sh
npm ci
npm run dev
```

Abre la dirección local que indique Vite. Para compilar la versión de producción, ejecuta `npm run build`. GitHub Pages usa el nombre del repositorio como ruta base desde el flujo existente en `.github/workflows/pages.yml`.

El selector mantiene los formatos de 50 y 100 ml con sus precios en CLP. El carrito es una demostración y no procesa pagos. La galería también muestra el frasco de 30 ml.

## Recorrido del frasco

La web usa `public/selvatica.mp4` y busca los fotogramas según la posición del scroll. El vídeo empaqueta el color arriba y la máscara abajo. Three.js compone el frasco y las partículas dentro del recuadro 16:9. `src/choreo.js` sincroniza la cámara de las partículas con la del render de Blender.

El vídeo se carga al acercarse a la sección del frasco. Con movimiento reducido, sin WebGL2 o si falla el vídeo, se muestran las tres vistas fijas de `public/img/frasco-*.webp`. El botón de movimiento permite alternar entre imágenes y animación en navegadores compatibles.

## Regenerar el vídeo desde Blender

El ZIP incluye los modelos GLB y las secuencias de color y máscara de los fotogramas 0000 a 0299. El `.blend` original y su escena editable se guardan aparte.

- Color a 1920 × 1080 y 30 fps en `assets-src/frames2/f_0000.webp` a `f_0299.webp`.
- Máscara sincronizada con alfa en `assets-src/mask2/m_0000.png` a `m_0299.png`.
- Con FFmpeg en el PATH, ejecuta `npm run video` para regenerar `public/selvatica.mp4`. Si cambias la animación, revisa los hitos de `src/immersive.js` y las tablas de cámara de `src/choreo.js`.
- Sustituye también las tres vistas estáticas si cambia el modelo o su acabado.
