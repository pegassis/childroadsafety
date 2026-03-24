import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { saveComplaint, getComplaints, processEmailQueue, getEmailQueue } from '../firebase/firebaseConfig';

// same authority list as dashboard
const authorities = [
  { name: 'Police', email: 'christepherbiju@gmail.com' },
  { name: 'Traffic Dept', email: 'leoleen6@gmail.com' },
  { name: 'Child Welfare', email: 'christepherbiju@gmail.com' }
];

export function RegisterComplaint() {
  const navigate = useNavigate();
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [authorityEmail, setAuthorityEmail] = useState(authorities[0].email);
  const [complaints, setComplaints] = useState<Array<any>>([]);
  const [emailQueue, setEmailQueue] = useState<Array<any>>([]);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  // allow manual override of coordinates
  const [latitude, setLatitude] = useState<number | ''>('');
  const [longitude, setLongitude] = useState<number | ''>('');
  const [manualLocation, setManualLocation] = useState('');

  const [gpsStatus, setGpsStatus] = useState<'loading' | 'success' | 'error' | 'denied'>('loading');

  // load existing complaints and email queue
  useEffect(() => {
    const saved = getComplaints();
    setComplaints(saved);
    const queue = getEmailQueue();
    setEmailQueue(queue);
  }, []);

  // get current position when page loads
  useEffect(() => {
    if (navigator.geolocation) {
      setGpsStatus('loading');
      
      const geoOptions = {
        enableHighAccuracy: true,
        timeout: 10000, // 10 second timeout
        maximumAge: 300000 // Accept cached position up to 5 minutes old
      };

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setLatitude(pos.coords.latitude);
          setLongitude(pos.coords.longitude);
          setGpsStatus('success');
          console.log('📍 GPS location obtained:', pos.coords.latitude, pos.coords.longitude);
        },
        (err) => {
          console.error('Unable to get location for complaint:', err);
          setGpsStatus(err.code === 1 ? 'denied' : 'error');
          
          // If GPS fails, show helpful message but don't block the user
          if (err.code === 1) {
            alert('GPS access denied. You can still file a complaint by entering coordinates manually.');
          } else {
            alert('GPS unavailable. You can enter location coordinates manually to file your complaint.');
          }
        },
        geoOptions
      );
    } else {
      setGpsStatus('error');
      alert('GPS not supported on this device. Please enter location coordinates manually.');
    }
  }, []);

  const handlePhotoChange = (file: File | null) => {
    setPhotoFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setPhotoPreview(null);
    }
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      alert('Please describe the issue.');
      return;
    }
    
    // Allow submission if either GPS coordinates OR manual location description is provided
    const hasCoordinates = latitude !== '' && longitude !== '';
    const hasLocationDesc = manualLocation.trim() !== '';
    
    if (!hasCoordinates && !hasLocationDesc) {
      alert('Please provide either GPS coordinates or a location description.');
      return;
    }
    
    // If coordinates are missing but location description exists, use default coordinates
    let finalLat = Number(latitude);
    let finalLng = Number(longitude);
    
    if (!hasCoordinates && hasLocationDesc) {
      // Use a default location if only description is provided
      finalLat = 9.9312; // Default to Kochi area
      finalLng = 76.2673;
      console.log('Using default coordinates since GPS not available');
    }

    const id = `c_${Date.now()}`;
    const complaint = {
      id,
      description,
      locationDesc: manualLocation.trim() || undefined,
      photoBase64: photoPreview || '',
      lat: finalLat,
      lng: finalLng,
      timestamp: new Date().toISOString(),
      authorityEmail
    };

    try {
      const result = await saveComplaint(complaint);
      setComplaints(prev => [...prev, complaint]);
      setDescription('');
      setPhotoFile(null);
      setPhotoPreview(null);
      setAuthorityEmail(authorities[0].email);
      setManualLocation('');

      if (result?.emailSent) {
        alert('✅ Complaint registered and email sent to authority via FormSubmit!');
      } else if (result?.queued) {
        alert('✅ Complaint registered! Email queued for automatic retry via FormSubmit.\n\nCheck your authority email in a few minutes.');
      } else {
        alert('✅ Complaint registered! Email delivery is being processed via FormSubmit.\n\nCheck console for details.');
      }
    } catch (error) {
      console.error('Failed to save complaint:', error);
      alert('❌ Failed to save complaint. Please check console for details.');
    }
  };

  const handleProcessQueue = async () => {
    try {
      await processEmailQueue();
      const updatedQueue = getEmailQueue();
      setEmailQueue(updatedQueue);
      alert('✅ Email queue processed! Check console for results.');
    } catch (error) {
      console.error('Failed to process email queue:', error);
      alert('❌ Failed to process email queue. Check console for details.');
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-xl font-bold text-gray-800">Register Complaint</h1>
            <button
              onClick={() => navigate('/driver-dashboard')}
              className="px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition"
            >
              ← Back to Dashboard
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        <div className="max-w-3xl mx-auto bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">File a New Complaint</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Issue Description</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="Describe pothole, heavy traffic, etc."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Authority</label>
              <select
                value={authorityEmail}
                onChange={e => setAuthorityEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                {authorities.map(a => (
                  <option key={a.email} value={a.email}>{a.name} ({a.email})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Photo (optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={e => handlePhotoChange(e.target.files ? e.target.files[0] : null)}
                className="w-full"
              />
              {photoPreview && <img src={photoPreview} alt="preview" className="mt-2 max-h-40 object-contain" />}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location (address or coords)
                  {gpsStatus === 'loading' && <span className="ml-2 text-blue-600">📍 Detecting GPS...</span>}
                  {gpsStatus === 'success' && <span className="ml-2 text-green-600">📍 GPS Active</span>}
                  {gpsStatus === 'error' && <span className="ml-2 text-orange-600">⚠️ GPS Unavailable</span>}
                  {gpsStatus === 'denied' && <span className="ml-2 text-red-600">🚫 GPS Denied</span>}
                </label>
                <input
                  type="text"
                  value={manualLocation}
                  onChange={e => setManualLocation(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="Type the location here (e.g. Main St, Kochi) - OR use GPS coordinates below"
                />
                {location && (
                  <p className="text-xs text-gray-600 mt-1">GPS detected: {location.lat.toFixed(5)}, {location.lng.toFixed(5)}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Latitude {gpsStatus === 'success' ? '(auto-filled)' : '(optional)'}
                  </label>
                  <input
                    type="number"
                    value={latitude}
                    onChange={e => setLatitude(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="e.g. 9.9312"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Longitude {gpsStatus === 'success' ? '(auto-filled)' : '(optional)'}
                  </label>
                  <input
                    type="number"
                    value={longitude}
                    onChange={e => setLongitude(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="e.g. 76.2673"
                  />
                </div>
              </div>
              <p className="text-xs text-gray-500">
                💡 You can provide either GPS coordinates OR a location description (or both)
              </p>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={handleSubmit}
                className="px-5 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition"
              >
                Submit Complaint
              </button>
              {emailQueue.length > 0 && (
                <button
                  onClick={handleProcessQueue}
                  className="px-5 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
                >
                  Process {emailQueue.length} Queued Email{emailQueue.length !== 1 ? 's' : ''}
                </button>
              )}
            </div>
          </div>
        </div>

        {complaints.length > 0 && (
          <div className="max-w-3xl mx-auto mt-8">
            <h3 className="text-lg font-semibold mb-2">Previously Filed Complaints</h3>
            <div className="space-y-4">
              {complaints.map(c => (
                <div key={c.id} className="bg-white p-4 rounded-lg shadow">
                  <p className="text-sm font-medium">{new Date(c.timestamp).toLocaleString()}</p>
                  {c.locationDesc && <p className="text-xs text-gray-500">Location: {c.locationDesc}</p>}
                  <p className="mt-1">{c.description}</p>
                  <p className="text-xs text-gray-500 mt-1">To: {c.authorityEmail}</p>
                  {c.photoBase64 && <img src={c.photoBase64} alt="complaint" className="mt-2 max-h-32 object-contain" />}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
