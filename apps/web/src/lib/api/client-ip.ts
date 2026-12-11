/** Solo caracteres de una IPv4/IPv6: evita reenviar basura en la cabecera `X-Client-IP`. */
const IP_PATTERN = /^[0-9A-Fa-f:.]{2,45}$/;

/**
 * IP del visitante según las cabeceras del proxy de Vercel (`x-forwarded-for`, primer valor,
 * o `x-real-ip`). `null` si no hay o no tiene forma de IP. La API solo la usa para el rate
 * limit y solo si la petición trae una `X-Internal-Key` válida.
 */
export function clientIpFrom(headerList: Pick<Headers, "get">): string | null {
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = forwarded || headerList.get("x-real-ip")?.trim() || "";
  return IP_PATTERN.test(candidate) ? candidate : null;
}
