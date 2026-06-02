from __future__ import annotations

import html as _html
from typing import Any

from musclebuilder.domain.newsletter import DailyDigest, VolumeRow


def build_daily_digest(
    *,
    user_name: str,
    date_label: str,
    readiness: dict[str, Any] | None,
    suggestion: dict[str, Any] | None,
    streak: dict[str, Any] | None,
    prs: list[dict[str, Any]] | None,
    volume: dict[str, Any] | None,
    max_volume_rows: int = 6,
) -> DailyDigest:
    """Shape the existing per-feature outputs into one render-ready digest.

    Pure: no I/O. Accepts the raw dicts returned by compute_readiness,
    suggest_day, compute_streak, SqlPRRepo.list, and the volume endpoint.
    """
    readiness = readiness or {}
    suggestion = suggestion or {}
    streak = streak or {}
    prs = prs or []
    volume = volume or {}

    exercises = [
        str(e.get("name", e.get("exercise_id", "")))
        for e in (suggestion.get("exercises") or [])
        if e.get("name") or e.get("exercise_id")
    ]

    per_muscle: dict[str, dict] = volume.get("per_muscle") or {}
    rows = sorted(per_muscle.items(), key=lambda kv: -(kv[1].get("actual", 0)))[:max_volume_rows]
    volume_rows = [
        VolumeRow(
            muscle=m.replace("_", " "),
            actual=int(v.get("actual", 0)),
            target=int(round(v.get("target", 0))),
            pct=float(v.get("pct", 0.0)),
        )
        for m, v in rows
    ]

    return DailyDigest(
        user_name=user_name or "athlete",
        date_label=date_label,
        readiness_score=readiness.get("score"),
        readiness_band=readiness.get("band", "unknown"),
        readiness_advice=readiness.get("advice", ""),
        suggestion_split=suggestion.get("split", "rest"),
        suggestion_rationale=suggestion.get("rationale", ""),
        suggestion_exercises=exercises,
        streak_current=int(streak.get("current", 0)),
        streak_longest=int(streak.get("longest", 0)),
        prs=[
            {
                "name": p.get("name") or p.get("exercise_id", "Lift"),
                "weight_kg": p.get("weight_kg"),
                "reps": p.get("reps"),
                "e1rm": p.get("e1rm"),
            }
            for p in prs[:5]
        ],
        volume_total_sets=int(volume.get("total_sets", 0)),
        volume_rows=volume_rows,
    )


def should_send_now(*, send_hour: int, local_hour: int, already_sent_today: bool) -> bool:
    """Pure cron-selection rule: send only at the user's local hour, once a day."""
    return local_hour == send_hour and not already_sent_today


def build_coach_note_prompt(digest: DailyDigest, coach: dict[str, Any] | None = None) -> list[dict]:
    """Build chat messages asking the model for a short, personalized coaching
    note. Persona-aware: pass a coach dict ({name, style}) to set the voice."""
    coach = coach or {}
    coach_name = coach.get("name", "your MuscleBuilder coach")
    style = coach.get("style", "an encouraging, knowledgeable hypertrophy coach")

    facts = [
        f"Athlete: {digest.user_name}",
        f"Readiness: {digest.readiness_score if digest.readiness_score is not None else 'unknown'} "
        f"({digest.readiness_band}) — {digest.readiness_advice}",
        f"Today's suggested focus: {digest.suggestion_split.replace('_', ' ')}"
        + (f" ({', '.join(digest.suggestion_exercises[:4])})" if digest.suggestion_exercises else ""),
        f"Current streak: {digest.streak_current} days (longest {digest.streak_longest})",
        f"Sets this week: {digest.volume_total_sets}",
    ]
    if digest.prs:
        top = digest.prs[0]
        facts.append(f"Recent PR: {top['name']} {top.get('weight_kg')}kg x {top.get('reps')}")

    system = (
        f"You are {coach_name}, {style}. Write a SHORT daily note (2-4 sentences) for the "
        "athlete's morning email. Be specific to their data, motivating, and practical. "
        "No markdown, no greeting header, no sign-off — just the note text."
    )
    user = "Here is today's snapshot:\n- " + "\n- ".join(facts)
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]


def _e(s: Any) -> str:
    return _html.escape(str(s))


