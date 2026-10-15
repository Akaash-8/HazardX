import { useState, useMemo } from 'react';
import { 
  Compass, 
  AlertTriangle, 
  Calendar, 
  Activity, 
  CheckCircle2, 
  ArrowRight,
  TrendingDown,
  Layers,
  Wrench,
  ShieldCheck,
  MapPin
} from 'lucide-react';
import { deriveCorridorsFromHazards } from './data/infrastructureData';

function RoadNetworkView({ hazards = [], onNavigateToMap, onSelectPothole }) {
  const corridors = useMemo(() => {
    return deriveCorridorsFromHazards(hazards);
  }, [hazards]);

  const [selectedRoad, setSelectedRoad] = useState(corridors[0] || null);

  // Update selected road if list changes
  const activeRoad = selectedRoad || corridors[0] || null;

  const roadDefects = useMemo(() => {
    if (!activeRoad) return [];
    return hazards.filter(h => (h.road_name || h.roadName) === activeRoad.name);
  }, [hazards, activeRoad]);

  if (corridors.length === 0) {
    return (
      <div className="page-container">
        <div className="section-header">
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Road Asset Corridor Monitoring</h2>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Empirical corridor defect density derived from registered survey routes.
            </p>
          </div>
        </div>

        <div className="gov-card" style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <Compass size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
            No Monitored Corridors Registered
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto', lineHeight: '1.5' }}>
            Road corridors are dynamically indexed when defect detections with road designations are saved to the database.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* View Title */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Road Asset Corridor Monitoring</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Real-time corridor defect density derived from {hazards.length} spatial database records.
          </p>
        </div>
      </div>

      <div className="road-network-layout">
        {/* Left: Road Corridors Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Monitored Corridors ({corridors.length})
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {corridors.map((road) => {
              const isSelected = activeRoad?.id === road.id;
              const riskColor = road.riskLevel === 'CRITICAL' ? '#dc2626' : (road.riskLevel === 'HIGH' ? '#ea580c' : '#16a34a');

              return (
                <div
                  key={road.id}
                  className={`gov-card road-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedRoad(road)}
                  style={{ cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', background: 'var(--bg-subtle)', padding: '2px 6px', borderRadius: '3px', border: '1px solid var(--border-medium)' }}>
                          {road.code}
                        </span>
                        <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {road.name}
                        </h4>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Mean Model Confidence: <strong>{road.avgConfidence}%</strong>
                      </div>
                    </div>

                    <span className={`status-pill ${
                      road.riskLevel === 'CRITICAL' ? 'status-critical' : 
                      (road.riskLevel === 'HIGH' ? 'status-warning' : 'status-caution')
                    }`}>
                      {road.riskLevel} RISK
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: 'var(--text-secondary)', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
                    <span>Active Defects: <strong style={{ color: 'var(--text-primary)' }}>{road.potholesCount}</strong> ({road.criticalCount} Critical)</span>
                    <span>Last Survey: <strong>{road.lastInspection}</strong></span>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>Inspect &rarr;</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Road Condition Detail View */}
        {activeRoad && (
          <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
              <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>
                Corridor Registry Dossier
              </span>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px' }}>
                {activeRoad.name}
              </h3>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ padding: '10px', background: 'var(--bg-subtle)', borderRadius: '4px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Total Logged Defects</div>
                <div style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {activeRoad.potholesCount}
                </div>
              </div>
              <div style={{ padding: '10px', background: 'var(--bg-subtle)', borderRadius: '4px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Critical Defects</div>
                <div style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#dc2626' }}>
                  {activeRoad.criticalCount}
                </div>
              </div>
            </div>

            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
              Recent Defect Segments on Route ({roadDefects.length})
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '300px', overflowY: 'auto' }}>
              {roadDefects.slice(0, 8).map(d => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', background: 'var(--bg-subtle)', borderRadius: '4px', fontSize: '11.5px' }}>
                  <div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>PTH-{String(d.id).padStart(4, '0')}</span>
                    <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>
                      ({Number(d.latitude).toFixed(3)}, {Number(d.longitude).toFixed(3)})
                    </span>
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#dc2626' }}>
                    {(d.confidence * 100).toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>

            {onNavigateToMap && (
              <button
                className="btn btn-primary"
                style={{ marginTop: 'auto', padding: '9px', fontSize: '12px' }}
                onClick={() => onNavigateToMap('dashboard')}
              >
                <MapPin size={13} />
                <span>View Route Hazards on Map</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default RoadNetworkView;
