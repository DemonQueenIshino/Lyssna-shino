const RTL_LETTER =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}\p{Script=Hanifi_Rohingya}\p{Script=Yezidi}]/gu;
const LETTER = /\p{L}/gu;

/** Reading direction from the text's script. Counted rather than taken from
 *  the first letter, so a Persian line opening on an English word still
 *  reads right to left. */
export function textDirection(text: string): "rtl" | "ltr" {
  const rtl = text.match(RTL_LETTER)?.length ?? 0;
  if (!rtl) return "ltr";
  const letters = text.match(LETTER)?.length ?? 0;
  return rtl * 2 >= letters ? "rtl" : "ltr";
}
