import { useState, useMemo, useEffect } from 'react';
import { 
  BarChart2, 
  TrendingUp, 
  Clock, 
  Cpu, 
  ShieldAlert, 
  CheckCircle2, 
  Calendar,
  Layers,
  ArrowUpRight,
  Info,
  GitMerge,
  CopyCheck,
  SearchCheck,
  Compass
} from 'lucide-react';
import { deriveCorridorsFromHazards } from './data/infrastructureData';
import { fetchDuplicateAnalyticsStats } from './api';

function AnalyticsView({ hazards = [] }) {
  const [timeRange, setTimeRange] = useState('ALL');
  const [dedupStats, setDedupStats] = useState(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadStats() {
      try {
        setIsLoadingStats(true);
        const data = await fetchDuplicateAnalyticsStats();
        if (isMounted) setDedupStats(data);
      } catch (err) {
        console.warn('Could not load duplicate stats:', err);
      } finally {
        if (isMounted) setIsLoadingStats(false);
      }
    }
    loadStats();
    return () => { isMounted = false; };
  }, []);

  // Compute real severity breakdown from database records
  const severityDistribution = useMemo(() => {
    const total = hazards.length;
    if (total === 0) return [];

    const critical = hazards.filter(h => h.severity === 'CRITICAL' || h.confidence >= 0.82).length;
    const high = hazards.filter(h => h.severity === 'HIGH' || (h.confidence >= 0.70 && h.confidence < 0.82)).length;
    const moderate = hazards.filter(h => (h.severity === 'MODERATE' || !h.severity) && h.confidence >= 0.50 && h.confidence < 0.70).length;
    const low = hazards.filter(h => h.severity === 'LOW' || h.confidence < 0.50).length;

    return [
      { label: 'Critical Severity (Confidence ≥82%)', count: critical, pct: Math.round((critical / total) * 100), color: '#dc2626' },
      { label: 'High Severity (Confidence 70–82%)', count: high, pct: Math.round((high / total) * 100), color: '#ea580c' },
      { label: 'Moderate Severity (Confidence 50–70%)', count: moderate, pct: Math.round((moderate / total) * 100), color: '#d97706' },
      { label: 'Low Severity (Confidence <50%)', count: low, pct: Math.round((low / total) * 100), color: '#ca8a04' }
    ];
  }, [hazards]);

  // Compute real chronological monthly progression from actual reported_at dates
  const monthlyTrend = useMemo(() => {
    if (hazards.length === 0) return [];

    const monthMap = new Map();
    hazards.forEach(h => {
      if (!h.reported_at) return;
      const d = new Date(h.reported_at);
      const key = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      if (!monthMap.has(key)) {
        monthMap.set(key, { month: key, count: 0, verified: 0, time: d.getTime() });
      }
      const entry = monthMap.get(key);
      entry.count += 1;
      if (h.status === 'verified' || h.status === 'resolved') {
        entry.verified += 1;
      }
    });

    return Array.from(monthMap.values()).sort((a, b) => a.time - b.time);
  }, [hazards]);

  // Compute genuine corridor defect distribution from real records
  const corridorStats = useMemo(() => {
    return deriveCorridorsFromHazards(hazards);
  }, [hazards]);

  const totalHazards = hazards.length;
  const verifiedCount = hazards.filter(h => h.status === 'verified' || h.status === 'resolved').length;
  const verificationRate = totalHazards > 0 ? ((verifiedCount / totalHazards) * 100).toFixed(1) : '0.0';
  const networkMeanConfidence = totalHazards > 0 
    ? ((hazards.reduce((sum, h) => sum + (h.confidence || 0), 0) / totalHazards) * 100).toFixed(1)
    : '0.0';

  if (hazards.length === 0) {
    return (
      <div className="page-container">
        <div className="section-header">
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Road Defect & Surface Analytics</h2>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Defect distribution and empirical confidence telemetry derived from database records.
            </p>
          </div>
        </div>

        <div className="gov-card" style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <BarChart2 size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
            No Detection Analytics Available
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto', lineHeight: '1.5' }}>
            Analytics are generated dynamically from stored inspection records. Upload images to the Detection Lab to populate real defect curves.
          </p>
        </div>
      </div>
    );
  }

  const maxMonthCount = monthlyTrend.reduce((max, m) => Math.max(max, m.count), 1);

  return (
    <div className="page-container">
      {/* View Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Pothole & Defect Telemetry Analytics</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Real-time defect patterns and empirical confidence curves derived from {totalHazards} spatial records.
          </p>
        </div>
      </div>

      {/* Deduplication & Telemetry Integrity Strip */}
      <div className="gov-card" style={{ padding: '16px 20px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <GitMerge size={16} color="var(--primary-color)" />
            <h3 style={{ fontSize: '13.5px', fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
              Hazard Telemetry Deduplication & Canonical Integrity
            </h3>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '2px 8px', borderRadius: '4px', fontFamily: 'var(--font-mono)' }}>
            Spatial Radius: {dedupStats?.duplicate_radius_meters || 15}m • Vision: dHash + ORB + HSV 3D
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div style={{ padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Unique Physical Potholes</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
              {dedupStats?.unique_potholes_count ?? totalHazards}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Distinct canonical map hazards
            </div>
          </div>

          <div style={{ padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Telemetry Observations</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#0284c7', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
              {dedupStats?.total_observations_count ?? totalHazards}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Raw community reports collected
            </div>
          </div>

          <div style={{ padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Duplicates Linked</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#16a34a', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
              {dedupStats?.duplicates_linked_count ?? 0}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Merged observations
            </div>
          </div>

          <div style={{ padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Deduplication Rate</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#d97706', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
              {dedupStats?.deduplication_rate_percent ?? 0}%
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Map bloat prevented
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="analytics-grid">
        {/* Chart 1: Potholes Detected vs Verified Over Time */}
        <div className="chart-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '13.5px', fontWeight: 600 }}>Potholes Detected vs. Verified Over Time</h3>
              <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Chronological progression (Actual Database Telemetry)</p>
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', background: '#1e293b', borderRadius: '1px' }}></span> Detected
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', background: '#16a34a', borderRadius: '1px' }}></span> Verified
              </span>
            </div>
          </div>

          {/* SVG Bar Chart */}
          <div style={{ padding: '10px 0', height: '220px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', borderBottom: '1px solid var(--border-medium)', gap: '12px' }}>
            {monthlyTrend.map((m, i) => {
              const detectedHeight = (m.count / maxMonthCount) * 170;
              const verifiedHeight = (m.verified / maxMonthCount) * 170;

              return (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                  <div style={{ display: 'flex', gap: '3px', alignItems: 'flex-end', width: '100%', justifyContent: 'center' }}>
                    {/* Detected Bar */}
                    <div 
                      style={{ 
                        width: '16px', 
                        height: `${Math.max(detectedHeight, 4)}px`, 
                        background: '#1e293b', 
                        borderRadius: '2px 2px 0 0' 
                      }}
                      title={`${m.month}: ${m.count} Detected`}
                    />
                    {/* Verified Bar */}
                    <div 
                      style={{ 
                        width: '16px', 
                        height: `${Math.max(verifiedHeight, 0)}px`, 
                        background: '#16a34a', 
                        borderRadius: '2px 2px 0 0' 
                      }}
                      title={`${m.month}: ${m.verified} Verified`}
                    />
                  </div>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' }}>
                    {m.month.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
            <span>Verification Rate: <strong>{verificationRate}%</strong></span>
            <span>Unresolved Defects: <strong>{totalHazards - verifiedCount}</strong></span>
          </div>
        </div>

        {/* Chart 2: Potholes by Severity Distribution */}
        <div className="chart-card">
          <div>
            <h3 style={{ fontSize: '13.5px', fontWeight: 600 }}>Defect Distribution by Severity Tier</h3>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Empirical categorization from model confidence and severity ratings</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '6px' }}>
            {severityDistribution.map((sev, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{sev.label}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {sev.count} ({sev.pct}%)
                  </span>
                </div>
                <div style={{ height: '8px', background: 'var(--bg-subtle)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${sev.pct}%`, background: sev.color, borderRadius: '3px' }}></div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ padding: '8px 12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', fontSize: '11px', color: 'var(--text-secondary)', marginTop: 'auto' }}>
            Severity tiers are derived directly from the YOLO model detection confidence scores.
          </div>
        </div>

        {/* Chart 3: Potholes by Road Corridor */}
        <div className="chart-card">
          <div>
            <h3 style={{ fontSize: '13.5px', fontWeight: 600 }}>Defect Density by Corridor</h3>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Registered defects per road route</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {corridorStats.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                No corridors registered with logged defects yet.
              </div>
            ) : (
              corridorStats.slice(0, 5).map((road) => (
                <div key={road.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{road.name}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Risk: {road.riskLevel} • {road.criticalCount} Critical</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {road.potholesCount} defects
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chart 4: Detection Confidence by Corridor */}
        <div className="chart-card">
          <div>
            <h3 style={{ fontSize: '13.5px', fontWeight: 600 }}>Detection Confidence by Corridor</h3>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Mean YOLOv8 inference confidence across surveyed routes</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {corridorStats.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                No corridor confidence telemetry available yet.
              </div>
            ) : (
              corridorStats.slice(0, 5).map((item, idx) => (
                <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{item.name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{item.avgConfidence}%</span>
                  </div>
                  <div style={{ height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        height: '100%', 
                        width: `${item.avgConfidence}%`, 
                        background: item.avgConfidence >= 80 ? '#16a34a' : '#0284c7',
                        borderRadius: '3px' 
                      }} 
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
            <span>Network Mean Confidence: <strong>{networkMeanConfidence}%</strong></span>
            <span style={{ color: '#16a34a', fontWeight: 600 }}>Empirical Metric</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AnalyticsView;
