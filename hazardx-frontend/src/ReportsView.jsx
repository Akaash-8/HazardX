import { useState } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  ArrowUpDown, 
  MapPin, 
  Eye, 
  ChevronLeft, 
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  ZoomIn
} from 'lucide-react';
import EmptyStateRoad from './components/EmptyStateRoad';
import { HazardImageThumbnail, ImageLightboxModal } from './utils/imageUtils';

function ReportsView({ hazards = [], onSelectPothole, onViewOnMap }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortField, setSortField] = useState('id'); // 'id', 'confidence', 'date'
  const [sortAsc, setSortAsc] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [enlargedImage, setEnlargedImage] = useState(null);
  const [enlargedMeta, setEnlargedMeta] = useState({});
  const itemsPerPage = 12;

  // Filtering
  const filtered = hazards.filter(item => {
    const sev = item.severity || 'MODERATE';
    const status = item.status || 'detected';

    if (severityFilter !== 'ALL' && sev !== severityFilter) return false;
    if (statusFilter !== 'ALL' && status !== statusFilter) return false;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchId = (item.idFormatted || String(item.id)).toLowerCase().includes(q);
      const matchRoad = (item.roadName || '').toLowerCase().includes(q);
      return matchId || matchRoad;
    }

    return true;
  });

  // Sorting
  const sorted = [...filtered].sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];
    if (sortField === 'date') {
      aVal = new Date(a.reported_at).getTime();
      bVal = new Date(b.reported_at).getTime();
    }
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  // Pagination
  const totalPages = Math.ceil(sorted.length / itemsPerPage) || 1;
  const paginated = sorted.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // CSV Export
  const handleExportCSV = () => {
    const headers = ['Pothole_ID', 'Road_Corridor', 'Latitude', 'Longitude', 'Severity', 'Confidence', 'Status', 'Detected_Date'];
    const rows = sorted.map(h => [
      h.idFormatted || `PTH-${h.id}`,
      `"${h.roadName || 'Road Segment'}"`,
      h.latitude,
      h.longitude,
      h.severity || 'MODERATE',
      `${(h.confidence * 100).toFixed(1)}%`,
      h.status || 'detected',
      h.reportedAtFormatted || 'Recent'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `HazardX_Pothole_Reports_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="page-container">
      {/* Header & Export Toolbar */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Pothole Detection & Defect Registry</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Complete register of verified road surface defects, coordinates, and detection telemetry.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            className="btn btn-secondary"
            onClick={handleExportCSV}
            title="Export filtered records as CSV"
          >
            <Download size={13} />
            <span>Export CSV Dataset</span>
          </button>
        </div>
      </div>

      {/* Enterprise Data Table Card */}
      <div className="gov-table-container">
        {/* Table Filters Toolbar */}
        <div className="gov-table-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '260px' }}>
            <Search size={14} color="var(--text-muted)" />
            <input
              type="text"
              className="gov-input"
              placeholder="Search by ID (e.g. PTH-0112) or road corridor..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              style={{ maxWidth: '420px', fontSize: '12.5px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {/* Severity Filter */}
            <select
              className="gov-select"
              value={severityFilter}
              onChange={(e) => { setSeverityFilter(e.target.value); setCurrentPage(1); }}
              style={{ width: '130px', fontSize: '12px' }}
            >
              <option value="ALL">Severity: All</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MODERATE">Moderate</option>
              <option value="LOW">Low</option>
            </select>

            {/* Status Filter */}
            <select
              className="gov-select"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              style={{ width: '140px', fontSize: '12px' }}
            >
              <option value="ALL">Status: All</option>
              <option value="detected">Detected</option>
              <option value="verified">Verified</option>
              <option value="resolved">Resolved</option>
            </select>

            {/* Sort Field */}
            <button
              className="btn btn-secondary"
              style={{ padding: '6px 10px', fontSize: '12px' }}
              onClick={() => setSortAsc(!sortAsc)}
              title="Toggle Sort Direction"
            >
              <ArrowUpDown size={12} />
              <span>Sort: {sortAsc ? 'Asc' : 'Desc'}</span>
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div style={{ overflowX: 'auto' }}>
          <table className="gov-data-table">
            <thead>
              <tr>
                <th style={{ width: '110px' }}>Pothole ID</th>
                <th style={{ width: '60px' }}>Image</th>
                <th>Road Corridor</th>
                <th>Location (GPS)</th>
                <th style={{ width: '110px' }}>Severity</th>
                <th style={{ width: '90px' }}>Confidence</th>
                <th style={{ width: '80px' }}>Reports</th>
                <th style={{ width: '110px' }}>Status</th>
                <th style={{ width: '110px' }}>Date</th>
                <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ padding: '24px 16px' }}>
                    <EmptyStateRoad
                      title={hazards.length === 0 ? "No Defect Telemetry Recorded" : "No Matching Defects in Filter"}
                      description={hazards.length === 0 
                        ? "No road detections recorded in database. Upload an image in the Detection Lab to analyze defects."
                        : "No road defects match the specified search query or severity filter."}
                    />
                  </td>
                </tr>
              ) : (
                paginated.map((item) => {
                  const isRepaired = item.status === 'resolved';
                  const sev = item.severity || 'MODERATE';
                  return (
                    <tr key={item.id}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {item.idFormatted || `PTH-${item.id}`}
                      </td>
                      <td>
                        <HazardImageThumbnail
                          imagePath={item.image_path}
                          alt={`Defect ${item.idFormatted || item.id}`}
                          width="38px"
                          height="38px"
                          showZoomIcon={Boolean(item.image_path)}
                          onEnlarge={(url) => {
                            setEnlargedImage(url);
                            setEnlargedMeta(item);
                          }}
                        />
                      </td>
                      <td style={{ fontWeight: 500 }}>
                        {item.road_name || item.roadName || 'Unassigned Survey Route'}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        {Number(item.latitude).toFixed(4)}, {Number(item.longitude).toFixed(4)}
                      </td>
                      <td>
                        <span className={`status-pill ${
                          isRepaired ? 'status-healthy' : 
                          (sev === 'CRITICAL' ? 'status-critical' : 
                           (sev === 'HIGH' ? 'status-warning' : 'status-caution'))
                        }`}>
                          {sev}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {(item.confidence * 100).toFixed(1)}%
                      </td>
                      <td>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: (item.observation_count || 1) > 1 ? 'rgba(245, 158, 11, 0.15)' : 'var(--bg-subtle)',
                          color: (item.observation_count || 1) > 1 ? '#d97706' : 'var(--text-secondary)'
                        }}>
                          {item.observation_count || 1} obs
                        </span>
                      </td>
                      <td>
                        <span className={`status-pill ${
                          item.status === 'resolved' ? 'status-healthy' : 
                          (item.status === 'verified' ? 'status-warning' : 'status-neutral')
                        }`}>
                          {item.status || 'detected'}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {item.reportedAtFormatted || 'Recent'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '4px' }}>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '3px 8px', fontSize: '11.5px' }}
                            onClick={() => onSelectPothole(item)}
                            title="Inspect Defect Record"
                          >
                            <Eye size={12} />
                            <span>Inspect</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Toolbar */}
        <div style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)', fontSize: '12px', color: 'var(--text-secondary)' }}>
          <div>
            Showing <strong>{sorted.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}</strong> to <strong>{Math.min(currentPage * itemsPerPage, sorted.length)}</strong> of <strong>{sorted.length}</strong> records
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              className="btn btn-secondary"
              style={{ padding: '4px 8px', fontSize: '11.5px' }}
              onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft size={13} />
              <span>Previous</span>
            </button>
            <span style={{ fontWeight: 600, padding: '0 6px' }}>
              Page {currentPage} of {totalPages}
            </span>
            <button
              className="btn btn-secondary"
              style={{ padding: '4px 8px', fontSize: '11.5px' }}
              onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
            >
              <span>Next</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Full-Size Image Inspection Lightbox */}
      <ImageLightboxModal
        isOpen={Boolean(enlargedImage)}
        imageUrl={enlargedImage}
        metadata={enlargedMeta}
        onClose={() => setEnlargedImage(null)}
      />
    </div>
  );
}

export default ReportsView;
