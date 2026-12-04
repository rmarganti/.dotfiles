# Iris background studies

Six background treatments for the 3440×1440 wallpaper. These are review artifacts, not changes to the default renderer or desktop background. All three preserve the approved layout spacing, key colors, and labels.

Compare at native resolution: the dot texture is intentionally faint and can disappear in scaled previews.

## Baseline

![Approved flat background](../iris-wallpaper-dark-3440x1440.png)

## 1. Vignette

Darken the edges without adding detail. The black radial gradient stays transparent through its first 30%, reaching 32% opacity at its outer stop, with a 70% radius.

![Vignette](01-vignette.png)

## 2. Fine dots + vignette

Add a technical-paper texture beneath the same vignette. Dots use a 24 px grid, a 0.8 px radius, and `#9aa5b5` at 12% opacity.

![Fine dots and vignette](02-fine-dots.png)

## 3. Color wash

Add broad, low-contrast color without a repeating pattern:

- Cool wash: `#53648b` at 13% opacity, centered at 25% / 35%, with a 65% radius.
- Warm wash: `#7c6044` at 8% opacity, centered at 80% / 75%, with a 60% radius.
- Both fade to transparent. No vignette in this version.

![Color wash](03-color-wash.png)

## 4. Orbital arcs + vignette

Overlapping families of tilted ellipses create broad contour-like curves. Detail fades behind the four layouts, leaving the gutters more expressive.

![Orbital arcs](04-orbital-arcs.png)

## 5. Isometric lattice + vignette

A fine triangular lattice with larger cube-like hexagonal facets. The most regular and technical of the geometric studies.

![Isometric lattice](05-isometric-lattice.png)

## 6. Faceted wireframe + vignette

An irregular triangular mesh with faintly shaded faces. Larger shapes make this more angular and less repetitive than the lattice.

![Faceted wireframe](06-faceted-wireframe.png)

## Review

The vignette is the current favorite from the first round. The second round keeps it and explores more expressive geometry without changing the keys or labels. All three geometric treatments fade behind the layouts to reduce competition with the legends.

Still to decide: which geometry, if any, to keep and how visible it should be on the actual desktop.
