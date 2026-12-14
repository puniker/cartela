/**
 * Rutas de «Ver como cliente» (diseño X8rrzK): la carta real a pantalla completa, fuera del
 * panel. Solo constantes: lo importan componentes de cliente (enlaces del panel) sin arrastrar
 * nada más.
 *
 * `/vista-previa/cliente` es la página (barra del panel + teléfono) y dentro carga en un iframe
 * `/vista-previa?modo=cliente`, el mismo host de la vista previa de Diseño sin la carta de
 * ejemplo. El idioma de la barra llega al iframe con el protocolo de la vista previa
 * (lib/design/preview-protocol.ts) junto con el diseño GUARDADO (`savedDesignDraft`, draft.ts),
 * así que la carta se ve exactamente como la publicada.
 */

/** Página «Ver como cliente» (protegida en proxy.ts como todo `/vista-previa`). */
export const CUSTOMER_PREVIEW_PATH = "/vista-previa/cliente";

/** Valor de `?modo=` de `/vista-previa` para el iframe de «Ver como cliente». */
export const CUSTOMER_PREVIEW_MODE = "cliente";

/** `src` del iframe de «Ver como cliente». */
export const CUSTOMER_PREVIEW_FRAME_SRC = `/vista-previa?modo=${CUSTOMER_PREVIEW_MODE}`;
