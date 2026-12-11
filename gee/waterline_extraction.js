// =====================================================
// Instantaneous waterline extraction, Sheyang-Dongtai coast
// Image 1: 2 Apr 2026 (near low tide)   Image 2: 30 Nov 2026 (high tide)
// Methods: Otsu threshold, Sobel, Canny, Laplacian
// =====================================================

// ---------- Settings you can change ----------
var SOBEL_T = 1.0;     // Sobel threshold
var CANNY_T = 0.3;     // Canny threshold
var LAP_T   = 0.15;    // Laplacian threshold
var BAND_PX = 30;      // coastal band: 30 pixels (300 m) each side
var MIN_SEA = 1000;    // minimum connected pixels to count as "sea"

// ---------- Study area ----------
var roi = ee.Geometry.Rectangle([120.2, 32.8, 121.2, 33.9]);

// ---------- Otsu threshold function ----------
function otsu(h) {
  h = ee.Dictionary(h);
  var counts = ee.Array(h.get('histogram'));
  var means = ee.Array(h.get('bucketMeans'));
  var size = means.length().get([0]);
  var total = counts.reduce(ee.Reducer.sum(), [0]).get([0]);
  var sum = means.multiply(counts).reduce(ee.Reducer.sum(), [0]).get([0]);
  var mean = sum.divide(total);
  var indices = ee.List.sequence(1, size);
  var bss = indices.map(function(i) {
    var aCounts = counts.slice(0, 0, i);
    var aCount = aCounts.reduce(ee.Reducer.sum(), [0]).get([0]);
    var aMeans = means.slice(0, 0, i);
    var aMean = aMeans.multiply(aCounts).reduce(ee.Reducer.sum(), [0]).get([0]).divide(aCount);
    var bCount = total.subtract(aCount);
    var bMean = sum.subtract(aCount.multiply(aMean)).divide(bCount);
    return aCount.multiply(aMean.subtract(mean).pow(2))
      .add(bCount.multiply(bMean.subtract(mean).pow(2)));
  });
  return means.sort(bss).get([-1]);
}

// ---------- Main function: run all methods for one date ----------
function process(startDate, endDate, tag) {
  // 1. Load image
  var img = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filterDate(startDate, endDate)
    .filter(ee.Filter.eq('MGRS_TILE', '51STT'))
    .filterBounds(roi)
    .first();
  print(tag + ' product', img.get('PRODUCT_ID'));

  // 2. MNDWI and smoothing
  var mndwi = img.normalizedDifference(['B3', 'B11']).rename('MNDWI');
  var smooth = mndwi.focal_mean({radius: 1, kernelType: 'square', units: 'pixels'});

  // 3. Otsu threshold
  var hist = mndwi.reduceRegion({
    reducer: ee.Reducer.histogram(255, 0.01),
    geometry: roi, scale: 20, maxPixels: 1e10, bestEffort: true
  }).get('MNDWI');
  var thr = ee.Number(otsu(hist));
  print(tag + ' Otsu threshold', thr);

  // 4. Keep only the sea (large connected water body)
  var waterMask = mndwi.gt(thr).selfMask();
  var patchSize = waterMask.connectedPixelCount(MIN_SEA, true);
  var sea = waterMask.updateMask(patchSize.gte(MIN_SEA)).unmask(0);

  // 5. Coastal band
  var band = sea.focalMax(BAND_PX).subtract(sea.focalMin(BAND_PX)).gt(0);

  // 6. Method 1: Otsu threshold boundary
  var otsuEdge = sea.focalMax(1).subtract(sea.focalMin(1))
    .updateMask(band).selfMask();

  // 7. Method 2: Sobel
  var gx = smooth.convolve(ee.Kernel.fixed(3, 3, [[-1,0,1],[-2,0,2],[-1,0,1]]));
  var gy = smooth.convolve(ee.Kernel.fixed(3, 3, [[-1,-2,-1],[0,0,0],[1,2,1]]));
  var sobelMag = gx.pow(2).add(gy.pow(2)).sqrt();
  var sobelEdge = sobelMag.gt(SOBEL_T).updateMask(band).selfMask();

  // 8. Method 3: Canny
  var canny = ee.Algorithms.CannyEdgeDetector({image: smooth, threshold: CANNY_T, sigma: 1});
  var cannyEdge = canny.updateMask(band).selfMask();

  // 9. Method 4: Laplacian
  var lap = smooth.convolve(ee.Kernel.laplacian8());
  var lapEdge = lap.abs().gt(LAP_T).updateMask(band).selfMask();

  // 10. Show layers
  Map.addLayer(img.clip(roi), {bands: ['B4','B3','B2'], min: 0, max: 3000}, 'True color ' + tag, false);
  Map.addLayer(mndwi.clip(roi), {min: -1, max: 1, palette: ['brown','white','blue']}, 'MNDWI ' + tag, false);
  Map.addLayer(otsuEdge.clip(roi),  {palette: ['red']},     'Otsu ' + tag + ' (red)', false);
  Map.addLayer(sobelEdge.clip(roi), {palette: ['blue']},    'Sobel ' + tag + ' (blue)', false);
  Map.addLayer(cannyEdge.clip(roi), {palette: ['yellow']},  'Canny ' + tag + ' (yellow)', false);
  Map.addLayer(lapEdge.clip(roi),   {palette: ['magenta']}, 'Laplacian ' + tag + ' (magenta)', false);

  return {otsu: otsuEdge, sobel: sobelEdge, canny: cannyEdge, lap: lapEdge, img: img, mndwi: mndwi};
}

// ---------- Run both images ----------
var apr = process('2026-04-02', '2026-04-03', 'Apr (low tide)');
var nov = process('2026-11-30', '2026-12-01', 'Nov (high tide)');

// ---------- Tidal comparison: low tide vs high tide (Otsu line) ----------
Map.addLayer(nov.otsu.clip(roi), {palette: ['cyan']}, 'COMPARE high tide 30 Nov (cyan)');
Map.addLayer(apr.otsu.clip(roi), {palette: ['red']},  'COMPARE low tide 2 Apr (red)');

Map.centerObject(roi, 10);

// ---------- Figure export to Google Drive ----------
// Area for the figures: [west, south, east, north]
var fig = ee.Geometry.Rectangle([120.35, 33.65, 120.60, 33.85]);

function rgbOf(r)   { return r.img.visualize({bands: ['B4','B3','B2'], min: 0, max: 3000}); }
function mndwiOf(r) { return r.mndwi.visualize({min: -1, max: 1, palette: ['brown','white','blue']}); }
function line(e, color) { return e.focalMax(1).selfMask().visualize({palette: [color]}); }

function exportFig(name, image) {
  Export.image.toDrive({
    image: image,
    description: name,
    folder: 'report_figures',
    region: fig,
    scale: 10,
    maxPixels: 1e9,
    fileFormat: 'GeoTIFF'
  });
}

exportFig('fig1_tide_compare', rgbOf(apr).blend(line(nov.otsu, 'cyan')).blend(line(apr.otsu, 'red')));
exportFig('fig2_otsu',      rgbOf(apr).blend(line(apr.otsu,  'red')));
exportFig('fig3_sobel',     rgbOf(apr).blend(line(apr.sobel, 'blue')));
exportFig('fig4_canny',     rgbOf(apr).blend(line(apr.canny, 'yellow')));
exportFig('fig5_laplacian', rgbOf(apr).blend(line(apr.lap,   'magenta')));
exportFig('fig6_mndwi',     mndwiOf(apr));
exportFig('fig7_nov_otsu',  rgbOf(nov).blend(line(nov.otsu, 'cyan')));
