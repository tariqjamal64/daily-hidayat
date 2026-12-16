// Text normalisation helpers used ONLY for matching/verification — never for the text shown to users.
const DIAC = /[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏﻿]/g;

export function arSkeleton(s) {
  return s
    .replace(DIAC, '')
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ -> ا
    .replace(/ى/g, 'ي') // ى -> ي
    .replace(/ی/g, 'ي') // ی -> ي
    .replace(/ة/g, 'ه') // ة -> ه
    .replace(/ک/g, 'ك') // ک -> ك
    .replace(/[ؤ]/g, 'و') // ؤ -> و
    .replace(/[ئ]/g, 'ي') // ئ -> ي
    .replace(/[^ء-ي ]/g, '')
    .replace(/ء/g, '') // standalone hamza
    .replace(/\s+/g, ' ')
    .trim();
}

export function urKey(s) {
  return s
    .replace(DIAC, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/[يىیے]/g, 'ی') // ي ى ی ے -> ی
    .replace(/ك/g, 'ک')
    .replace(/[هہۃةھ]/g, 'ہ') // ه ہ ۃ ة ھ -> ہ
    .replace(/[^؀-ۿ]/g, '') // drop spaces, punctuation, latin, digits
    .trim();
}

/** Remove only invisible directional marks / BOM from display text. */
export function cleanDisplay(s) {
  return s.replace(/[‎‏﻿]/g, '').replace(/[ \t]+/g, ' ').trim();
}
