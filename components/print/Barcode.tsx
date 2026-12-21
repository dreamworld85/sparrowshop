/**
 * Code 128 (set B) barcode as an SVG: the format courier scanners and
 * Shiprocket / Delhivery labels use. Works for letters, digits and - / .
 */

/** Bar/space widths for symbol values 0–106 (106 = stop, 13 modules) */
export const CODE128 = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
const START_B = 104;
const STOP = 106;

/** Symbol values for the text (start B, data, checksum, stop). Characters outside ASCII 32–126 are dropped. */
export function code128Values(text: string) {
  const data = [...text].map((ch) => ch.charCodeAt(0) - 32).filter((v) => v >= 0 && v <= 94);
  const check = data.reduce((sum, v, i) => sum + v * (i + 1), START_B) % 103;
  return [START_B, ...data, check, STOP];
}

/** Module widths: bar, space, bar, space… (plus the 2-module final bar of the stop symbol) */
export function code128Modules(text: string) {
  return code128Values(text).flatMap((v) => [...CODE128[v]].map(Number));
}

export default function Barcode({ value, height = 60, module = 2, showText = true }: { value: string; height?: number; module?: number; showText?: boolean }) {
  const widths = code128Modules(value);
  const quiet = 10; // blank margin each side, in modules
  const total = widths.reduce((a, b) => a + b, 0) + quiet * 2;
  let x = quiet;
  const bars: { x: number; w: number }[] = [];
  widths.forEach((w, i) => {
    if (i % 2 === 0) bars.push({ x, w });
    x += w;
  });
  return (
    <svg
      viewBox={`0 0 ${total} ${height + (showText ? 16 : 0)}`}
      width={total * module}
      height={height + (showText ? 16 : 0)}
      style={{ maxWidth: "100%", height: "auto" }}
      role="img"
      aria-label={`Barcode ${value}`}
      shapeRendering="crispEdges"
    >
      <rect width={total} height={height + (showText ? 16 : 0)} fill="#fff" />
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={height} fill="#000" />
      ))}
      {showText && (
        <text x={total / 2} y={height + 13} textAnchor="middle" fontFamily="monospace" fontSize={12} fill="#000">
          {value}
        </text>
      )}
    </svg>
  );
}
