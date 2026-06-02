from __future__ import annotations

from musclebuilder.application.visemes import words_to_viseme_cues
from musclebuilder.domain.viseme import Word


def test_empty_words_returns_no_cues():
    assert words_to_viseme_cues([]) == []


def test_cues_cover_word_span_and_are_ordered():
    words = [Word(text="hello", start=0.0, end=0.5)]
    cues = words_to_viseme_cues(words)
    assert cues, "expected at least one viseme cue"
    assert cues[0].start == 0.0
    assert abs(cues[-1].end - 0.5) < 1e-6
    # Strictly non-overlapping, increasing timeline.
    for a, b in zip(cues, cues[1:]):
        assert a.end <= b.start + 1e-6
        assert a.start < a.end


def test_known_word_maps_to_expected_visemes():
    # "hello" -> HH AH L OW -> kk aa nn O (CMU dict)
    cues = words_to_viseme_cues([Word(text="hello", start=0.0, end=0.4)])
    assert [c.viseme for c in cues] == ["kk", "aa", "nn", "O"]


def test_gap_between_words_inserts_silence():
    words = [
        Word(text="hi", start=0.0, end=0.2),
        Word(text="there", start=0.6, end=1.0),
    ]
    cues = words_to_viseme_cues(words)
    assert any(c.viseme == "sil" for c in cues)


def test_oov_word_still_produces_cues():
    cues = words_to_viseme_cues([Word(text="zzxq", start=0.0, end=0.3)])
    assert cues
    assert all(c.start < c.end for c in cues)


def test_consecutive_identical_visemes_merge():
    # repeated bilabials should collapse rather than emit many tiny cues
    cues = words_to_viseme_cues([Word(text="mom", start=0.0, end=0.3)])
    for a, b in zip(cues, cues[1:]):
        assert not (a.viseme == b.viseme and abs(a.end - b.start) < 1e-3)
