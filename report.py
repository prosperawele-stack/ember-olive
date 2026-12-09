#!/usr/bin/env python3
"""Fetch reservations from the running server and save a CSV plus a quick summary.

Usage:
  python report.py --url http://localhost:3000 --token YOUR_ADMIN_TOKEN
Needs only the Python standard library.
"""
import argparse, csv, json, urllib.request
from collections import Counter

p = argparse.ArgumentParser()
p.add_argument("--url", default="http://localhost:3000")
p.add_argument("--token", required=True)
p.add_argument("--out", default="reservations.csv")
a = p.parse_args()

req = urllib.request.Request(a.url.rstrip("/") + "/api/admin/reservations", headers={"x-admin-token": a.token})
with urllib.request.urlopen(req) as res:
    rows = json.load(res)

fields = ["date", "time", "size", "name", "email", "phone", "status", "note"]
with open(a.out, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
    w.writeheader()
    w.writerows(rows)

by_day = Counter()
for r in rows:
    by_day[r["date"]] += r["size"]
status = Counter(r["status"] for r in rows)

print(f"{len(rows)} reservations saved to {a.out}")
print("Status:", dict(status))
print("Guests expected per day:")
for day, guests in sorted(by_day.items()):
    print(f"  {day}: {guests}")
