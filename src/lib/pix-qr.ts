import "server-only";
import { encode } from "uqr";

/**
 * QR code do Pix em um caminho só de SVG (sem imagem, sem serviço de fora): uma linha por sequência de quadradinhos
 * escuros. A tela desenha em qualquer tamanho sem perder nitidez. `border: 0`: a margem branca é da tela.
 */
export function qrPath(text: string): { size: number; d: string } {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  let d = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!data[y][x]) continue;
      let n = 1;
      while (x + n < size && data[y][x + n]) n++;
      d += `M${x} ${y}h${n}v1h-${n}z`;
      x += n;
    }
  }
  return { size, d };
}
