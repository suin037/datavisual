import { useState, useEffect } from 'react';
import './App.css';

// Fixed color palette for classes 0–9 (hard-coding allowed per spec)
const CLASS_COLORS = [
  '#1f77b4', // 0 – blue
  '#ff7f0e', // 1 – orange
  '#2ca02c', // 2 – green
  '#d62728', // 3 – red
  '#9467bd', // 4 – purple
  '#8c564b', // 5 – brown
  '#e377c2', // 6 – pink
  '#7f7f7f', // 7 – gray
  '#bcbd22', // 8 – olive
  '#17becf', // 9 – teal
];

// Total number of classes and score bins (0.0–1.0 divided into 10 intervals)
const NUM_CLASSES = 10;
const NUM_BINS    = 10;

// Pixel size of each digit thumbnail inside the histogram bins
const IMG_SIZE = 8;

// Width, height, and margin for the Projection View SVG canvas
const PROJ_W      = 420;
const PROJ_H      = 340;
const PROJ_MARGIN = 16;

// Score Distribution View: label column width and total chart width
const LABEL_COL_W   = 115;
const CHART_TOTAL_W = 980;

// Width of a single histogram bin (chart width divided equally among bins)
const BIN_W = CHART_TOTAL_W / NUM_BINS;


function App() {
  // Full list of data items loaded from predictions.json
  const [items, setItems] = useState([]);

  // Item currently under the mouse; hover alone drives all interactions per spec
  const [hoveredItem, setHoveredItem] = useState(null);

  // Active true-label filter; null means no filter applied
  const [labelFilter, setLabelFilter] = useState(null);

  // Active predicted-label filter; null means no filter applied
  const [predictedFilter, setPredictedFilter] = useState(null);

  // ── Data Loading ─────────────────────────────────────────────────────────────
  useEffect(() => {
    fetch('predictions.json')
      .then(response => response.json())
      .then(data => setItems(data))
      .catch(err => console.error('Error loading predictions.json:', err));
  }, []);

  // ── Projection View Scale Calculation ────────────────────────────────────────
  // Dynamically compute the range of projection values to map to SVG pixel coords
  const projXValues = items.map(d => d.projection[0]);
  const projYValues = items.map(d => d.projection[1]);
  const projectionBounds = items.length
    ? {
        minX: Math.min(...projXValues), maxX: Math.max(...projXValues),
        minY: Math.min(...projYValues), maxY: Math.max(...projYValues),
      }
    : { minX: -1, maxX: 1, minY: -1, maxY: 1 };

  // Map a data x-value to an SVG pixel x-coordinate
  const scaleProjectionX = (x) => {
    const span = projectionBounds.maxX - projectionBounds.minX || 1;
    return PROJ_MARGIN + ((x - projectionBounds.minX) / span) * (PROJ_W - 2 * PROJ_MARGIN);
  };

  // Map a data y-value to an SVG pixel y-coordinate (inverted: data-top → SVG-top)
  const scaleProjectionY = (y) => {
    const span = projectionBounds.maxY - projectionBounds.minY || 1;
    return PROJ_MARGIN + ((projectionBounds.maxY - y) / span) * (PROJ_H - 2 * PROJ_MARGIN);
  };

  // ── Score Distribution Data Grouping ─────────────────────────────────────────
  // scoreGroups[class][binIndex] = items belonging to that class and score interval
  const scoreGroups = Array.from({ length: NUM_CLASSES }, () =>
    Array.from({ length: NUM_BINS }, () => [])
  );
  items.forEach(item => {
    const trueClass = item.true_label;
    // Convert the predicted score for this class to a bin index (clamped to max)
    const binIndex = Math.min(
      Math.floor(item.predicted_scores[trueClass] * NUM_BINS),
      NUM_BINS - 1
    );
    scoreGroups[trueClass][binIndex].push(item);
  });

  // ── Filter Activation Helpers ────────────────────────────────────────────────
  // Returns true if the item satisfies the current labelFilter AND predictedFilter
  const isItemActive = (item) => {
    if (labelFilter     !== null && item.true_label      !== labelFilter)     return false;
    if (predictedFilter !== null && item.predicted_label !== predictedFilter) return false;
    return true;
  };

  // True when at least one filter is currently active
  const isAnyFilterActive = labelFilter !== null || predictedFilter !== null;

  // ── Event Handlers ───────────────────────────────────────────────────────────

  // Update hoveredItem on mouse enter / leave — this is the sole interaction trigger
  const handleItemHover = (item) => setHoveredItem(item);

  // Toggle labelFilter; clicking the same class again removes the filter
  const handleLabelFilterToggle = (cls) =>
    setLabelFilter(prev => prev === cls ? null : cls);

  // Toggle predictedFilter; clicking the same class again removes the filter
  const handlePredictedFilterToggle = (cls) =>
    setPredictedFilter(prev => prev === cls ? null : cls);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <>
      <h1>Data Visualization HW 3</h1>

      <div id="container">

        {/* ── Left Sidebar ── */}
        <div id="sidebar">

          {/* Projection View: t-SNE scatter plot */}
          <div id="projection-view" className="view-panel">
            <div className="view-title">Projection View</div>
            <svg width={PROJ_W} height={PROJ_H}>
              {items.map(item => {
                const isHovered = hoveredItem?.id === item.id;
                const isActive  = isItemActive(item);

                // Determine opacity based on hover and filter state
                // When filter is active + hovering: active items stay visible (not faded)
                const opacity =
                  isHovered                                          ? 1
                  : hoveredItem && isAnyFilterActive && isActive     ? 0.72
                  : hoveredItem && isAnyFilterActive && !isActive    ? 0.08
                  : hoveredItem                                      ? (isActive ? 0.3 : 0.08)
                  : isAnyFilterActive && !isActive                   ? 0.08
                  : 0.72;

                return (
                  <circle
                    key={item.id}
                    cx={scaleProjectionX(item.projection[0])}
                    cy={scaleProjectionY(item.projection[1])}
                    // Enlarge hovered point for emphasis
                    r={isHovered ? 7 : 4}
                    // fill = true-label color; stroke = predicted-label color
                    fill={CLASS_COLORS[item.true_label]}
                    stroke={CLASS_COLORS[item.predicted_label]}
                    strokeWidth={isHovered ? 2.5 : 1.2}
                    opacity={opacity}
                    style={{ cursor: 'pointer', transition: 'opacity 0.1s' }}
                    onMouseEnter={() => handleItemHover(item)}
                    onMouseLeave={() => handleItemHover(null)}
                  />
                );
              })}
            </svg>
          </div>

          {/* Hovered Image Info: shows detail of the item currently under the cursor */}
          <div id="selected-image-info" className="view-panel">
            <div className="view-title">Selected Image</div>
            <div id="selected-image-info-content">
              {hoveredItem && (
                <>
                  {/* Display an enlarged version of the hovered digit image */}
                  <img
                    src={`images/${hoveredItem.filename}`}
                    alt={`digit ${hoveredItem.true_label}`}
                    style={{ width: 60, height: 60, imageRendering: 'pixelated', marginRight: 14 }}
                  />
                  <div style={{ lineHeight: 1.8, fontSize: 13 }}>
                    <div><strong>ID:</strong> {hoveredItem.id}</div>
                    <div><strong>Labeled as</strong> {hoveredItem.true_label}</div>
                    <div>
                      <strong>Predicted as</strong> {hoveredItem.predicted_label}&nbsp;
                      {/* Show the highest predicted score to 3 decimal places */}
                      <span style={{ color: '#777' }}>
                        (Confidence:&nbsp;
                        {hoveredItem.predicted_scores[hoveredItem.predicted_label].toFixed(3)})
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

        </div>

        {/* ── Right Main Area ── */}
        <div id="main-section">
          <div id="score-distribution" className="view-panel">
            <div className="view-title">Score Distributions</div>
            <ScoreDistributionView
              scoreGroups={scoreGroups}
              hoveredItem={hoveredItem}
              onItemHover={handleItemHover}
              isItemActive={isItemActive}
              isAnyFilterActive={isAnyFilterActive}
              labelFilter={labelFilter}
              predictedFilter={predictedFilter}
              onLabelClick={handleLabelFilterToggle}
              onPredictedClick={handlePredictedFilterToggle}
            />
          </div>
        </div>

      </div>
    </>
  );
}


// ── ScoreDistributionView ──────────────────────────────────────────────────────
// Renders one histogram row per class and overlays a parallel coordinate
// polyline for the hovered item using an absolute-positioned SVG.
function ScoreDistributionView({
  scoreGroups, hoveredItem, onItemHover,
  isItemActive, isAnyFilterActive,
  labelFilter, predictedFilter,
  onLabelClick, onPredictedClick,
}) {
  // Row height is computed dynamically from the tallest bin in that row
  const rowHeights = scoreGroups.map(bins => {
    const maxItemsInBin  = Math.max(...bins.map(b => b.length), 0);
    const imgsPerRowLine = Math.max(1, Math.floor((BIN_W - 2) / (IMG_SIZE + 1)));
    const numStackedRows = Math.ceil(maxItemsInBin / imgsPerRowLine);
    return Math.max(56, numStackedRows * (IMG_SIZE + 1) + 6);
  });

  // Absolute y-offset of each row (cumulative sum of row heights)
  const rowTopOffsets = rowHeights.reduce((acc, h, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + rowHeights[i - 1]);
    return acc;
  }, []);

  const totalChartHeight = rowHeights.reduce((a, b) => a + b, 0);

  // Pixel x-coordinate of predicted_scores[c] for the hovered item
  const getParallelCoordX = (classIndex) => {
    if (!hoveredItem) return null;
    return LABEL_COL_W + hoveredItem.predicted_scores[classIndex] * CHART_TOTAL_W;
  };

  return (
    <div style={{ overflowX: 'auto', paddingBottom: 8, position: 'relative' }}>

      {/* X-axis tick labels (0.0–1.0, one per bin boundary) */}
      <div style={{ display: 'flex', marginLeft: LABEL_COL_W, marginBottom: 2, height: 18, borderBottom: '1px solid #888' }}>
        {Array.from({ length: NUM_BINS + 1 }, (_, i) => (
          <span
            key={i}
            style={{
              width: i < NUM_BINS ? BIN_W : 'auto',
              fontSize: 11, color: '#888', flexShrink: 0, userSelect: 'none',
            }}
          >
            {(i / NUM_BINS).toFixed(1)}
          </span>
        ))}
      </div>

      {/* Relative wrapper so the parallel coordinate SVG can be positioned absolutely */}
      <div style={{ position: 'relative', width: LABEL_COL_W + CHART_TOTAL_W }}>

        {/* Parallel Coordinate overlay: polyline connecting scores across 10 classes for the hovered item */}
        {hoveredItem && (
          <svg
            style={{
              position: 'absolute', top: 0, left: 0,
              width: LABEL_COL_W + CHART_TOTAL_W, height: totalChartHeight,
              pointerEvents: 'none', zIndex: 10,
            }}
          >
            {Array.from({ length: NUM_CLASSES }, (_, c) => {
              const lineX    = getParallelCoordX(c);
              const rowTop   = rowTopOffsets[c];
              const rowH     = rowHeights[c];
              const nextC    = c + 1;

              // Last row: draw only a vertical tick (no connecting line to next row)
              if (nextC >= NUM_CLASSES) {
                return (
                  <line key={c}
                    x1={lineX} y1={rowTop}
                    x2={lineX} y2={rowTop + rowH}
                    stroke="#333" strokeWidth={1.5} opacity={0.7}
                  />
                );
              }

              const nextLineX  = getParallelCoordX(nextC);
              const nextRowTop = rowTopOffsets[nextC];

              return (
                <g key={c}>
                  {/* Vertical marker within the current row */}
                  <line
                    x1={lineX} y1={rowTop}
                    x2={lineX} y2={rowTop + rowH}
                    stroke="#333" strokeWidth={1.5} opacity={0.7}
                  />
                  {/* Diagonal connector from the bottom of this row to the top of the next */}
                  <line
                    x1={lineX}     y1={rowTop + rowH}
                    x2={nextLineX} y2={nextRowTop}
                    stroke="#333" strokeWidth={1.5} opacity={0.7}
                  />
                </g>
              );
            })}
          </svg>
        )}

        {/* 10 histogram rows, one per class */}
        {Array.from({ length: NUM_CLASSES }, (_, cls) => (
          <ScoreRow
            key={cls}
            classIndex={cls}
            bins={scoreGroups[cls]}
            rowHeight={rowHeights[cls]}
            hoveredItem={hoveredItem}
            onItemHover={onItemHover}
            isItemActive={isItemActive}
            isAnyFilterActive={isAnyFilterActive}
            labelFilter={labelFilter}
            predictedFilter={predictedFilter}
            onLabelClick={onLabelClick}
            onPredictedClick={onPredictedClick}
          />
        ))}
      </div>
    </div>
  );
}


