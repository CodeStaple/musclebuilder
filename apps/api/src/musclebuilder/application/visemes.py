from __future__ import annotations

import re

import pronouncing

from musclebuilder.domain.viseme import VisemeCue, Word

# ARPABET phoneme -> Oculus/Microsoft viseme id (the set Ready Player Me and
# Oculus LipSync expose as `viseme_*` morph targets). Stress digits are stripped
# before lookup. `sil` is the closed-mouth rest pose.
ARPABET_TO_VISEME: dict[str, str] = {
    # Bilabial
    "B": "PP",
    "P": "PP",
    "M": "PP",
    # Labiodental
    "F": "FF",
    "V": "FF",
    # Dental
    "TH": "TH",
    "DH": "TH",
    # Alveolar plosive
    "T": "DD",
    "D": "DD",
    # Velar
    "K": "kk",
    "G": "kk",
    "NG": "kk",
    "HH": "kk",
    # Postalveolar
    "CH": "CH",
    "JH": "CH",
    "SH": "CH",
    "ZH": "CH",
    # Sibilant
    "S": "SS",
    "Z": "SS",
    # Nasal / lateral
    "N": "nn",
    "L": "nn",
    # Rhotic
    "R": "RR",
    "ER": "RR",
    # Open vowels
    "AA": "aa",
    "AE": "aa",
    "AH": "aa",
    "AO": "aa",
    "AW": "aa",
    "AY": "aa",
    # Front mid vowels
    "EH": "E",
    "EY": "E",
    # Close front vowels / glide
    "IH": "I",
    "IY": "I",
    "Y": "I",
    # Rounded back vowels
    "OW": "O",
    "OY": "O",
    # Close back / glide
    "UH": "U",
    "UW": "U",
    "W": "U",
}

_STRESS = re.compile(r"\d+$")
# Rough vowel/consonant heuristic for words missing from the CMU dictionary.
_VOWELS = set("aeiouy")
_LETTER_TO_VISEME: dict[str, str] = {
    "a": "aa",
    "e": "E",
    "i": "I",
    "o": "O",
    "u": "U",
    "y": "I",
    "b": "PP",
    "p": "PP",
    "m": "PP",
    "f": "FF",
    "v": "FF",
    "t": "DD",
    "d": "DD",
    "k": "kk",
    "c": "kk",
    "g": "kk",
    "h": "kk",
    "s": "SS",
    "z": "SS",
    "n": "nn",
    "l": "nn",
    "r": "RR",
    "w": "U",
    "j": "CH",
}


def _phonemes_for(word: str) -> list[str]:
    """ARPABET phonemes for a word (stress stripped). Falls back to a per-letter
    heuristic when the word is not in the CMU dictionary."""
    clean = re.sub(r"[^a-z']", "", word.lower())
    if not clean:
        return []
    pron = pronouncing.phones_for_word(clean)
    if pron:
        return [_STRESS.sub("", p) for p in pron[0].split()]
    # OOV fallback: collapse runs of vowels/consonants into coarse phonemes.
    return [c.upper() if c in _VOWELS else c for c in clean if c.isalpha()]


def _viseme_for(phoneme: str) -> str:
    if phoneme in ARPABET_TO_VISEME:
        return ARPABET_TO_VISEME[phoneme]
    return _LETTER_TO_VISEME.get(phoneme.lower(), "aa")


def words_to_viseme_cues(words: list[Word], gap_threshold: float = 0.12) -> list[VisemeCue]:
    """Convert word-level timings into a viseme timeline.

    Each word's phonemes are spread evenly across its [start, end] span; gaps
    between words longer than `gap_threshold` become `sil` (closed mouth).
    Consecutive identical visemes are merged into a single cue.
    """
    raw: list[VisemeCue] = []
    prev_end = 0.0
    for w in words:
        start = max(w.start, prev_end)
        end = max(w.end, start)
        if start - prev_end > gap_threshold:
            raw.append(VisemeCue(start=prev_end, end=start, viseme="sil"))
        phonemes = _phonemes_for(w.text)
        if not phonemes or end <= start:
            prev_end = end
            continue
        step = (end - start) / len(phonemes)
        for i, ph in enumerate(phonemes):
            raw.append(
                VisemeCue(
                    start=start + i * step,
                    end=start + (i + 1) * step,
                    viseme=_viseme_for(ph),
                )
            )
        prev_end = end

    if not raw:
        return []

    # Merge consecutive identical visemes for a compact timeline.
    merged: list[VisemeCue] = [raw[0]]
    for cue in raw[1:]:
        last = merged[-1]
        if cue.viseme == last.viseme and cue.start - last.end < 1e-3:
            merged[-1] = VisemeCue(start=last.start, end=cue.end, viseme=last.viseme)
        else:
            merged.append(cue)
    return merged
