import { useState, useRef } from 'react';
import { 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  TrendingUp, 
  ShieldAlert, 
  Cpu, 
  ArrowRight,
  Filter,
  Eye,
  Activity,
  Calendar,
  Layers,
  Wrench,
  ChevronRight
} from 'lucide-react';
import MapView from './MapView';
import PotholeDetailDrawer from './PotholeDetailDrawer';
import { deriveCorridorsFromHazards } from './data/infrastructureData';
import AnimatedCounter from './components/AnimatedCounter';
import EmptyStateRoad from './components/EmptyStateRoad';
import { HazardImageThumbnail } from './utils/imageUtils';

function Dashboard({ 
  hazards = [], 
  onNavigate, 
  onSelectPothole, 
  selectedPothole, 
  onUpdatePothole 
}) {
  const [mapFocus, setMapFocus] = useState(null);
  const inspectorRef = useRef(null);

  // Compute strictly from real database hazards data
  const totalCount = hazards.length;
  const totalObservations = hazards.reduce((sum, h) => sum + (h.observation_count || 1), 0);
  const unresolvedCount = hazards.filter(h => h.status !== 'resolved').length;
  const criticalCount = hazards.filter(h => h.severity === 'CRITICAL' || h.confidence >= 0.82).length;
  const verifiedCount = hazards.filter(h => h.status === 'verified' || h.status === 'resolved').length;
  
  const avgConfidence = hazards.length > 0
    ? (hazards.reduce((sum, h) => sum + h.confidence, 0) / hazards.length) * 100
    : 0.0;

  const monitoredCorridors = deriveCorridorsFromHazards(hazards);

  const recentDetections = [...hazards]
    .sort((a, b) => new Date(b.reported_at) - new Date(a.reported_at))
    .slice(0, 5);

  const handlePotholeClick = (pothole) => {
    if (onSelectPothole) onSelectPothole(pothole);
    setMapFocus(pothole);
    if (typeof window !== 'undefined' && window.innerWidth <= 768 && inspectorRef.current) {
      setTimeout(() => {
        inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    }
  };

  return (
    <div className="page-container" style={{ gap: '16px' }}>
      {/* Compact Operational KPI Strip */}
      <div className="kpi-row-dense">
        {/* KPI 1 */}
        <div className="kpi-tile">
          <div className="kpi-tile-header">
            <span>Unique Hazards</span>
            <span style={{ color: '#d97706' }}>●</span>
          </div>
          <div className="kpi-tile-value">
            <AnimatedCounter value={totalCount} />
          </div>
          <div className="kpi-tile-subtext">
            <span>{totalObservations} observations logged</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="kpi-tile">
          <div className="kpi-tile-header">
            <span>Unresolved</span>
            <span style={{ color: '#ea580c' }}>●</span>
          </div>
          <div className="kpi-tile-value" style={{ color: '#ea580c' }}>
            <AnimatedCounter value={unresolvedCount} />
          </div>
          <div className="kpi-tile-subtext">
            <span>Open detections</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="kpi-tile">
          <div className="kpi-tile-header">
            <span>Critical Severity</span>
            <span style={{ color: '#dc2626' }}>●</span>
          </div>
          <div className="kpi-tile-value" style={{ color: '#dc2626' }}>
            <AnimatedCounter value={criticalCount} />
          </div>
          <div className="kpi-tile-subtext">
            <span>High severity defects</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="kpi-tile">
          <div className="kpi-tile-header">
            <span>Verified Defects</span>
            <span style={{ color: '#16a34a' }}>●</span>
          </div>
          <div className="kpi-tile-value">
            <AnimatedCounter value={verifiedCount} />
          </div>
          <div className="kpi-tile-subtext">
            <span>Confirmed detections</span>
          </div>
        </div>

        {/* KPI 5 */}
        <div className="kpi-tile">
          <div className="kpi-tile-header">
            <span>Model Confidence</span>
            <Cpu size={13} color="#475569" />
          </div>
          <div className="kpi-tile-value">
            <AnimatedCounter value={avgConfidence} decimals={1} suffix="%" />
          </div>
          <div className="kpi-tile-subtext">
            <span>YOLOv8 inference mean</span>
          </div>
        </div>

        {/* KPI 6 */}
        <div className="kpi-tile">
          <div className="kpi-tile-header">
            <span>Monitored Corridors</span>
            <Layers size={13} color="#475569" />
          </div>
          <div className="kpi-tile-value">
            <AnimatedCounter value={monitoredCorridors.length} />
          </div>
          <div className="kpi-tile-subtext">
            <span>Active road corridors</span>
          </div>
        </div>
      </div>

      {/* Map-First Primary Viewport */}
      <div className="gis-dashboard-layout">
        {/* Large Interactive GIS Road Map */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <MapView
            hazards={hazards}
            selectedPothole={selectedPothole}
            onSelectPothole={handlePotholeClick}
            initialFocus={mapFocus}
          />
        </div>

        {/* Right Detail / Inspection Drawer */}
        <div ref={inspectorRef} style={{ display: 'flex', flexDirection: 'column' }}>
          {selectedPothole ? (
            <PotholeDetailDrawer
              pothole={selectedPothole}
              onClose={() => onSelectPothole(null)}
              onUpdatePothole={onUpdatePothole}
              onViewOnMap={(p) => setMapFocus(p)}
            />
          ) : (
            <div className="pothole-drawer-panel" style={{ height: '100%', padding: '24px 20px', textAlign: 'center', justifyContent: 'center' }}>
              <MapPin size={32} color="var(--border-strong)" style={{ margin: '0 auto 12px' }} />
              <h4 style={{ fontSize: '14px', color: 'var(--text-primary)', marginBottom: '4px' }}>
                 GIS Feature Inspector
              </h4>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5', maxWidth: '240px', margin: '0 auto 16px' }}>
                {hazards.length > 0 
                  ? 'Select any road hazard pin on the map or from the operational stream to review detection telemetry, photographic evidence, and verification details.'
                  : 'No detections available yet. Upload an image in the Detection Lab to run your first pothole detection.'}
              </p>
              {hazards.length > 0 && (
                <button
                  className="btn btn-secondary"
                  style={{ alignSelf: 'center', fontSize: '12px' }}
                  onClick={() => {
                    if (hazards.length > 0) handlePotholeClick(hazards[0]);
                  }}
                >
                  Inspect Most Recent Defect
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Lower Operational Split: Recent Detections & Road Network Summary */}
      <div className="dashboard-lower-grid">
        {/* Recent Detections List */}
        <div className="gov-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: 600 }}>Recent Detections</h3>
              <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Chronological pipeline of automated camera telemetry</p>
            </div>
            <button
              className="btn btn-ghost"
              style={{ fontSize: '12px', padding: '4px 8px' }}
              onClick={() => onNavigate('reports')}
            >
              <span>Full Registry</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {recentDetections.length === 0 ? (
              <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
                <p style={{ marginBottom: '10px' }}>No detections recorded in database yet.</p>
                <button className="btn btn-secondary" style={{ fontSize: '11.5px', margin: '0 auto' }} onClick={() => onNavigate('detection')}>
                  Upload First Inspection Image
                </button>
              </div>
            ) : (
              recentDetections.map((item) => {
                const isRepaired = item.status === 'resolved';
                const sev = item.severity || 'MODERATE';
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                      background: selectedPothole?.id === item.id ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onClick={() => handlePotholeClick(item)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <HazardImageThumbnail
                        imagePath={item.image_path}
                        alt={item.idFormatted || `PTH-${item.id}`}
                        width="34px"
                        height="34px"
                      />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '12px' }}>
                            {item.idFormatted || `PTH-${item.id}`}
                          </span>
                          <span style={{ fontSize: '12.5px', color: 'var(--text-primary)', fontWeight: 500 }}>
                            {item.road_name || item.roadName || 'Road Corridor'}
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          GPS: {Number(item.latitude).toFixed(4)}, {Number(item.longitude).toFixed(4)} • {item.reportedAtFormatted || 'Recent'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {(item.confidence * 100).toFixed(1)}%
                      </span>
                      <button
                        className="btn btn-ghost"
                        style={{ padding: '4px 6px' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePotholeClick(item);
                        }}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Road Corridors Health Index Summary */}
        <div className="gov-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: 600 }}>Corridor Defect Summary</h3>
              <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Defect density across monitored corridors</p>
            </div>
            <button
              className="btn btn-ghost"
              style={{ fontSize: '12px', padding: '4px 8px' }}
              onClick={() => onNavigate('road_network')}
            >
              <span>Corridor Network</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {monitoredCorridors.length === 0 ? (
              <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
                No corridor clusters recorded in database yet.
              </div>
            ) : (
              monitoredCorridors.slice(0, 4).map((road) => {
                const riskColor = road.riskLevel === 'CRITICAL' ? '#dc2626' : (road.riskLevel === 'HIGH' ? '#ea580c' : '#16a34a');
                return (
                  <div key={road.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '8px', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                      <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{road.name}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: riskColor, fontSize: '11px' }}>
                        {road.riskLevel} RISK
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)' }}>
                      <span>{road.potholesCount} Logged Defects ({road.criticalCount} Critical)</span>
                      <span>Avg Conf: {road.avgConfidence}%</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;