# Can this breakwater survive the storm?

An interactive story about designing a rock breakwater for a 1-in-500-year storm. Change the waves, the rock and the wall height, and the cross-section responds.

![Animated cross-section of the breakwater](docs/preview.jpg)

**Live page:** https://ronaldyn.github.io/breakwater-story/

## The short version

| Question | Answer | How |
|---|---|---|
| How big is the storm? | 10.1 m waves offshore, 4.6 m at the breakwater | Extreme-value fit, SwanOne |
| How heavy is the rock? | About 8 t (1.45 m) on a 1:2 slope | Van der Meer, Rock Manual |
| How high is the wall? | Top at +18 m; +12.9 m would meet the 5 l/s per metre limit | EurOtop 2016 |
| How hard do waves push? | 218 kN per metre, rising to 327 kN with the revised wave | Molines and Medina |

## What we learned

- **Assumptions can hide a result.** The May revision raised the wave from 4.56 m to 5.97 m and the rock stayed near 8 t, but it also shortened the storm from 3 hours to 1 and changed the wave period and permeability. With the March assumptions, the same wave needs about 17 t.
- **The governing equation matters.** EurOtop applies the lower of two overtopping results. The wall was sized with the higher one.
- **The XBeach run is only usable early on.** Its sand bed erodes by 15 m at the structure, which is not realistic. The page uses the storm's arrival and shows the failure openly.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

| File | Contents |
|---|---|
| `calc.js` | Design formulas, ported from the SMath worksheets |
| `check.html` | Those formulas compared with the worksheet results |
| `xbeach-data.js` | Model output: wave height, water level and seabed |
| `scene.js` | Animated cross-section |
| `app.js` | Charts and controls |

## Credits and limits

By Ronaldyn Dabu with a project partner, for the breakwater design exercise at IHE Delft, 2023. IHE-Port is a fictional harbour, and the storm data come from the exercise brief.

This is coursework, not a design to build from. Sliding and overturning of the crown wall were not checked. The moving water is an illustration.
