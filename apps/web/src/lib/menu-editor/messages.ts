/** Mensajes comunes del editor de carta (§7.4, §7.9). */
export const SAVE_FAILED = "No se ha podido guardar. Revisa la conexión e inténtalo otra vez.";

/** Avisos de `/panel/carta?aviso=` tras guardar en las pantallas de edición. */
export const MENU_NOTICES: Record<string, string> = {
  "plato-creado": "Plato creado. Ya aparece en la carta.",
  "plato-guardado": "Cambios del plato guardados.",
  "plato-borrado": "Plato borrado.",
  "categoria-creada": "Categoría creada. Ya puedes añadirle platos.",
  "categoria-guardada": "Cambios de la categoría guardados.",
  "categoria-borrada": "Categoría borrada.",
};
