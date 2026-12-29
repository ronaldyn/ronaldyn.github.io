"""Read-only replay of the paper configuration; writes one npz per Cs."""
import sys, time, copy, os
# usage: python replay_paper_run.py <shoredune folder> <out.npz> <Cs>
ROOT, OUT, CS = sys.argv[1], sys.argv[2], float(sys.argv[3])
sys.argv = ["x", "--run", "Default_setup_varyingdf_qscal=0.30-Cs=7.5e5"]
sys.path[:0] = [ROOT, ROOT + "/tools"]
import numpy as np, pandas as pd
import culatra_paper_compare as c
if __name__ == "__main__":
    t0 = time.time()
    O, S, grid, tO, P, D = c.setup()
    print("qscal", S.qscal, "cs", S.cs, "wvc", S.wvcfile, "wvd", S.wvdfile, "dun", S.ldbdune, "d50", S.d50, "A", S.aoverwash, flush=True)
    morph, St = c.morphology(S, grid, D[:, 0].copy())
    idx = pd.date_range(str(S.reftime), str(S.endofsimulation) + " 23:00", freq="h")
    swl, wind, off = c.forcing_paper(idx)
    p = c.Params(qscal=float(S.qscal), b=float(S.b), Cs=CS, A_overwash=float(S.aoverwash), d50=float(S.d50),
        refraction=False, bc_start="fixed", bc_end="fixed", maxslope=float(S.maxslope), runupfactor=float(S.runupfactor),
        critwidth=float(S.critwidth), revetment_transport=True, ds0=float(S.ds0), smoothfac=float(S.smoothfac), spitwidth=float(S.spitwidth))
    wn = c.netcdf_file(c.ALG / c.Path(str(S.wvcfile).replace("\\", "/")).name, "r", mmap=False)
    sx, sy = np.array(wn.variables["station_x"].data, float), np.array(wn.variables["station_y"].data, float)
    x0, y0 = grid.x0, grid.y0
    xq = np.r_[1.5*x0[0]-0.5*x0[1], 0.5*(x0[:-1]+x0[1:]), 1.5*x0[-1]-0.5*x0[-2]]
    yq = np.r_[1.5*y0[0]-0.5*y0[1], 0.5*(y0[:-1]+y0[1:]), 1.5*y0[-1]-0.5*y0[-2]]
    wd = np.min(np.hypot(xq[:, None]-sx[None], yq[:, None]-sy[None]), 1)
    f = c.read_his(c.ALG / c.Path(str(S.wvcfile).replace("\\", "/")).name, grid, idx)
    r = c.read_his(c.ALG / c.Path(str(S.wvdfile).replace("\\", "/")).name, grid, idx)
    waves = pd.DataFrame({k: f[k][:, 0] for k in ("hs", "tp", "dir")}, index=idx)
    res = c.CoupledModel(grid, copy.deepcopy(morph), p, log=lambda *a: None,
        fields={"wave_dist": wd, "wave_xy": np.c_[sx, sy]}).run(waves, swl, wind, field=f, runup_field=r)
    keep = {k: np.asarray(res[k]) for k in ("pos", "dune", "wberm", "dSds", "qs", "ql", "qw", "twl")}
    mid = grid.n // 2
    np.savez_compressed(OUT, t=np.asarray(res["times"]).astype("datetime64[s]").astype("int64"), idx=np.asarray(idx).astype("datetime64[s]").astype("int64"),
        x0=grid.x0, y0=grid.y0, nx=grid.nx, ny=grid.ny, h0=morph.h0, dfe=morph.dfelev, dce=morph.dcelev, wb=morph.wberm, rev=morph.revetment,
        off_hs=off.hs, off_tp=off.tp, off_dir=off.dir, r_hs=r["hs"][:, ::12], r_tp=r["tp"][:, mid], r_dir=r["dir"][:, mid], n_hs=f["hs"][:, ::12],
        swl=swl.reindex(idx).interpolate(limit_direction="both"), **keep)
    print("done", CS, round(time.time()-t0), "s", flush=True)
