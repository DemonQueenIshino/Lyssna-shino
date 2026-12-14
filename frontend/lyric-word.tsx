import { memo, type CSSProperties } from "react";
import { isEmphasis, type AnimatedWord } from "./lyric-motion";
import { wordVoiceRgb } from "./voice-colors";
import { joinsLetters } from "./text-direction";

/** Shared static text; LyricAnimator drives its syllables and held letters. */
export const LyricWord = memo(function LyricWord({
  words,
  offset = 0,
  total = words.length,
  voiceRgbs,
}: {
  words: AnimatedWord[];
  /** Where these syllables sit in a word split over several boxes. */
  offset?: number;
  total?: number;
  voiceRgbs?: readonly string[];
}) {
  const whitespace = words[0]?.text.match(/^\s+/u)?.[0] ?? "";
  // Cursive letters only join inside one run of text, so the whole word
  // moves as one box while each syllable still paints its own fill.
  const cursive = words.some((word) => joinsLetters(word.text));
  return (
    <span className="lyric-word-group">
      {whitespace}
      <span className="lyric-word" data-joined-script={cursive || undefined}>
        {words.map((word, part) => {
          const text =
            part === 0 ? word.text.slice(whitespace.length) : word.text;
          const emphasis = !cursive && isEmphasis(word, text);
          // Split syllables scale away from their joints so no seam opens.
          const at = offset + part;
          const joined =
            total === 1
              ? ""
              : at === 0
                ? "joined-start"
                : at === total - 1
                  ? "joined-end"
                  : "joined-middle";
          const voiceRgb = wordVoiceRgb(word, voiceRgbs);
          return (
            <span
              key={part}
              className={`lyric-syllable ${emphasis ? "emphasis" : ""} ${joined}${word.sung_by ? ` sung-${word.sung_by}` : ""}`}
              style={
                voiceRgb ? ({ "--voice-rgb": voiceRgb } as CSSProperties) : undefined
              }
              data-start={word.start_ms}
              data-end={word.end_ms}
              data-letter-offset={word.letterOffset}
              data-letter-count={word.letterCount}
            >
              {emphasis ? (
                Array.from(text).map((letter, index) => (
                  <span key={index} className="lyric-letter">
                    <span className="lyric-paint">{letter}</span>
                  </span>
                ))
              ) : (
                <span className="lyric-paint">{text}</span>
              )}
            </span>
          );
        })}
      </span>
    </span>
  );
});