// ── ScoreRow ──────────────────────────────────────────────────────────────────
// Renders the label column and 10 histogram bins for a single class row.
function ScoreRow({
  classIndex, bins, rowHeight,
  hoveredItem, onItemHover,
  isItemActive, isAnyFilterActive,
  labelFilter, predictedFilter,
  onLabelClick, onPredictedClick,
}) {
  // Whether this class is currently selected as a label or predicted filter
  const isLabelSelected     = labelFilter     === classIndex;
  const isPredictedSelected = predictedFilter === classIndex;

  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>

      {/* Label column: class badge and filter toggle texts */}
      <div style={{
        width: LABEL_COL_W, flexShrink: 0,
        padding: '2px 0px 3px 0px', textAlign: 'center', boxSizing: 'border-box',
      }}>
        {/* Colored class badge */}
        <div style={{
          fontWeight: 700, fontSize: 12, marginBottom: 1,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3,
        }}>
          Class&nbsp;
          <span style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 16, height: 16,
            backgroundColor: CLASS_COLORS[classIndex],
            borderRadius: 2, fontSize: 10, fontWeight: 700,
          }}>
            {classIndex}
          </span>
        </div>

        {/* "Labeled as i": click to toggle true-label filter */}
        <div
          style={{
            fontSize: 10.5, cursor: 'pointer', userSelect: 'none',
            color: isLabelSelected ? CLASS_COLORS[classIndex] : '#555',
            fontWeight: isLabelSelected ? 700 : 400,
          }}
          onClick={() => onLabelClick(classIndex)}
        >
          Labeled as {classIndex}
        </div>

        {/* "Predicted as k": click to toggle predicted-label filter */}
        <div
          style={{
            fontSize: 10.5, cursor: 'pointer', userSelect: 'none',
            color: isPredictedSelected ? CLASS_COLORS[classIndex] : '#555',
            fontWeight: isPredictedSelected ? 700 : 400,
          }}
          onClick={() => onPredictedClick(classIndex)}
        >
          Predicted as {classIndex}
        </div>
      </div>

      {/* Histogram bin area: NUM_BINS ScoreBin components */}
      <div style={{
        position: 'relative', width: CHART_TOTAL_W, height: rowHeight,
        flexShrink: 0, borderBottom: '1px solid #888',
      }}>
        {bins.map((binItems, binIndex) => (
          <ScoreBin
            key={binIndex}
            binItems={binItems}
            binIndex={binIndex}
            rowHeight={rowHeight}
            hoveredItem={hoveredItem}
            onItemHover={onItemHover}
            isItemActive={isItemActive}
            isAnyFilterActive={isAnyFilterActive}
          />
        ))}
      </div>
    </div>
  );
}


