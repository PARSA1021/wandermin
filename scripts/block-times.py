"""Turns scripts/data/block-times.txt into src/data/flight-times.json: minutes for every route, both ways.

Routes found in a timetable keep that time. The rest are estimated from the ones that were found:
taxi and climb, distance, and the head or tail wind of flying west or east. Run: python3 scripts/block-times.py
"""
import json, math, re, statistics, collections
import numpy as np
C = {c["id"]: c for c in json.load(open("src/data/cities.json"))["cities"]}
AIR = dict(ICN="seoul", GMP="seoul", HND="tokyo", NRT="tokyo", KIX="osaka", ITM="osaka", UKY="kyoto", TPE="taipei", TSA="taipei", HKG="hong-kong", SIN="singapore", BKK="bangkok", HAN="hanoi", DPS="bali", LHR="london", CDG="paris", ORY="paris", BVA="paris", FCO="rome", CIA="rome",
  BCN="barcelona", AMS="amsterdam", PRG="prague", ZRH="zurich", VIE="vienna", IST="istanbul", JFK="new-york", LAX="los-angeles", SFO="san-francisco", YVR="vancouver", YYZ="toronto", SYD="sydney", MEL="melbourne", CAI="cairo", PUS="busan", CJU="jeju", PVG="shanghai", SHA="shanghai",
  KUL="kuala-lumpur", DXB="dubai", LIS="lisbon", ATH="athens", KEF="reykjavik", BER="berlin", RAK="marrakech", HNL="honolulu", GIG="rio-de-janeiro", EZE="buenos-aires", AKL="auckland", HEL="helsinki", BUD="budapest", CPH="copenhagen", ARN="stockholm", EDI="edinburgh", KRK="krakow", DBV="dubrovnik",
  FUK="fukuoka", CTS="sapporo", CXR="nha-trang", CEB="cebu", UBN="ulaanbaatar", PEK="beijing")
def km(a, b):
    p = math.radians; a, b = C[a], C[b]
    h = math.sin(p(b["lat"] - a["lat"]) / 2) ** 2 + math.cos(p(a["lat"])) * math.cos(p(b["lat"])) * math.sin(p(b["lng"] - a["lng"]) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))
def east(a, b):
    """Kilometres flown eastwards in the westerly-wind belts (none near the equator)."""
    d = (C[b]["lng"] - C[a]["lng"] + 540) % 360 - 180; lat = abs(C[a]["lat"] + C[b]["lat"]) / 2
    return math.copysign(min(km(a, b), abs(d) * 111.3 * math.cos(math.radians(lat))), d) * min(1, lat / 35)
seen = collections.defaultdict(list)
for line in open("scripts/data/block-times.txt"):
    if line.startswith("#"): continue
    for a, b, h, m in re.findall(r"(\w{3})-(\w{3}) (\d+)h(\d+)", line): seen[AIR[a], AIR[b]].append(int(h) * 60 + int(m))
found = {k: 5 * round(statistics.median(v) / 5) for k, v in seen.items()}
K = list(found); X = np.array([[1, km(*k), east(*k)] for k in K]); y = np.array([found[k] for k in K], float); w = 1 / np.sqrt(y)
beta, *_ = np.linalg.lstsq(X * w[:, None], y * w, rcond=None); err = X @ beta - y
print("fit", beta.round(4), "on", len(K), "| typical error", round(float(np.median(abs(err))), 1), "min |", round(float(np.median(abs(err) / y)) * 100, 1), "%")
for i in np.argsort(-abs(err) / y)[:6]: print("  worst", K[i], y[i], round(X[i] @ beta))
# Finland to Korea goes the long way round Russia, which distance alone cannot tell: the way back is scaled
# like Seoul-Budapest, the nearest route with both directions known.
fixed = {("seoul", "helsinki"): 5 * round(found["helsinki", "seoul"] * found["seoul", "budapest"] / found["budapest", "seoul"] / 5)}
fit = lambda a, b: float(beta @ [1, km(a, b), east(a, b)])
def guess(a, b):
    if (a, b) in fixed: return fixed[a, b]
    # the other direction is known: only the wind has to be guessed
    m = found[b, a] + fit(a, b) - fit(b, a) if (b, a) in found else fit(a, b)
    return 5 * round(max(30, m) / 5)
out = {}; est = []
for leg in json.load(open("src/data/routes.json"))["legs"]:
    for a, b in ((leg["from"], leg["to"]), (leg["to"], leg["from"])):
        if (a, b) in found: out[f"{a}>{b}"] = found[a, b]
        else: out[f"{a}>{b}"] = guess(a, b); est.append(f"{a}>{b}")
json.dump(dict(version=1, note="Minutes from gate to gate, by direction. Made by scripts/block-times.py; `estimated` lists the ones not found in a timetable.", minutes=out, estimated=est), open("src/data/flight-times.json", "w"), indent=1); open("src/data/flight-times.json", "a").write("\n")
print(len(out), "directions,", len(out) - len(est), "from timetables,", len(est), "estimated"); print(" ".join(f"{e}:{out[e]}" for e in est))
