# Selvática · Eau de Parfum

Landing en español contada con el scroll (GSAP ScrollSmoother en escritorio; en pantallas táctiles, scroll nativo): un frasco renderizado en Cycles acompaña la entrada, el manifiesto y la pirámide olfativa; luego vienen la campaña, la estela, el recorrido en vídeo del frasco, un carrusel horizontal de formatos y la compra. El sitio usa Vite, GSAP (ScrollTrigger, ScrollSmoother y SplitText) y Three.js. Las fotografías y las fuentes se sirven desde el proyecto.

## Frasco del primer acto

El frasco que acompaña la entrada está renderizado en Cycles, no en tiempo real: `public/frasco/body_00.webp` a `body_47.webp` (cuerpo) y `cap_00.webp` a `cap_47.webp` (tapa), un giro completo en 48 ángulos con fondo transparente. `src/bottle.js` elige el ángulo según la pose del scroll, mezcla los dos más cercanos y sube la tapa como capa aparte.

Para regenerarlos, con Blender 5.3 y FFmpeg en el PATH:

```sh
blender -b assets-src/selvatica.blend -P assets-src/render/turn.py -- <carpeta> body 0 47
blender -b assets-src/selvatica.blend -P assets-src/render/turn.py -- <carpeta> cap 0 47
```

Luego convierte cada PNG a WebP con alfa (por ejemplo `ffmpeg -i body_00.png -c:v libwebp -quality 82 body_00.webp`) y cópialos a `public/frasco/`.

`src/story.js` define las poses del frasco (`POSES`) y los colores del fondo para cada tramo del scroll. Con movimiento reducido no hay cargador, ni frasco animado, ni animaciones; se muestran fotografías en su lugar.

## Ejecutar el sitio

Abre una terminal en la carpeta del proyecto con Node.js 22.12 o una versión posterior compatible con Vite.

```sh
npm ci
npm run dev
```

Abre la dirección local que indique Vite. Para compilar la versión de producción, ejecuta `npm run build`. GitHub Pages usa el nombre del repositorio como ruta base desde el flujo existente en `.github/workflows/pages.yml`.

El selector mantiene los formatos de 50 y 100 ml con sus precios en CLP. El carrito es una demostración y no procesa pagos. La galería también muestra el frasco de 30 ml.

## Segundo frasco ("Selvática de cerca")

Usa los mismos 48 ángulos de `public/frasco/` que el primer acto, con su propia pose (`SPRAY_POSES` en `src/story.js`). El canvas `#bottle-spray` se fija mientras pasan los tres capítulos: el scroll trae el frasco desde abajo, lo gira, le quita la tapa y lo hace rociar. El aerosol son partículas en el mismo canvas (`spray()` en `src/bottle.js`) que salen de la boquilla; `pose.spray` da la intensidad y `pose.dir` el lado.

Con movimiento reducido o si el frasco animado no carga, se muestran las tres vistas fijas de `public/img/frasco-*.webp`.
