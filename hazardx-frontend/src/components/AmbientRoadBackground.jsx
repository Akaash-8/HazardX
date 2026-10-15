import React from 'react';
import './AmbientRoadBackground.css';

/**
 * AmbientRoadBackground
 * Lightweight, non-interactive vector background representing road corridors
 * and topographic contour lines with subtle, gently pulsing amber hazard nodes.
 * Strictly respects prefers-reduced-motion.
 */
export default function AmbientRoadBackground() {
  return (
    <div className="hazardx-ambient-background" aria-hidden="true">
      <svg
        className="ambient-svg"
        viewBox="0 0 1600 900"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          {/* Subtle grid pattern */}
          <pattern id="ambient-tech-grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path
              d="M 80 0 L 0 0 0 80"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.5"
              className="grid-line"
            />
          </pattern>
        </defs>

        {/* Ambient coordinate grid */}
        <rect width="100%" height="100%" fill="url(#ambient-tech-grid)" opacity="0.35" />

        {/* Stylized Topographic Contour Curves */}
        <g className="topo-contours">
          <path
            d="M -100 180 C 320 80, 680 260, 1100 140 C 1380 60, 1550 200, 1750 160"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="contour-line contour-subtle"
          />
          <path
            d="M -100 320 C 260 220, 640 400, 1020 280 C 1320 190, 1520 340, 1750 300"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="contour-line contour-subtle"
          />
          <path
            d="M -100 580 C 350 480, 720 640, 1150 520 C 1420 440, 1580 580, 1750 540"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="contour-line contour-subtle"
          />
          <path
            d="M -100 780 C 280 680, 690 840, 1080 720 C 1350 630, 1560 760, 1750 720"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="contour-line contour-subtle"
          />
        </g>

        {/* Arterial Road Network Corridors */}
        <g className="road-network">
          {/* Main Diagonal Highway (NH-44 Corridor) */}
          <path
            d="M -50 750 C 300 620, 600 480, 950 320 C 1250 180, 1450 100, 1700 -20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="road-arterial road-flow-1"
          />

          {/* Outer Ring Road Arc */}
          <path
            d="M 150 950 C 420 700, 650 450, 780 200 C 850 60, 920 -50, 980 -100"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="road-arterial road-flow-2"
          />

          {/* Cross Corridor Arterial (East-West Bypass) */}
          <path
            d="M -80 380 C 280 420, 700 360, 1120 440 C 1380 490, 1580 420, 1720 400"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="road-arterial road-flow-3"
          />

          {/* Secondary Feeder Link */}
          <path
            d="M 400 -50 C 520 180, 620 340, 750 560 C 860 740, 1000 880, 1200 980"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            className="road-feeder"
          />
        </g>

        {/* Pulsing Amber Hazard Nodes at Key Intersections */}
        <g className="hazard-nodes">
          {/* Node 1: NH-44 Devanahalli Junction */}
          <g transform="translate(950, 320)" className="hazard-pulse-group">
            <circle r="12" className="hazard-pulse-ring ring-1" />
            <circle r="6" className="hazard-pulse-ring ring-2" />
            <circle r="3.5" className="hazard-core-dot" />
          </g>

          {/* Node 2: Outer Ring Road / Hebbal Flyover Intersection */}
          <g transform="translate(685, 410)" className="hazard-pulse-group delay-1">
            <circle r="12" className="hazard-pulse-ring ring-1" />
            <circle r="6" className="hazard-pulse-ring ring-2" />
            <circle r="3.5" className="hazard-core-dot" />
          </g>

          {/* Node 3: Bellary Road Km 14.2 */}
          <g transform="translate(420, 565)" className="hazard-pulse-group delay-2">
            <circle r="12" className="hazard-pulse-ring ring-1" />
            <circle r="6" className="hazard-pulse-ring ring-2" />
            <circle r="3.5" className="hazard-core-dot" />
          </g>

          {/* Node 4: East-West Arterial Junction */}
          <g transform="translate(1120, 440)" className="hazard-pulse-group delay-3">
            <circle r="12" className="hazard-pulse-ring ring-1" />
            <circle r="6" className="hazard-pulse-ring ring-2" />
            <circle r="3.5" className="hazard-core-dot" />
          </g>

          {/* Node 5: Southern Corridor Link */}
          <g transform="translate(860, 740)" className="hazard-pulse-group delay-4">
            <circle r="12" className="hazard-pulse-ring ring-1" />
            <circle r="6" className="hazard-pulse-ring ring-2" />
            <circle r="3.5" className="hazard-core-dot" />
          </g>
        </g>
      </svg>
    </div>
  );
}
