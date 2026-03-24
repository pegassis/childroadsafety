import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { auth, firestore, getCurrentUser } from '../firebase/firebaseConfig';
import { MapPin, AlertCircle, CheckCircle, LogOut, Activity, RefreshCw, User } from 'lucide-react';

export function ChildDashboard() {
  const [locationStatus, setLocationStatus] = useState<'disabled' | 'inactive' | 'active' | 'denied' | 'error' | 'simulated'>('disabled');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [updateCount, setUpdateCount] = useState(0);
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const updateIntervalRef = useRef<number | null>(null);
  const latestPositionRef = useRef<{ lat: number; lng: number } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is logged in
    const user = getCurrentUser();
    if (!user) {
      console.log('⚠️ No user logged in, redirecting to login...');
      navigate('/');
      return;
    }

    console.log('👤 User logged in:', user);
    // Don't auto-request location permission - wait for user to click enable GPS

    // Cleanup on unmount
    return () => {
      stopLocationTracking();
    };
  }, [navigate]);

  const requestLocationPermission = () => {
    console.log('📍 Requesting location permission...');
    setErrorMessage('');

    if (!navigator.geolocation) {
      const msg = 'Geolocation is not supported by this browser. Please use a modern browser or enable location services.';
      console.error('❌', msg);
      setErrorMessage(msg);
      setLocationStatus('error');
      // Auto-enable simulation mode as fallback
      setTimeout(() => {
        startSimulationMode();
      }, 2000);
      return;
    }

    // Check if we're in a secure context (HTTPS or localhost)
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      const msg = 'Location services require a secure connection (HTTPS). Please use Simulation Mode for testing.';
      console.error('❌', msg);
      setErrorMessage(msg);
      setLocationStatus('error');
      setTimeout(() => {
        startSimulationMode();
      }, 2000);
      return;
    }

    // First, request permission using getCurrentPosition to trigger permission prompt
    navigator.geolocation.getCurrentPosition(
      (position) => {
        console.log('✅ Initial location permission granted');
        handleLocationSuccess(position);
        startWatchingPosition();
      },
      (error) => {
        console.error('❌ Initial location error:', {
          code: error.code,
          message: error.message,
          PERMISSION_DENIED: error.PERMISSION_DENIED,
          POSITION_UNAVAILABLE: error.POSITION_UNAVAILABLE,
          TIMEOUT: error.TIMEOUT
        });
        handleLocationError(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000, // Increased timeout
        maximumAge: 30000 // Allow cached positions up to 30 seconds old
      }
    );
  };

  const startWatchingPosition = () => {
    console.log('📡 Starting continuous GPS tracking with watchPosition...');
    
    // Start watching position with high accuracy
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        console.log("Latitude:", latitude);
        console.log("Longitude:", longitude);
        console.log("Full position data:", {
          latitude,
          longitude,
          accuracy: position.coords.accuracy,
          altitude: position.coords.altitude,
          altitudeAccuracy: position.coords.altitudeAccuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: new Date(position.timestamp).toISOString()
        });
        
        // Update the location in state and transmit to Firestore
        handleLocationSuccess(position);
      },
      (error) => {
        console.error("Location error:", error);
        handleLocationError(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );

    console.log('✅ Location watch started with ID:', watchIdRef.current);
  };

  const handleLocationSuccess = (position: GeolocationPosition) => {
    const { latitude, longitude } = position.coords;
    
    console.log('📍 Location received:', {
      latitude,
      longitude,
      accuracy: position.coords.accuracy,
      timestamp: new Date(position.timestamp).toISOString()
    });

    const newLocation = { lat: latitude, lng: longitude };
    setCurrentLocation(newLocation);
    latestPositionRef.current = newLocation;
    setLocationStatus('active');
    setErrorMessage('');

    // Set up interval to send updates every 5 seconds
    if (!updateIntervalRef.current) {
      updateIntervalRef.current = setInterval(() => {
        const currentPos = latestPositionRef.current;
        if (currentPos) {
          sendLocationToFirestore(currentPos.lat, currentPos.lng);
        }
      }, 5000);
      
      // Send first update immediately
      sendLocationToFirestore(latitude, longitude);
    }
  };

  const handleLocationError = (error: GeolocationPositionError) => {
    let errorMsg = '';

    console.error('❌ Location error details:', {
      code: error.code,
      message: error.message,
      PERMISSION_DENIED: GeolocationPositionError.PERMISSION_DENIED,
      POSITION_UNAVAILABLE: GeolocationPositionError.POSITION_UNAVAILABLE,
      TIMEOUT: GeolocationPositionError.TIMEOUT
    });

    // Check if it's a permissions policy error
    if (error.message && error.message.includes('permissions policy')) {
      errorMsg = 'Geolocation is disabled in this environment. Switching to Simulation Mode automatically...';
      console.log('❌ Permissions policy blocks geolocation - starting simulation mode');
      setLocationStatus('error');
      setErrorMessage(errorMsg);
      // Automatically enable simulation mode
      setTimeout(() => {
        startSimulationMode();
      }, 2000);
      return;
    }

    switch (error.code) {
      case GeolocationPositionError.PERMISSION_DENIED:
        errorMsg = 'Location permission denied. Please click "Allow" when your browser asks for location access, or use Simulation Mode.';
        console.log('❌ Location permission denied');
        setLocationStatus('denied');
        // Offer simulation mode as alternative
        setTimeout(() => {
          if (confirm('Location access denied. Would you like to use Simulation Mode instead?')) {
            startSimulationMode();
          }
        }, 1000);
        break;
      case GeolocationPositionError.POSITION_UNAVAILABLE:
        errorMsg = 'Location information unavailable. Please check your device GPS settings and try again, or use Simulation Mode.';
        console.log('❌ Location information unavailable');
        setLocationStatus('error');
        break;
      case GeolocationPositionError.TIMEOUT:
        errorMsg = 'Location request timed out. Please check your internet connection and try again, or use Simulation Mode.';
        console.log('❌ Location request timed out');
        setLocationStatus('error');
        break;
      default:
        errorMsg = `Location error: ${error.message}. Please try again or use Simulation Mode.`;
        setLocationStatus('error');
    }

    setErrorMessage(errorMsg);
  };

  const sendLocationToFirestore = async (lat: number, lng: number) => {
    const user = getCurrentUser();
    if (!user) {
      console.error('❌ No user found, cannot send location');
      return;
    }

    try {
      // Extract child's name from email (before @)
      const childName = user.email ? user.email.split('@')[0] : 'Unknown Child';
      
      const locationData = {
        child_id: user.email, // Use the child ID from login
        name: childName, // Store child's name
        latitude: lat,
        longitude: lng,
        timestamp: new Date().toISOString()
      };

      console.log('🚀 Sending location update to Firestore...', locationData);

      // Store in localStorage as backup
      const localStorageKey = `firestore_children_locations_${user.email}`;
      localStorage.setItem(localStorageKey, JSON.stringify({
        latitude: lat,
        longitude: lng,
        timestamp: new Date().toISOString()
      }));

      // Send to Firestore
      await firestore
        .collection('children_locations')
        .doc(user.email) // Use child_id as document ID
        .set(locationData);

      setLastUpdate(new Date());
      setUpdateCount(prev => prev + 1);

      console.log(`✅ Location update #${updateCount + 1} sent successfully`);
    } catch (error) {
      console.error('❌ Error sending location to Firestore:', error);
      // Still store in localStorage even if Firestore fails
      try {
        const localStorageKey = `firestore_children_locations_${user.email}`;
        localStorage.setItem(localStorageKey, JSON.stringify({
          latitude: lat,
          longitude: lng,
          timestamp: new Date().toISOString()
        }));
        console.log('💾 Location stored in localStorage as backup');
      } catch (localStorageError) {
        console.error('❌ Error storing in localStorage:', localStorageError);
      }
    }
  };

  const stopLocationTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      console.log('🛑 Location tracking stopped');
    }
    
    if (updateIntervalRef.current) {
      clearInterval(updateIntervalRef.current);
      updateIntervalRef.current = null;
      console.log('🛑 Update interval cleared');
    }
  };

  const handleLogout = async () => {
    console.log('🔓 Logging out...');
    stopLocationTracking();
    await auth.signOut();
    navigate('/');
  };

  const enableGPS = () => {
    console.log('🚀 Enabling GPS location sharing...');
    requestLocationPermission();
  };

  const handleRetry = () => {
    console.log('🔄 Retrying location permission request...');
    requestLocationPermission();
  };

  const toggleSimulationMode = () => {
    setIsSimulationMode(!isSimulationMode);
    if (isSimulationMode) {
      stopLocationTracking();
      setLocationStatus('inactive');
    } else {
      requestLocationPermission();
    }
  };

  const startSimulationMode = () => {
    setIsSimulationMode(true);
    setLocationStatus('simulated');
    // Simulate location updates in Kerala area
    const simulateLocation = () => {
      // Use Kerala coordinates (around Thiruvananthapuram area)
      const baseLat = 8.5241; // Thiruvananthapuram latitude
      const baseLng = 76.9366; // Thiruvananthapuram longitude
      const lat = baseLat + (Math.random() - 0.5) * 0.01; // Random within ~1km
      const lng = baseLng + (Math.random() - 0.5) * 0.01; // Random within ~1km
      const newLocation = { lat, lng };
      setCurrentLocation(newLocation);
      latestPositionRef.current = newLocation;
      setLocationStatus('active');
      setErrorMessage('');

      // Set up interval to send updates every 5 seconds
      if (!updateIntervalRef.current) {
        updateIntervalRef.current = setInterval(() => {
          const currentPos = latestPositionRef.current;
          if (currentPos) {
            sendLocationToFirestore(currentPos.lat, currentPos.lng);
          }
        }, 5000);
      }
    };
  };

  return (
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-800">Child Dashboard</h1>
                  <p className="text-sm text-gray-600">Location sharing active</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto p-4 py-8">
        {/* Status Card */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
          {locationStatus === 'disabled' && (
            <div className="text-center">
              <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-10 h-10 text-yellow-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">GPS Not Enabled</h2>
              <p className="text-gray-600 mb-6">
                To ensure your safety, please enable GPS location sharing so drivers can track your location.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-2 justify-center mb-2">
                  <AlertCircle className="w-5 h-5 text-yellow-600" />
                  <span className="text-sm font-medium text-yellow-800">Important</span>
                </div>
                <p className="text-sm text-yellow-700">
                  GPS must be enabled for live location tracking. Your location will be shared securely with authorized drivers only.
                </p>
              </div>
              <div className="space-y-3">
                <button
                  onClick={enableGPS}
                  className="inline-flex items-center gap-2 px-8 py-3 bg-green-600 text-white text-lg font-semibold rounded-lg hover:bg-green-700 transition shadow-lg block w-full"
                >
                  <MapPin className="w-5 h-5" />
                  <span>Enable GPS Location</span>
                </button>
                <button
                  onClick={startSimulationMode}
                  className="inline-flex items-center gap-2 px-8 py-3 bg-blue-600 text-white text-lg font-semibold rounded-lg hover:bg-blue-700 transition shadow-lg block w-full"
                >
                  <Activity className="w-5 h-5" />
                  <span>Use Simulation Mode</span>
                </button>
              </div>
              <p className="text-sm text-gray-500 mt-4">
                You will be prompted to allow location access in your browser, or use Simulation Mode for testing.
              </p>
            </div>
          )}

          {locationStatus === 'active' && (
            <div className="text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Location Sharing Active</h2>
              <p className="text-gray-600 mb-6">Your location is being shared with nearby drivers for safety</p>
              
              {currentLocation && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 inline-block">
                  <div className="flex items-center gap-2 justify-center mb-2">
                    <Activity className="w-4 h-4 text-green-600" />
                    <span className="text-sm font-medium text-green-800">Live Tracking</span>
                  </div>
                  <div className="text-xs text-green-700 space-y-1">
                    <p>Latitude: {currentLocation.lat.toFixed(6)}</p>
                    <p>Longitude: {currentLocation.lng.toFixed(6)}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {locationStatus === 'denied' && (
            <div className="text-center">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-10 h-10 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Permission Denied</h2>
              <p className="text-red-600 font-medium mb-4">
                Location permission is required for safety tracking.
              </p>
              {errorMessage && (
                <p className="text-sm text-gray-600 mb-4">
                  {errorMessage}
                </p>
              )}
              <div className="space-y-3">
                <button
                  onClick={handleRetry}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition mr-3"
                >
                  <RefreshCw className="w-5 h-5" />
                  <span>Try Again</span>
                </button>
                <button
                  onClick={startSimulationMode}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                >
                  <MapPin className="w-5 h-5" />
                  <span>Use Simulation Mode</span>
                </button>
              </div>
              <p className="text-sm text-gray-500 mt-4">
                Simulation Mode allows you to test the app without real GPS location.
              </p>
            </div>
          )}

          {locationStatus === 'error' && (
            <div className="text-center">
              <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-10 h-10 text-orange-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Location Error</h2>
              <p className="text-orange-600 font-medium mb-4">
                Unable to retrieve your location
              </p>
              {errorMessage && (
                <p className="text-sm text-gray-600 mb-4">
                  {errorMessage}
                </p>
              )}
              <div className="space-y-3">
                <button
                  onClick={handleRetry}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition mr-3"
                >
                  <RefreshCw className="w-5 h-5" />
                  <span>Retry</span>
                </button>
                <button
                  onClick={startSimulationMode}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                >
                  <MapPin className="w-5 h-5" />
                  <span>Use Simulation Mode</span>
                </button>
              </div>
              <p className="text-sm text-gray-500 mt-4">
                Simulation Mode allows you to test location sharing without real GPS.
              </p>
            </div>
          )}

          {locationStatus === 'inactive' && (
            <div className="text-center">
              <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-spin">
                <RefreshCw className="w-10 h-10 text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Enabling GPS...</h2>
              <p className="text-gray-600 mb-4">Requesting location permission from your browser</p>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-700">
                  Please click "Allow" when your browser asks for location permission.
                </p>
              </div>
            </div>
          )}

          {locationStatus === 'simulated' && (
            <div className="text-center">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-10 h-10 text-gray-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Simulation Mode</h2>
              <p className="text-gray-600">Location updates are simulated</p>
            </div>
          )}
        </div>

        {/* Statistics */}
        {locationStatus === 'active' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl shadow-md p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <Activity className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Updates Sent</p>
                  <p className="text-2xl font-bold text-gray-800">{updateCount}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">Location updates every 5 seconds</p>
            </div>

            <div className="bg-white rounded-xl shadow-md p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Last Update</p>
                  <p className="text-lg font-semibold text-gray-800">
                    {lastUpdate ? lastUpdate.toLocaleTimeString() : 'N/A'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-gray-500">
                {lastUpdate ? `${Math.floor((Date.now() - lastUpdate.getTime()) / 1000)}s ago` : 'Waiting for first update'}
              </p>
            </div>
          </div>
        )}

        {/* Info Box */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-6">
          <h3 className="font-semibold text-blue-900 mb-2">How it works</h3>
          <ul className="text-sm text-blue-800 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">•</span>
              <span>Your location is tracked using GPS with high accuracy</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">•</span>
              <span>Location updates are sent every 5 seconds to reduce database load</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">•</span>
              <span>Nearby drivers are alerted when you're within 20 meters</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">•</span>
              <span>Check the browser console to see location updates in real-time</span>
            </li>
          </ul>
        </div>

        {/* Simulation Mode Toggle */}
        <div className="mt-6 bg-gray-50 border border-gray-200 rounded-xl p-6">
          <h3 className="font-semibold text-gray-900 mb-2">Simulation Mode</h3>
          <p className="text-sm text-gray-800 mb-4">
            Toggle simulation mode to test location updates without actual GPS.
          </p>
          <button
            onClick={toggleSimulationMode}
            className={`inline-flex items-center gap-2 px-4 py-2 ${isSimulationMode ? 'bg-red-600 text-white' : 'bg-indigo-600 text-white'} rounded-lg hover:bg-indigo-700 transition`}
          >
            <MapPin className="w-4 h-4" />
            <span>{isSimulationMode ? 'Disable Simulation' : 'Enable Simulation'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}