# Instantaneous Waterline Extraction from Sentinel-2

Waterline extraction on the Sheyang-Dongtai coast (Jiangsu, China) from two
Sentinel-2 images taken at different tidal states, comparing four edge detection methods.

## Overview
- **Images:** 2 Apr 2026 (near low tide, about 0.85 m) and 30 Nov 2026 (high tide, about 2.4 m)
- **Sensor / tile:** Sentinel-2 L2A, tile T51STT
- **Index:** MNDWI = (Green - SWIR) / (Green + SWIR)
- **Methods:** Otsu threshold, Sobel, Canny, Laplacian
- **Tools:** Google Earth Engine (JavaScript) and ArcMap

## Files
- `gee/waterline_extraction.js` : the Google Earth Engine script
- `fig1_tide_compare.png` to `fig7_nov_otsu.png` : result figures

## How to run
1. Open the GEE Code Editor (code.earthengine.google.com) with an Earth Engine account.
2. Paste the script from `gee/waterline_extraction.js` into a new script and click Run.
3. Use the Layers menu to turn each method on and off.
4. In the Tasks tab, run the export tasks to save the figures to Google Drive.

## Parameters
| Parameter | Value | Meaning |
|---|---|---|
| SOBEL_T | 1.0 | Sobel threshold |
| CANNY_T | 0.3 | Canny threshold |
| LAP_T | 0.15 | Laplacian threshold |
| BAND_PX | 30 | Coastal band (pixels, 300 m each side) |
| MIN_SEA | 1000 | Minimum connected pixels for sea |

## Results (summary)
- Otsu thresholding gave the most continuous waterline.
- Canny gave thin lines but many false edges around ponds and rivers.
- Sobel and Laplacian were the most sensitive to noise.
- The low-tide and high-tide lines were about 110 m apart along the sea wall
  and up to about 1.6 km apart at the northern river mouth.

## Data
Sentinel-2 data are accessed directly in GEE (COPERNICUS/S2_SR_HARMONIZED).
Tide predictions come from tides4fishing.com (Yancheng station) and are approximate.

## Limitations
Tide heights are approximate and from a nearby station. The two images are about
eight months apart, so season and coastal change also affect the comparison.

## Author
Hassnain Haider, Nanjing Normal University, December 2026
