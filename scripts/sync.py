import os
from datetime import date, timedelta
import requests

ATHLETE_ID = os.environ["INTERVALS_ATHLETE_ID"]
API_KEY = os.environ["INTERVALS_API_KEY"]
SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
DAYS = int(os.getenv("SYNC_DAYS", "14"))

BASE_URL = "https://intervals.icu/api/v1"


def format_pace(speed_ms):
    if not speed_ms or speed_ms <= 0:
        return None
    sec_per_km = 1000 / speed_ms
    mins = int(sec_per_km // 60)
    secs = int(round(sec_per_km % 60))
    if secs == 60:
        mins += 1
        secs = 0
    return f"{mins}:{secs:02d} /km"


def map_wellness(w: dict) -> dict:
    ctl = w.get("ctl")
    atl = w.get("atl")
    tsb = round(ctl - atl, 1) if ctl is not None and atl is not None else None
    return {
        "date": w.get("id"),
        "ctl": round(ctl, 1) if ctl is not None else None,
        "atl": round(atl, 1) if atl is not None else None,
        "tsb": tsb,
        "resting_hr": w.get("restingHR"),
        "hrv": w.get("hrv"),
        "weight_kg": w.get("weight"),
        "sleep_sec": w.get("sleepSecs"),
        "steps": w.get("steps"),
        "sleep_score": w.get("sleepScore"),
        "sleep_quality": w.get("sleepQuality"),
        "vo2max": round(w.get("vo2max"), 1) if w.get("vo2max") is not None else None,
        
    }


def map_activity(a: dict) -> dict:
    dist_m = a.get("distance") or a.get("icu_distance")
    dur_s = a.get("moving_time") or a.get("icu_recording_time")
    return {
        "id": a.get("id"),
        "date": a.get("start_date_local"),
        "type": a.get("type"),
        "name": a.get("name"),
        "source": a.get("source"),
        "distance_km": round(dist_m / 1000, 2) if dist_m else None,
        "duration_min": round(dur_s / 60, 1) if dur_s else None,
        "avg_pace": format_pace(a.get("average_speed")),
        "gap_pace": format_pace(a.get("gap")),
        "avg_hr": a.get("average_heartrate"),
        "max_hr": a.get("max_heartrate"),
        "cadence": round(a.get("average_cadence"), 1) if a.get("average_cadence") else None,
        "elevation_gain_m": round(a.get("total_elevation_gain"), 1) if a.get("total_elevation_gain") else None,
        "load": a.get("icu_training_load"),
        "ctl": round(a.get("icu_ctl"), 1) if a.get("icu_ctl") is not None else None,
        "atl": round(a.get("icu_atl"), 1) if a.get("icu_atl") is not None else None,
        "rpe": a.get("icu_rpe") or a.get("perceived_exertion"),
        "hr_zone_times": a.get("icu_hr_zone_times"),
        "icu_efficiency_factor": a.get("icu_efficiency_factor"),
        "decoupling": a.get("decoupling"),
        "intensity": a.get("icu_intensity"),
        "calories": a.get("calories"),
        "feel": a.get("feel"),
        "trimp": round(a.get("trimp"), 1) if a.get("trimp") is not None else None,
        "hrrc": a.get("icu_hrr") if isinstance(a.get("icu_hrr"), (int, float)) else None,
        "polarization_index": round(a.get("polarization_index"), 2) if a.get("polarization_index") is not None else None,
        "session_rpe": a.get("session_rpe"),
        "stride_length": round(a.get("average_stride"), 2) if a.get("average_stride") is not None else None,
        
        
    }


def supabase_upsert(table: str, rows: list[dict], on_conflict: str):
    if not rows:
        print(f"[{table}] Tidak ada data untuk di-upsert.")
        return
    url = f"{SUPABASE_URL}/rest/v1/{table}?on_conflict={on_conflict}"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    resp = requests.post(url, headers=headers, json=rows, timeout=30)
    if not resp.ok:
        print(f"[{table}] Error {resp.status_code}: {resp.text}")
    resp.raise_for_status()
    print(f"[{table}] Berhasil upsert {len(rows)} baris.")


def main():
    newest = date.today().isoformat()
    oldest = (date.today() - timedelta(days=DAYS)).isoformat()
    params = {"oldest": oldest, "newest": newest}
    print(f"Sync Intervals.icu: {oldest} s/d {newest} ({DAYS} hari)")

    # 1. Wellness
    w_resp = requests.get(
        f"{BASE_URL}/athlete/{ATHLETE_ID}/wellness",
        auth=("API_KEY", API_KEY),
        params=params,
        timeout=30,
    )
    w_resp.raise_for_status()
    wellness_rows = [map_wellness(w) for w in w_resp.json() if w.get("id")]
    supabase_upsert("wellness", wellness_rows, "date")

    # 2. Activities (buang stub Strava)
    a_resp = requests.get(
        f"{BASE_URL}/athlete/{ATHLETE_ID}/activities",
        auth=("API_KEY", API_KEY),
        params=params,
        timeout=30,
    )
    a_resp.raise_for_status()
    activity_rows = [
        map_activity(a)
        for a in a_resp.json()
        if a.get("id") and a.get("source") != "STRAVA"
    ]
    supabase_upsert("activities", activity_rows, "id")


if __name__ == "__main__":
    main()
