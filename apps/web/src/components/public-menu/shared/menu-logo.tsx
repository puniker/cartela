import { getImageProps } from "next/image";
import { preload as preloadResource } from "react-dom";

import { cn } from "@/lib/utils";

/**
 * Logo del negocio. Con la página oscura lleva placa blanca (`.pm-logo-plate`, menu-colors.css)
 * para que se vean los logos oscuros. URL pública: optimizada con `getImageProps` de next/image
 * (mismo `src`/`srcSet` 1x/2x que `<Image>`); URL `blob:` (logo nuevo sin guardar en la vista
 * previa), que el optimizador no puede leer: tal cual.
 * El tamaño lo da la plantilla con `className` (alto fijo y `w-auto`).
 *
 * Por qué no `<Image>`: no conocemos la proporción del logo, así que con `h-* w-auto` el ancho
 * pintado casi nunca coincide con `width` y el alto sí (o al revés). `<Image>` lo detecta al cargar
 * y avisa en desarrollo («has either width or height modified, but not the other»), aunque la
 * imagen tenga `width: auto`: compara los números, no el CSS. `width`/`height` solo reservan el
 * hueco hasta que carga (la proporción real la pone el navegador al cargar la imagen).
 */
export function MenuLogo({
  src,
  alt,
  width = 160,
  height = 64,
  preload = false,
  className,
}: {
  src: string;
  alt: string;
  /** Tamaño intrínseco máximo en CSS px (srcset 1x/2x). */
  width?: number;
  height?: number;
  /** Solo si es la imagen principal de la primera pantalla (LCP). */
  preload?: boolean;
  className?: string;
}) {
  const classes = cn("pm-logo-plate shrink-0 object-contain", className);
  if (src.startsWith("blob:")) {
    // eslint-disable-next-line @next/next/no-img-element -- blob: del logo sin guardar (vista previa)
    return <img src={src} alt={alt} width={width} height={height} className={classes} />;
  }

  const { props } = getImageProps({ src, alt, width, height, preload, className: classes });
  // Lo mismo que hace `<Image preload>` en el App Router (`ReactDOM.preload` con el srcset).
  if (preload) preloadResource(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes });
  // Sin `style`: `<Image>` pone `color: transparent` y lo quita si falla la carga (para que se lea
  // el `alt`); sin su estado de cliente, mejor que el `alt` se vea siempre que falle.
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- props de next/image (con `alt`)
  return <img {...props} style={undefined} />;
}
