/**
 * Curated demo videos for exercises.
 * Format: `youtube` is a YouTube video ID. Unknown exercises fall back to
 * a YouTube search embed using the exercise name + " form".
 */
export type ExerciseMedia = {
  youtubeId?: string;
  source?: string;
};

const MEDIA: Record<string, ExerciseMedia> = {
  barbell_bench_press: { youtubeId: "rT7DgCr-3pg", source: "Athlean-X" },
  incline_barbell_press: { youtubeId: "DbFgADa2PL8", source: "Jeff Nippard" },
  dumbbell_bench_press: { youtubeId: "QsYre__-aro", source: "ScottHermanFitness" },
  incline_dumbbell_press: { youtubeId: "8iPEnn-ltC8", source: "ScottHermanFitness" },
  barbell_back_squat: { youtubeId: "ultWZbUMPL8", source: "Squat University" },
  back_squat: { youtubeId: "ultWZbUMPL8", source: "Squat University" },
  front_squat: { youtubeId: "tlfahNdNPPI", source: "Squat University" },
  deadlift: { youtubeId: "1ZXobu7JvvE", source: "Alan Thrall" },
  conventional_deadlift: { youtubeId: "1ZXobu7JvvE", source: "Alan Thrall" },
  romanian_deadlift: { youtubeId: "JCXUYuzwNrM", source: "Jeff Nippard" },
  overhead_press: { youtubeId: "2yjwXTZQDDI", source: "Alan Thrall" },
  barbell_row: { youtubeId: "9efgcAjQe7E", source: "Jeff Nippard" },
  pendlay_row: { youtubeId: "5Pj-IGEvVAk", source: "PJF Performance" },
  lat_pulldown: { youtubeId: "CAwf7n6Luuc", source: "ScottHermanFitness" },
  pull_up: { youtubeId: "eGo4IYlbE5g", source: "Calisthenicmovement" },
  chin_up: { youtubeId: "0oeIB6wi3es", source: "Calisthenicmovement" },
  dip: { youtubeId: "2z8JmcrW-As", source: "Calisthenicmovement" },
  leg_press: { youtubeId: "IZxyjW7MPJQ", source: "Jeff Nippard" },
  leg_extension: { youtubeId: "YyvSfVjQeL0", source: "ScottHermanFitness" },
  leg_curl: { youtubeId: "1Tq3QdYUuHs", source: "ScottHermanFitness" },
  hip_thrust: { youtubeId: "LM8XHLYJoYs", source: "Bret Contreras" },
  calf_raise: { youtubeId: "gwLzBJYoWlI", source: "ScottHermanFitness" },
  lateral_raise: { youtubeId: "3VcKaXpzqRo", source: "Jeff Nippard" },
  rear_delt_fly: { youtubeId: "EA7u4Q_8HQ0", source: "Jeff Nippard" },
  face_pull: { youtubeId: "rep-qVOkqgk", source: "Athlean-X" },
  barbell_curl: { youtubeId: "kwG2ipFRgfo", source: "Jeff Nippard" },
  dumbbell_curl: { youtubeId: "ykJmrZ5v0Oo", source: "ScottHermanFitness" },
  hammer_curl: { youtubeId: "TwD-YGVP4Bk", source: "Jeff Nippard" },
  triceps_pushdown: { youtubeId: "2-LAMcpzODU", source: "ScottHermanFitness" },
  skull_crusher: { youtubeId: "d_KZxkY_0cM", source: "Jeff Nippard" },
  push_up: { youtubeId: "IODxDxX7oi4", source: "Calisthenicmovement" },
  plank: { youtubeId: "ASdvN_XEl_c", source: "Calisthenicmovement" },
  hanging_leg_raise: { youtubeId: "Pr1ieGZ5atk", source: "Calisthenicmovement" },
  ab_crunch: { youtubeId: "Xyd_fa5zoEU", source: "Jeff Cavaliere" },
  cable_fly: { youtubeId: "Iwe6AmxVf7o", source: "ScottHermanFitness" },
  pec_deck: { youtubeId: "Z57CtFmRMxA", source: "ScottHermanFitness" },
  seated_row: { youtubeId: "GZbfZ033f74", source: "ScottHermanFitness" },
  shoulder_press: { youtubeId: "qEwKCR5JCog", source: "ScottHermanFitness" },
};

export function getExerciseMedia(exerciseId: string): ExerciseMedia | undefined {
  return MEDIA[exerciseId];
}

export function buildVideoEmbedUrl(exerciseId: string, exerciseName: string): { src: string; isSearch: boolean; href: string } {
  const m = getExerciseMedia(exerciseId);
  if (m?.youtubeId) {
    return {
      src: `https://www.youtube-nocookie.com/embed/${m.youtubeId}?rel=0&modestbranding=1`,
      isSearch: false,
      href: `https://www.youtube.com/watch?v=${m.youtubeId}`,
    };
  }
  const query = encodeURIComponent(`${exerciseName} proper form tutorial`);
  return {
    // Search-result iframe is blocked by YouTube; use as a fallback link only
    src: "",
    isSearch: true,
    href: `https://www.youtube.com/results?search_query=${query}`,
  };
}
