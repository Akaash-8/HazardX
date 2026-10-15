import { useState } from 'react';
import { 
  Settings, 
  Sliders, 
  Layers, 
  ShieldAlert, 
  Cpu, 
  Save, 
  CheckCircle2,
  Sun
} from 'lucide-react';
import ProjectTimeline from './components/ProjectTimeline';
import ThemeToggle from './components/ThemeToggle';

function SettingsView() {
  const [confidenceThreshold, setConfidenceThreshold] = useState(65);
  const [criticalDepthThreshold, setCriticalDepthThreshold] = useState(60);
  const [surveyRegion, setSurveyRegion] = useState('Bengaluru Urban Area');
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="page-container" style={{ maxWidth: '900px' }}>
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>System Configuration & GIS Parameters</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Adjust computer vision inference thresholds and spatial reference systems.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Interface Appearance & Theme Preferences */}
        <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sun size={16} color="var(--accent-primary)" />
              <h3 style={{ fontSize: '14px', fontWeight: 600 }}>Interface Appearance & Theme Mode</h3>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Shortcut: [T]</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Display Theme Mode
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', maxWidth: '480px' }}>
                Select light mode for daytime civil inspection or dark obsidian mode for command-center night operations. You can also sync with your operating system preference.
              </p>
            </div>
            <ThemeToggle variant="segmented" />
          </div>
        </div>

        {/* Model Inference Settings */}
        <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
            <Cpu size={16} color="var(--accent-primary)" />
            <h3 style={{ fontSize: '14px', fontWeight: 600 }}>YOLOv8 Computer Vision Pipeline</h3>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px' }}>
              <span style={{ fontWeight: 500 }}>Minimum Confidence Rejection Threshold:</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{confidenceThreshold}%</strong>
            </div>
            <input
              type="range"
              min="40"
              max="90"
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
            />
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Detections falling below this probability will be filtered out as low-confidence noise.
            </p>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px' }}>
              <span style={{ fontWeight: 500 }}>Critical Severity Depth Classification:</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>&ge; {criticalDepthThreshold} mm</strong>
            </div>
            <input
              type="range"
              min="40"
              max="100"
              step="5"
              value={criticalDepthThreshold}
              onChange={(e) => setCriticalDepthThreshold(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
            />
          </div>
        </div>

        {/* Spatial Reference Card */}
        <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
            <Layers size={16} color="var(--text-secondary)" />
            <h3 style={{ fontSize: '14px', fontWeight: 600 }}>Spatial Reference & GIS Parameters</h3>
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Survey Region:
            </label>
            <input
              type="text"
              className="gov-input"
              value={surveyRegion}
              onChange={(e) => setSurveyRegion(e.target.value)}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Spatial Coordinate Reference System (CRS):
            </label>
            <input
              type="text"
              className="gov-input mono"
              value="EPSG:4326 - WGS 84 (GPS Global Geographic)"
              disabled
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            className="btn btn-primary"
            style={{ padding: '8px 18px', fontSize: '13px' }}
            onClick={handleSave}
          >
            {isSaved ? (
              <>
                <CheckCircle2 size={14} color="#16a34a" />
                <span>Configuration Applied</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Save Parameters</span>
              </>
            )}
          </button>
        </div>

        {/* Project Development & Architecture Timeline (Checklist Item 18) */}
        <ProjectTimeline />
      </div>
    </div>
  );
}

export default SettingsView;