def render_digest_html(
    digest: DailyDigest,
    coach_note: str,
    *,
    app_url: str,
    unsubscribe_url: str,
) -> tuple[str, str]:
    """Render the digest into (html, text). Inline styles only (email clients
    strip <style>); links deep-link back into the app."""
    band_color = {
        "high": "#34d399",
        "moderate": "#fbbf24",
        "low": "#f87171",
        "unknown": "#71717a",
    }.get(digest.readiness_band, "#71717a")
    score_text = str(digest.readiness_score) if digest.readiness_score is not None else "—"

    exercises_html = ""
    if digest.suggestion_exercises:
        items = "".join(f"<li style='margin:2px 0;'>{_e(x)}</li>" for x in digest.suggestion_exercises)
        exercises_html = f"<ul style='margin:8px 0 0;padding-left:18px;color:#d4d4d8;font-size:14px;'>{items}</ul>"

    prs_html = ""
    if digest.prs:
        rows = "".join(
            f"<tr><td style='padding:4px 8px;color:#e4e4e7;font-size:14px;'>{_e(p['name'])}</td>"
            f"<td style='padding:4px 8px;color:#fcd34d;font-size:13px;text-align:right;'>"
            f"{_e(p.get('weight_kg'))}kg × {_e(p.get('reps'))}</td></tr>"
            for p in digest.prs
        )
        prs_html = (
            "<p style='margin:20px 0 4px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#a1a1aa;'>"
            "Recent PRs</p>"
            f"<table style='width:100%;border-collapse:collapse;'>{rows}</table>"
        )

    volume_html = ""
    if digest.volume_rows:
        bars = ""
        for row in digest.volume_rows:
            pct = max(0, min(100, row.pct))
            bars += (
                f"<div style='margin:6px 0;'>"
                f"<div style='font-size:12px;color:#a1a1aa;display:flex;justify-content:space-between;'>"
                f"<span>{_e(row.muscle)}</span><span>{row.actual}/{row.target} sets</span></div>"
                f"<div style='height:6px;background:#27272a;border-radius:4px;margin-top:2px;'>"
                f"<div style='height:6px;width:{pct:.0f}%;background:#22d3ee;border-radius:4px;'></div></div>"
                f"</div>"
            )
        volume_html = (
            "<p style='margin:20px 0 4px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#a1a1aa;'>"
            f"Weekly volume · {digest.volume_total_sets} sets</p>{bars}"
        )

    workout_url = f"{app_url.rstrip('/')}/workouts/new"
    progress_url = f"{app_url.rstrip('/')}/progress"

    html_body = f"""<!doctype html>
<html><body style="margin:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:24px;">
    <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#ef4444;margin:0;">MuscleBuilder</p>
    <h1 style="color:#fff;font-size:22px;margin:4px 0 2px;">Good morning, {_e(digest.user_name)}</h1>
    <p style="color:#71717a;font-size:13px;margin:0 0 20px;">{_e(digest.date_label)}</p>

    <div style="background:#18181b;border:1px solid #27272a;border-radius:16px;padding:16px;margin-bottom:16px;">
      <p style="margin:0 0 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#a1a1aa;">Coach's note</p>
      <p style="margin:0;color:#e4e4e7;font-size:15px;line-height:1.5;">{_e(coach_note)}</p>
    </div>

    <div style="background:#18181b;border:1px solid #27272a;border-radius:16px;padding:16px;margin-bottom:16px;">
      <table style="width:100%;border-collapse:collapse;"><tr>
        <td style="vertical-align:top;width:96px;">
          <div style="font-size:34px;font-weight:700;color:{band_color};line-height:1;">{score_text}</div>
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#a1a1aa;">Readiness</div>
        </td>
        <td style="vertical-align:top;color:#d4d4d8;font-size:14px;line-height:1.45;">{_e(digest.readiness_advice)}</td>
      </tr></table>
    </div>

    <div style="background:#18181b;border:1px solid #27272a;border-radius:16px;padding:16px;margin-bottom:16px;">
      <p style="margin:0 0 4px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#a1a1aa;">Today's plan</p>
      <p style="margin:0;color:#fff;font-size:16px;font-weight:600;text-transform:capitalize;">{_e(digest.suggestion_split.replace('_', ' '))}</p>
      <p style="margin:4px 0 0;color:#a1a1aa;font-size:13px;">{_e(digest.suggestion_rationale)}</p>
      {exercises_html}
      <div style="margin-top:14px;">
        <a href="{_e(workout_url)}" style="display:inline-block;background:#ef4444;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:10px;">Start today's workout</a>
      </div>
    </div>

    <div style="background:#18181b;border:1px solid #27272a;border-radius:16px;padding:16px;margin-bottom:16px;">
      <p style="margin:0;font-size:14px;color:#e4e4e7;">🔥 <b>{digest.streak_current}-day streak</b> <span style="color:#71717a;">(longest {digest.streak_longest})</span></p>
      {prs_html}
      {volume_html}
      <div style="margin-top:14px;">
        <a href="{_e(progress_url)}" style="color:#22d3ee;text-decoration:none;font-size:13px;">View full progress →</a>
      </div>
    </div>

    <p style="color:#52525b;font-size:11px;line-height:1.5;text-align:center;margin-top:24px;">
      You're receiving this because you enabled the daily email in MuscleBuilder.<br>
      <a href="{_e(unsubscribe_url)}" style="color:#71717a;">Unsubscribe</a>
    </p>
  </div>
</body></html>"""

    text_lines = [
        f"Good morning, {digest.user_name}",
        digest.date_label,
        "",
        f"Coach's note: {coach_note}",
        "",
        f"Readiness: {score_text} ({digest.readiness_band}) — {digest.readiness_advice}",
        "",
        f"Today's plan: {digest.suggestion_split.replace('_', ' ')}",
        digest.suggestion_rationale,
    ]
    if digest.suggestion_exercises:
        text_lines += [f"  - {x}" for x in digest.suggestion_exercises]
    text_lines += ["", f"Streak: {digest.streak_current} days (longest {digest.streak_longest})"]
    if digest.prs:
        text_lines.append("Recent PRs:")
        text_lines += [f"  - {p['name']}: {p.get('weight_kg')}kg x {p.get('reps')}" for p in digest.prs]
    text_lines += [
        "",
        f"This week: {digest.volume_total_sets} sets",
        f"Start a workout: {workout_url}",
        f"Progress: {progress_url}",
        "",
        f"Unsubscribe: {unsubscribe_url}",
    ]
    return html_body, "\n".join(text_lines)
