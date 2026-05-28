from __future__ import annotations

from enum import StrEnum


class MuscleGroup(StrEnum):
    NECK = "neck"
    UPPER_TRAPEZIUS = "upper_trapezius"
    ANTERIOR_DELTOID = "anterior_deltoid"
    LATERAL_DELTOID = "lateral_deltoid"
    PECTORALIS_UPPER = "pectoralis_upper"
    PECTORALIS_LOWER = "pectoralis_lower"
    BICEPS_BRACHII = "biceps_brachii"
    BRACHIALIS = "brachialis"
    FOREARM_FLEXORS = "forearm_flexors"
    RECTUS_ABDOMINIS_UPPER = "rectus_abdominis_upper"
    RECTUS_ABDOMINIS_LOWER = "rectus_abdominis_lower"
    OBLIQUES = "obliques"
    SERRATUS_ANTERIOR = "serratus_anterior"
    HIP_FLEXORS = "hip_flexors"
    ADDUCTORS = "adductors"
    QUADRICEPS_RECTUS_FEMORIS = "quadriceps_rectus_femoris"
    QUADRICEPS_VASTUS_MEDIALIS = "quadriceps_vastus_medialis"
    QUADRICEPS_VASTUS_LATERALIS = "quadriceps_vastus_lateralis"
    TIBIALIS_ANTERIOR = "tibialis_anterior"
    MIDDLE_TRAPEZIUS = "middle_trapezius"
    LOWER_TRAPEZIUS = "lower_trapezius"
    RHOMBOIDS = "rhomboids"
    POSTERIOR_DELTOID = "posterior_deltoid"
    LATISSIMUS_DORSI = "latissimus_dorsi"
    TERES_MAJOR = "teres_major"
    ROTATOR_CUFF_INFRASPINATUS = "rotator_cuff_infraspinatus"
    TRICEPS_LONG_HEAD = "triceps_long_head"
    TRICEPS_LATERAL_HEAD = "triceps_lateral_head"
    TRICEPS_MEDIAL_HEAD = "triceps_medial_head"
    FOREARM_EXTENSORS = "forearm_extensors"
    ERECTOR_SPINAE = "erector_spinae"
    GLUTEUS_MAXIMUS = "gluteus_maximus"
    GLUTEUS_MEDIUS = "gluteus_medius"
    BICEPS_FEMORIS = "biceps_femoris"
    SEMITENDINOSUS = "semitendinosus"
    GASTROCNEMIUS = "gastrocnemius"
    SOLEUS = "soleus"


class HeatValue(float):
    """Normalized heat 0.0–1.0+ for a muscle group."""

    def __new__(cls, value: float) -> HeatValue:
        return float.__new__(cls, max(0.0, value))