// ── ScoreBin ──────────────────────────────────────────────────────────────────
// Stacks digit thumbnails bottom-up within a single score bin cell.
function ScoreBin({ binItems, binIndex, rowHeight, hoveredItem, onItemHover, isItemActive, isAnyFilterActive }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: binIndex * BIN_W,
        top: 0,
        width: BIN_W - 1,
        height: rowHeight,
        display: 'flex',
        flexWrap: 'wrap',
        // Align items to the bottom so thumbnails stack up like a bar
        alignContent: 'flex-end',
        gap: 2.5,
        padding: 1,
      }}
    >
      {binItems.map(item => (
        <DigitThumbnail
          key={item.id}
          item={item}
          hoveredItem={hoveredItem}
          onItemHover={onItemHover}
          isItemActive={isItemActive}
          isAnyFilterActive={isAnyFilterActive}
        />
      ))}
    </div>
  );
}


// ── DigitThumbnail ────────────────────────────────────────────────────────────
//
// Renders a single item as an 8×8px thumbnail.
// - background color = true-label color
// - border color     = predicted-label color
// - opacity is adjusted based on hover and filter state.
function DigitThumbnail({ item, hoveredItem, onItemHover, isItemActive, isAnyFilterActive }) {
  const isHovered = hoveredItem?.id === item.id;
  const isActive  = isItemActive(item);

  // When filter is active + hovering: active items stay opaque (visible)
  // When hovering with no filter: only hovered item is opaque; others fade.
  // When filtering only: items not matching the filter become nearly invisible.
  const opacity =
    isHovered                                          ? 1
    : hoveredItem && isAnyFilterActive && isActive     ? 1
    : hoveredItem && isAnyFilterActive && !isActive    ? 0.08
    : hoveredItem                                      ? 0.1
    : isAnyFilterActive && !isActive                   ? 0.08
    : 1;

  return (
    <div
      style={{
        width: IMG_SIZE, height: IMG_SIZE,
        backgroundColor: CLASS_COLORS[item.true_label],
        position: 'relative',
        opacity,
        outline: `1.5px solid ${CLASS_COLORS[item.predicted_label]}`,
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'opacity 0.08s',
      }}
      onMouseEnter={() => onItemHover(item)}
      onMouseLeave={() => onItemHover(null)}
    >
      {/* Actual digit image rendered with pixelated scaling for crispness */}
      <img
        src={`images/${item.filename}`}
        alt={`digit ${item.true_label}`}
        style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }}
      />
    </div>
  );
}


export default App;
