"""Pack the replay output into data/culatra.js (plain script, so the site also opens from disk).

usage: python build_data.py <shoredune folder> <folder with cs_*.npz> <out.js>
"""
import base64, json, sys
ROOT, NPZ, OUT = sys.argv[1:4]
sys.path[:0] = [ROOT, ROOT + "/tools"]
sys.argv = ["x", "--run", "Default_setup_varyingdf_qscal=0.30-Cs=7.5e5"]
import numpy as np, pandas as pd
import culatra_paper_compare as c
from shoredune import analysis
from shoredune.storms import identify_storms

b64 = lambda a, k: base64.b64encode(np.round(np.asarray(a) * k).astype("<i2").tobytes()).decode()
r1 = lambda a, d=1: [None if not np.isfinite(v) else round(float(v), d) for v in np.asarray(a, float).ravel()]
a = np.load(f"{NPZ}/cs_7.5e-5.npz")
t = pd.to_datetime(a["t"], unit="s"); idx = pd.to_datetime(a["idx"], unit="s")
P, D = a["pos"] - a["pos"][0], a["dune"] - a["dune"][0]
nd, n = P.shape
# rotate so the open coast runs left (west) to right (east) with the ocean at the bottom
x, y = a["x0"], a["y0"]; i, j = 84, 20
th = np.arctan2(y[j] - y[i], x[j] - x[i]); ca, sa = np.cos(th), np.sin(th)
rx, ry = (x - x[i]) * ca + (y - y[i]) * sa, -(x - x[i]) * sa + (y - y[i]) * ca
rnx, rny = a["nx"] * ca + a["ny"] * sa, -a["nx"] * sa + a["ny"] * ca
wk = np.unique(np.r_[np.arange(0, nd, 7), nd - 1])
dt = 1 / 365
cum = {k: np.vstack([np.zeros(n), np.cumsum(s * a[k] * dt, 0)])[wk] for k, s in (("dSds", -1), ("qs", 1), ("ql", 1), ("qw", -1))}
W = pd.DataFrame({"hs": a["r_hs"][:, 3], "tp": a["r_tp"], "dir": a["r_dir"]}, index=idx)
st = identify_storms(W)
day0 = t[0]
dn = lambda s: round((pd.Timestamp(s) - day0) / pd.Timedelta(days=1), 2)
storms = [dict(n=int(s.storm), a=dn(s.start), b=dn(s.end), h=int(s.duration_h), hs=round(s.peak_hs, 2), tp=round(s.peak_tp, 1),
               dir=round(s.peak_dir), start=str(s.start)[:16]) for s in st.itertuples()]
# storm x transect response, day-resolved like the MATLAB post-processing
rows = []
for s in st.itertuples():
    i0, i1 = [int(np.argmin(np.abs(t - pd.Timestamp(v).normalize()))) for v in (s.start, s.end)]
    i1 = min(i1 + 1, nd - 1); seg = slice(i0, i1)
    for k in range(n):
        rows.append((s.storm, k + 1, D[i0, k] - D[i1, k], a["qs"][seg, k].sum() * dt, s.duration_h, s.rms_hs, s.peak_dir, a["wberm"][i0, k], np.nanmax(a["twl"][seg, k])))
sr = pd.DataFrame(rows, columns="storm tr retreat qs dur rms dir berm twl".split())
cor = {k: round(float(np.corrcoef(sr[k], sr.retreat)[0, 1]), 2) for k in ("qs", "dur", "rms", "dir", "berm", "twl")}
print("replay correlations, all pairs", cor)
obs = c.observations()
def aligned(key, X, col):
    to, O = obs[key]; O = O[:, :n]
    M = X[t.get_indexer(pd.DatetimeIndex(to), method="nearest")]
    ok = np.isfinite(M) & np.isfinite(O)
    cnt = ok.sum(0); off = np.where(cnt, np.where(ok, O - M, 0).sum(0) / np.maximum(cnt, 1), np.nan)
    A = O - off
    ps = c.per_station(M, A)
    return dict(d=[dn(v) for v in to], v=[r1(row) for row in A], r2=r1(ps[:, 0], 2), r=r1(ps[:, 1], 2), rmse=r1(ps[:, 2], 1))
lid = obs["dns"][:n, 0]; dp = P[-1]
print("net", dp.mean(), "lidar", lid.mean(), "rmse", np.sqrt(np.mean((dp - lid) ** 2)), "r", np.corrcoef(dp, lid)[0, 1])
cs = []
hot = slice(41, 77)
for v in ("7.5e-6", "2.5e-5", "7.5e-5", "2.5e-4", "7.5e-4"):
    z = np.load(f"{NPZ}/cs_{v}.npz"); dd = z["dune"] - z["dune"][0]
    cs.append(dict(cs=float(v), dune=r1(dd[-1]), shore=r1(z["pos"][-1] - z["pos"][0]), hot=r1(dd[wk][:, hot].mean(1))))
    print(v, "hotspot mean dune change", dd[-1, hot].mean().round(1), "max", dd[-1, hot].min().round(1), "shore", (z["pos"][-1]-z["pos"][0])[hot].mean().round(1))
hs_day = W.hs.resample("D").max().reindex(t.normalize()).interpolate().to_numpy()
out = dict(start=str(t[0].date()), nd=nd, n=n, shore=b64(P, 10), dune=b64(D, 10), wk=wk.tolist(),
    cum={k: b64(v, 10) for k, v in cum.items()}, x=r1(rx), y=r1(ry), nx=r1(rnx, 3), ny=r1(rny, 3), north=round(float(np.degrees(th)), 1),
    foot=r1(a["dfe"], 2), crest=r1(a["dce"], 2), berm=r1(a["wb"]), h0=r1(a["h0"], 2), rev=[int(v) for v in a["rev"]],
    hs=r1(hs_day, 2), storms=storms, obsShore=aligned("shore", P, 0), obsDune=aligned("dune", D, 0), lidar=r1(lid), csRuns=cs,
    sr={k: r1(sr[k], 2) for k in sr.columns}, cor=cor)
open(OUT, "w", encoding="utf-8").write("window.CULATRA=" + json.dumps(out, separators=(",", ":"), allow_nan=False) + ";\n")
print("KB", len(open(OUT).read()) / 1024, "ry", ry.min(), ry.max(), "rx", rx.min(), rx.max(), "T58", out["obsShore"]["r2"][57], out["obsShore"]["r"][57], out["obsShore"]["rmse"][57])
