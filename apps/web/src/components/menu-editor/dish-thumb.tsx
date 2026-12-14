import Image from "next/image";

import { getDishImageUrl } from "@/lib/api/files";
import { cn } from "@/lib/utils";

/**
 * Miniatura cuadrada de un plato (decorativa: el nombre va al lado). Sin foto, un cuadrado en
 * `muted` («Sin foto» del diseño). `size`: px de la imagen pedida (el tamaño visible lo dan las
 * clases, `size-12` por defecto); agotado, más apagada.
 */
export function DishThumb({
  imagePath,
  size = 48,
  dimmed = false,
  className,
}: {
  imagePath: string | null;
  size?: number;
  dimmed?: boolean;
  className?: string;
}) {
  const url = getDishImageUrl(imagePath);
  if (!url) {
    return <span aria-hidden="true" className={cn("block size-12 shrink-0 rounded-[10px] bg-muted", className)} />;
  }
  return (
    <Image
      src={url}
      alt=""
      width={size}
      height={size}
      sizes={`${size}px`}
      className={cn("size-12 shrink-0 rounded-[10px] bg-muted object-cover", dimmed && "opacity-60", className)}
    />
  );
}
