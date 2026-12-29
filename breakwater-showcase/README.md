# Will the wall hold?

**One wave, fifty metres of water, and a breakwater at the far end.** I simulated the collision, then turned 4.7 GB of results into a page you can play with.

### [▶ Send the wave](https://ronaldyn.github.io/breakwater-showcase/)

[![A solitary wave climbing a rubble-mound breakwater and stopping below the top of its wall](media/impact.gif)](https://ronaldyn.github.io/breakwater-showcase/)

**It held.** The water climbed to 0.36 m and the wall top is at 0.457 m, which leaves about 10 cm. Nothing got past.

## What I did

- **Designed the test:** a breakwater with armour stone, a filter layer, a toe, a solid core and an L-shaped crown wall, in a 50 m numerical flume with 50,000 cells.
- **Simulated it:** 80 seconds of a solitary wave in IH2VOF, a 2D solver that tracks the water surface and flow through porous stone.
- **Checked it:** the simulated wave travels at 1.67 m/s. Solitary wave theory gives 1.68 m/s.
- **Explained it:** the page plays back the actual results, with no libraries and no build step.

## What I found

| | |
|---|---|
| Wave height reaching the breakwater | about 0.08 m, in 0.21 m of water |
| Highest water on the slope | 0.36 m, at 29.1 s |
| Room to spare below the wall top | about 10 cm |
| Water passing the crown wall | none |
| Reflected wave | about half the incoming height |

## What it can't tell you

- The wave was set to 0.20 m, above the usual breaking limit for this depth. It dropped to about 0.08 m within the first 10 m, so the breakwater faced the smaller wave.
- This is one completed run of one design, in 2D, without a turbulence model. Heights are resolved to about 1 cm.
- It has not been compared with a physical flume test.

## Run it yourself

Open `index.html`. To rebuild the data from an IH2VOF case folder (needs Perl):

```sh
mkdir -p build
for f in surf u p; do perl tools/extract.pl <case_dir> build $f; done
sh tools/pack.sh build > data/run.js
perl tools/gif.pl build media/impact.gif
```

## Credits

Simulated with IH2VOF by [IHCantabria](https://ihcantabria.com), Universidad de Cantabria. The solver and raw output are not included here. This is an independent project and is not endorsed by IHCantabria.
