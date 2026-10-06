import { useState } from 'react';
import './App.css';
import MapView from './MapView';

function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState('upload');

  const handleFileChange = (event) => {
    setSelectedFile(event.target.files[0]);
    setResult(null); // clear old results when a new file is picked
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setLoading(true);

    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('latitude', position.coords.latitude);
        formData.append('longitude', position.coords.longitude);

        const response = await fetch('http://127.0.0.1:8000/detect', {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Server responded with status ${response.status}`);
        }

        const data = await response.json();
        console.log('Response data:', data);
        setResult(data);
      } catch (error) {
        console.error('Upload failed:', error);
        alert('Something went wrong: ' + error.message);
      } finally {
        setLoading(false);
      }
    }, (error) => {
      console.error('Geolocation error:', error);
      alert('Location access is needed to report a hazard.');
      setLoading(false);
    });
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <h1 style={{ textAlign: 'center' }}>HazardX</h1>

      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <button onClick={() => setView('upload')}>Report a Hazard</button>
        <button onClick={() => setView('map')} style={{ marginLeft: '10px' }}>View Map</button>
      </div>

      {view === 'upload' && (
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <p>Upload a photo of a road hazard to report it.</p>
          <input type="file" accept="image/*" onChange={handleFileChange} />
          <br /><br />
          <button onClick={handleUpload} disabled={!selectedFile || loading}>
            {loading ? 'Analyzing...' : 'Upload & Detect'}
          </button>
          {result && (
            <div style={{ marginTop: '30px' }}>
              <h2>{result.message}</h2>
              <p>Hazards found: {result.hazard_count}</p>
              <ul>
                {result.detections.map((d, i) => (
                  <li key={i}>{d.class} — {(d.confidence * 100).toFixed(1)}% confidence</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {view === 'map' && <MapView />}
    </div>
  );
}

export default App;