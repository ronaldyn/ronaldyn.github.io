# When the dune feeds the beach

**Live page: https://ronaldyn.github.io/culatra-dunes/**

An interactive companion to the paper:

> Dabu, R., Roelvink, D., Garzon, J., and van Dongeren, A.: Alongshore Varying Dune Retreat at a Barrier Island, EGUsphere [preprint], https://doi.org/10.5194/egusphere-2025-2384, 2025.

The site replays two years of storms (November 2009 to November 2011) on Culatra Island, Portugal, along 85 transects.

## What you can do

- **Explore the island.** Scrub through time and pick a transect. The map, heatmap, time series and sand budget stay in sync.
- **Test the main finding.** Compare five values of the dune impact coefficient and see the beach respond.
- **Run a storm.** Change waves, water level and dune shape. The dune equations run in the browser.
- **Check the evidence.** See the drivers of dune retreat, the LiDAR comparison and the model's weak points.

## Run it

Open `index.html` in a browser. There is no build step and there are no dependencies.

## Where the data comes from

| File | Content |
|---|---|
| `data/culatra.js` | Daily shoreline and dune positions, sand fluxes, storms, and satellite and LiDAR positions at each transect |
| `tools/` | Scripts that produced the data file. They need the Python port of the model and the thesis inputs, which are not included. |

The saved MATLAB output of the published run stops in March 2010, so the charts use a full-length Python replay of the same configuration:

| | Paper | Replay |
|---|---|---|
| Mean net shoreline change | 15.54 m | 14.6 m |
| RMSE against LiDAR | 26.38 m | 27.3 m |
| Correlation of dune retreat with sand removed | 0.73 | 0.67 |
| Correlation of dune retreat with storm duration | 0.48 | 0.54 |
| Storms | 31 (offshore waves) | 18 (same rule, wave series that drives the dune) |

## Credits

LiDAR: Portuguese Environment Agency and University of Algarve. Buoy data: Instituto Hidrográfico. Waves: ERA5 (ECMWF). Satellite positions: Landsat through CoastSat. Models: ShorelineS and SnapWave. The research was supported by the CoastHazar Erasmus+ Program.
