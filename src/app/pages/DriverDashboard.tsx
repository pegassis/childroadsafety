import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { auth, getCurrentUser, getChildrenLocations, saveDriverRoute, getComplaints } from '../firebase/firebaseConfig';
import { Users, MapPin, AlertCircle, LogOut, CheckCircle, RefreshCw, Car, Navigation } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';import axios from 'axios';
// Custom icons for markers
const driverIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M19 17h2l.64-2.14c.19-.63.29-1.29.29-1.96 0-2.49-1.6-4.65-3.96-5.47-.75-.31-1.57-.48-2.43-.48-3.02 0-5.49 2.47-5.49 5.49 0 .67.1 1.33.29 1.96L5 17h2c0 1.66 1.34 3 3 3s3-1.34 3-3h4c0 1.66 1.34 3 3 3s3-1.34 3-3h2l-1.5-5z" fill="#dc2626"/>
      <circle cx="7" cy="17" r="2" fill="#ffffff"/>
      <circle cx="17" cy="17" r="2" fill="#ffffff"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

const childIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#2563eb"/>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 24],
  popupAnchor: [0, -24]
});

const nearbyChildIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#ea580c"/>
      <circle cx="12" cy="9" r="6" fill="none" stroke="#ea580c" stroke-width="2" stroke-dasharray="2,2"/>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 24],
  popupAnchor: [0, -24]
});

// Traffic and hazard icons
const trafficIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#ef4444" stroke="#dc2626" stroke-width="2"/>
      <path d="M6 9h12M6 12h12M6 15h8" stroke="white" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

const accidentIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#dc2626" stroke="#b91c1c" stroke-width="2"/>
      <path d="M8 8l8 8M16 8l-8 8" stroke="white" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

const hazardIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="12,2 22,22 2,22" fill="#f59e0b" stroke="#d97706" stroke-width="2"/>
      <text x="12" y="16" text-anchor="middle" fill="white" font-size="14" font-weight="bold">!</text>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

const congestionIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#f97316" stroke="#ea580c" stroke-width="2"/>
      <path d="M6 6h4v4H6zM14 6h4v4h-4zM6 14h4v4H6zM14 14h4v4h-4z" fill="white"/>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

export function DriverDashboard() {
  const [children, setChildren] = useState<Array<{
    id: string;
    name: string;
    status: 'safe' | 'nearby' | 'alert';
    lastLocation: string;
    location: { lat: number; lng: number; timestamp: string } | null;
  }>>([]);
  const [filteredChildren, setFilteredChildren] = useState<Array<{
    id: string;
    name: string;
    status: 'safe' | 'nearby' | 'alert';
    lastLocation: string;
    location: { lat: number; lng: number; timestamp: string } | null;
    distanceFromRoad: number;
  }>>([]);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [driverLocation, setDriverLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [proximityAlerts, setProximityAlerts] = useState<Array<{ childId: string; childName: string; distance: number }>>([]);
  const [route, setRoute] = useState<{ start: string; end: string; startCoords?: [number, number]; endCoords?: [number, number] } | null>(null);
  const [routePath, setRoutePath] = useState<[number, number][]>([]);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [trafficMarkers, setTrafficMarkers] = useState<Array<{
    position: [number, number];
    type: 'traffic' | 'accident' | 'hazard' | 'congestion';
    severity: 'low' | 'medium' | 'high';
    description: string;
  }>>([]);
  const [isJourneyActive, setIsJourneyActive] = useState(false);
  const [journeyProgress, setJourneyProgress] = useState(0);
  const [animatedCarLocation, setAnimatedCarLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isScanningBackward, setIsScanningBackward] = useState(false);
  const [backwardScanMessage, setBackwardScanMessage] = useState<string | null>(null);
  const [lastAlertMessage, setLastAlertMessage] = useState<string | null>(null);
  const [alertedChildren, setAlertedChildren] = useState<Set<string>>(new Set());

  // audio reference for alert sound
  const alertAudioRef = useRef<HTMLAudioElement>(new Audio('https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg'));

  // complaint count for dashboard card
  const [complaintCount, setComplaintCount] = useState(0);

  // Use ref to track alerted children to avoid stale closure issues
  const alertedChildrenRef = useRef<Set<string>>(new Set());
  
  // Track previous position for backward movement detection
  const previousPositionRef = useRef<{ lat: number; lng: number } | null>(null);
  const journeyStartPositionRef = useRef<{ lat: number; lng: number } | null>(null);
  const navigate = useNavigate();

  // Calculate distance between two coordinates in meters
  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  };

  // Calculate distance from a point to a route (polyline) in meters
  const calculateDistanceToRoute = (lat: number, lng: number, routePath: [number, number][]): number => {
    if (!routePath || routePath.length === 0) return Infinity;
    
    let minDistance = Infinity;
    
    for (let i = 0; i < routePath.length - 1; i++) {
      const [lat1, lng1] = routePath[i];
      const [lat2, lng2] = routePath[i + 1];
      
      // Calculate distance from point to line segment
      const distance = distanceToLineSegment(lat, lng, lat1, lng1, lat2, lng2);
      minDistance = Math.min(minDistance, distance);
    }
    
    return minDistance;
  };

  // Calculate distance from point to line segment (in meters)
  const distanceToLineSegment = (px: number, py: number, x1: number, y1: number, x2: number, y2: number): number => {
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;

    if (lenSq !== 0) param = dot / lenSq;

    let xx, yy;

    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }

    return calculateDistance(px, py, xx, yy);
  };

  // Filter children who are within a certain distance from the road
  const filterChildrenByRoadProximity = (
    children: Array<{ id: string; name: string; status: 'safe' | 'nearby'; lastLocation: string; location: { lat: number; lng: number; timestamp: any } }>,
    routePath: [number, number][],
    radiusMeters: number
  ): Array<{ id: string; name: string; status: 'safe' | 'nearby'; lastLocation: string; location: { lat: number; lng: number; timestamp: any }; distanceFromRoad: number }> => {
    return children
      .map(child => {
        const distanceFromRoad = child.location 
          ? calculateDistanceToRoute(child.location.lat, child.location.lng, routePath)
          : Infinity;
        return { ...child, distanceFromRoad };
      })
      .filter(child => child.distanceFromRoad <= radiusMeters)
      .sort((a, b) => a.distanceFromRoad - b.distanceFromRoad);
  };

  // Check if the car is moving backward along the route
  const checkBackwardMovement = (currentPosition: { lat: number; lng: number }, routePath: [number, number][]): boolean => {
    if (!previousPositionRef.current || !journeyStartPositionRef.current) {
      previousPositionRef.current = currentPosition;
      journeyStartPositionRef.current = currentPosition;
      return false;
    }

    // Calculate distance from start position
    const distanceFromStart = calculateDistance(
      journeyStartPositionRef.current.lat,
      journeyStartPositionRef.current.lng,
      currentPosition.lat,
      currentPosition.lng
    );

    // If car moves more than 1km backward from start
    if (distanceFromStart > 1000) {
      // Check if current position is behind the previous position relative to the route direction
      const prevDistanceFromStart = calculateDistance(
        journeyStartPositionRef.current.lat,
        journeyStartPositionRef.current.lng,
        previousPositionRef.current.lat,
        previousPositionRef.current.lng
      );

      // If current position is closer to start than previous position, it's backward movement
      if (distanceFromStart < prevDistanceFromStart) {
        return true;
      }
    }

    previousPositionRef.current = currentPosition;
    return false;
  };

  // Show single consolidated message for proximity alerts - only once per child at 100m
  const showConsolidatedAlert = (alerts: Array<{ childId: string; childName: string; distance: number }>) => {
    if (alerts.length === 0) return;

    // Filter to only show alerts for children who haven't been alerted yet
    const newAlerts = alerts.filter(alert => !alertedChildrenRef.current.has(alert.childId));
    
    if (newAlerts.length === 0) return;

    // Mark these children as alerted in both ref and state
    newAlerts.forEach(alert => alertedChildrenRef.current.add(alert.childId));
    const newAlertedChildren = new Set(alertedChildrenRef.current);
    setAlertedChildren(newAlertedChildren);

    const message = newAlerts.length === 1
      ? `🚨 Child Alert: ${newAlerts[0].childName} is ${newAlerts[0].distance}m away from the vehicle!`
      : `🚨 Child Alerts: ${newAlerts.length} children nearby!\n\n${newAlerts.map(a => `• ${a.childName}: ${a.distance}m`).join('\n')}`;

    // Only show if it's a different message than before
    if (message !== lastAlertMessage) {
      setLastAlertMessage(message);
      // play notification sound then show alert
      alertAudioRef.current.currentTime = 0;
      alertAudioRef.current.play().catch(err => console.warn('Audio play failed', err));
      alert(message);
    }
  };

  // Show backward scan message
  const showBackwardScanAlert = (childrenFound: number) => {
    const message = `🔄 Backward Movement Detected!\n\nScanning 2km radius for children along the route.\n\nFound ${childrenFound} child(ren) within 2km of the road.`;
    
    if (message !== backwardScanMessage) {
      setBackwardScanMessage(message);
      alertAudioRef.current.currentTime = 0;
      alertAudioRef.current.play().catch(err => console.warn('Audio play failed', err));
      alert(message);
    }
  };

  // Track driver location
  const startDriverLocationTracking = () => {
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setDriverLocation({ lat: latitude, lng: longitude });
          console.log('🚗 Driver location updated:', latitude, longitude);
        },
        (error) => {
          console.error('❌ Error getting driver location:', error);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        }
      );
    }
  };

  // fetch children locations from localStorage and update state
  const fetchChildrenLocations = () => {
    console.log('📡 Fetching children locations from localStorage...');

    try {
      let childrenFromLocations: Array<{
        id: string;
        name: string;
        status: 'safe' | 'nearby';
        lastLocation: string;
        location: { lat: number; lng: number; timestamp: any };
      }> = [];

      // Fetch children locations from localStorage
      const locations = getChildrenLocations();
      console.log('🔍 Found children locations in localStorage:', Object.keys(locations).length);

      childrenFromLocations = Object.values(locations).map((data) => {
        return {
          id: data.child_id,
          name: data.name || `Child ${data.child_id.slice(0, 6)}`,
          status: 'safe' as const,
          lastLocation: 'Active tracking',
          location: {
            lat: data.latitude,
            lng: data.longitude,
            timestamp: data.timestamp
          }
        };
      });

      console.log('👶 Loaded children from localStorage:', childrenFromLocations.length);

      // Check proximity if driver location is available
      if (driverLocation && childrenFromLocations.length > 0) {
        const alerts: Array<{ childId: string; childName: string; distance: number }> = [];

        childrenFromLocations.forEach(child => {
          if (child.location) {
            const distance = calculateDistance(
              driverLocation.lat, driverLocation.lng,
              child.location.lat, child.location.lng
            );

            if (distance <= 100) { // 100 meters
              alerts.push({
                childId: child.id,
                childName: child.name,
                distance: Math.round(distance)
              });

              // Update child status to 'nearby'
              child.status = 'nearby';
            }
          }
        });

        setProximityAlerts(alerts);

        // Show alert if there are nearby children - only for children not yet alerted
        if (alerts.length > 0) {
          const newAlerts = alerts.filter(alert => !alertedChildren.has(alert.childId));
          
          if (newAlerts.length > 0) {
            // Mark these children as alerted
            const newAlertedChildren = new Set(alertedChildren);
            newAlerts.forEach(alert => newAlertedChildren.add(alert.childId));
            setAlertedChildren(newAlertedChildren);

            const alertMessage = newAlerts.map(alert =>
              `${alert.childName} is ${alert.distance}m away!`
            ).join('\n');
            alert(`🚨 Child Proximity Alert:\n${alertMessage}`);
          }
        }
      }

      setChildren(childrenFromLocations);
      setLastUpdate(new Date());

    } catch (error) {
      console.error('❌ Error generating children locations:', error);
      setChildren([]);
    }
  };

  // Plan route and update map
  const planRoute = async (start: string, end: string) => {
    if (!start.trim() || !end.trim()) {
      alert('Please enter both start and end destinations');
      return;
    }

    // Kerala locations with coordinates - expanded with important places
    const locationCoords: { [key: string]: [number, number] } = {
      // Thiruvananthapuram District
      'thiruvananthapuram': [8.5241, 76.9366], // Capital city
      'trivandrum': [8.5241, 76.9366], // Alternative name
      'kovalam': [8.4004, 76.9787], // Beach resort
      'varkala': [8.7377, 76.7061], // Beach town
      'poovar': [8.3174, 77.0681], // Beach area
      'neyyar': [8.5433, 77.1367], // Wildlife sanctuary
      'kanyakumari': [8.0883, 77.5385], // Border town

      // Kollam District
      'kollam': [8.8932, 76.6141], // Quilon
      'quilon': [8.8932, 76.6141], // Alternative name
      'karunagappally': [9.0595, 76.5351], // Town
      'kottarakkara': [8.9833, 76.7833], // Town
      'punalur': [9.0167, 76.9333], // Town
      'thenmala': [8.9667, 77.0667], // Eco-tourism

      // Alappuzha District
      'alappuzha': [9.4981, 76.3388], // Alleppey
      'alleppey': [9.4981, 76.3388], // Alternative name
      'mararikulam': [9.6167, 76.3167], // Beach
      'cherthala': [9.6833, 76.3333], // Town
      'mannancherry': [9.3167, 76.4167], // Village
      'pathiramanal': [9.2833, 76.3833], // Island

      // Kottayam District
      'kottayam': [9.5916, 76.5222], // Town
      'changanassery': [9.4500, 76.5333], // Town
      'pala': [9.7167, 76.6833], // Town
      'vaikom': [9.7500, 76.4000], // Temple town
      'kumarakom': [9.6167, 76.4333], // Backwater resort

      // Idukki District
      'idukki': [9.9186, 76.9026], // District
      'munnar': [10.0889, 77.0594], // Hill station
      'devikulam': [10.0667, 77.1167], // Hill area
      'painavu': [9.6833, 77.0833], // Idukki dam
      'thekkady': [9.6167, 77.1500], // Wildlife sanctuary

      // Ernakulam District
      'ernakulam': [9.9816, 76.2999], // District
      'kochi': [9.9312, 76.2673], // Major port city
      'cochin': [9.9312, 76.2673], // Alternative name
      'fort kochi': [9.9658, 76.2425], // Historical area
      'mattancherry': [9.9583, 76.2583], // Dutch cemetery
      'kalamassery': [10.0667, 76.2833], // Industrial area

      // Thrissur District
      'thrissur': [10.5276, 76.2144], // Cultural capital
      'trichur': [10.5276, 76.2144], // Alternative name
      'guruvayur': [10.5948, 76.0374], // Temple town
      'kodungallur': [10.2333, 76.2000], // Historical town
      'chalakudy': [10.3000, 76.3333], // River town
      'irinjalkuda': [10.3500, 76.2167], // Town

      // Palakkad District
      'palakkad': [10.7867, 76.6548], // District
      'palghat': [10.7867, 76.6548], // Alternative name
      'chittur': [10.7000, 76.7333], // Town
      'nemmara': [10.6333, 76.6000], // Village
      'silent valley': [11.0833, 76.4667], // National park
      'malampuzha': [10.8333, 76.6833], // Dam and garden

      // Malappuram District
      'malappuram': [11.0732, 76.0737], // District
      'perinthalmanna': [10.9833, 76.2167], // Town
      'manjeri': [11.1167, 76.1167], // Town
      'tirur': [10.9167, 75.9167], // Town
      'kottakkal': [10.8833, 75.9833], // Ayurvedic center
      'nilambur': [11.2833, 76.2333], // Teak museum

      // Kozhikode District
      'kozhikode': [11.2588, 75.7804], // Calicut
      'calicut': [11.2588, 75.7804], // Alternative name
      'kappad': [11.3833, 75.7167], // Beach
      'badagara': [11.6000, 75.5833], // Town
      'mavoor': [11.2667, 75.9167], // Town
      'koyilandy': [11.4333, 75.6833], // Port town

      // Kannur District
      'kannur': [11.8745, 75.3704], // District
      'cannanore': [11.8745, 75.3704], // Alternative name
      'thalassery': [11.7500, 75.4833], // Dutch cemetery
      'payyannur': [12.1000, 75.2000], // Town
      'kannur beach': [11.8667, 75.3667], // Beach
      'st angelo fort': [11.8667, 75.3667], // Fort

      // Kasaragod District
      'kasaragod': [12.4996, 74.9869], // Northernmost district
      'kanhangad': [12.3167, 75.0833], // Town
      'bekal': [12.4000, 75.0333], // Fort
      'hosdurg': [12.4167, 74.9833], // Town
      'ranipuram': [12.5167, 74.9667], // Hill station

      // Pathanamthitta District
      'pathanamthitta': [9.2648, 76.7870], // District
      'sabarimala': [9.4333, 77.0833], // Temple
      'pandalam': [9.2167, 76.6833], // Town
      'ranni': [9.3833, 76.7833], // Town
      'konni': [9.2500, 76.8667], // Town

      // Wayanad District
      'wayanad': [11.6854, 76.1320], // District
      'sulthan bathery': [11.6667, 76.2833], // Town
      'mananthavady': [11.8000, 76.0167], // Town
      'muttil': [11.6167, 76.0833], // Butterfly park
      'edakkal caves': [11.6167, 76.2167], // Caves

      // Default locations
      'school': [9.9312, 76.2673], // Default to Kochi
      'home': [8.5241, 76.9366], // Default to Thiruvananthapuram
      'bus stop': [10.5276, 76.2144] // Default to Thrissur
    };

    const startLower = start.toLowerCase();
    const endLower = end.toLowerCase();

    const startCoords = locationCoords[startLower] || [9.9312, 76.2673]; // Default to Kochi
    const endCoords = locationCoords[endLower] || [8.5241, 76.9366]; // Default to Thiruvananthapuram

    try {
      setRoute({ start, end, startCoords, endCoords });

      // Use OSRM for proper road routing
      console.log('🛣️ Calculating route from', startCoords, 'to', endCoords);

      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${startCoords[1]},${startCoords[0]};${endCoords[1]},${endCoords[0]}?overview=full&geometries=geojson&steps=true`;

      const response = await axios.get(osrmUrl);

      if (response.data.routes && response.data.routes.length > 0) {
        const route = response.data.routes[0];
        const geometry = route.geometry;

        // Convert GeoJSON coordinates to Leaflet format [lat, lng]
        const path: [number, number][] = geometry.coordinates.map((coord: [number, number]) => [coord[1], coord[0]]);

        setRoutePath(path);

        // Fetch real children locations from Firestore
        fetchChildrenLocations();

        // Store route information
        const distance = (route.distance / 1000).toFixed(2) + ' km';
        const duration = (route.duration / 60).toFixed(0) + ' min';
        setRouteInfo({ distance, duration });

        // Generate traffic markers for this route
        const markers = generateTrafficMarkers(start, end, path);
        setTrafficMarkers(markers);

        console.log('🛣️ Route calculated successfully:', {
          distance,
          duration,
          waypoints: path.length,
          trafficMarkers: markers.length
        });
      } else {
        // Fallback to straight line if OSRM fails
        console.warn('⚠️ OSRM routing failed, using straight line');
        const path: [number, number][] = [startCoords, endCoords];
        setRoutePath(path);
        saveDriverRoute(path);
        fetchChildrenLocations();
        setRouteInfo({ distance: 'Unknown', duration: 'Unknown' });
        setTrafficMarkers([]);
      }

    } catch (error) {
      console.error('❌ Error calculating route:', error);
      // Fallback to straight line
      const path: [number, number][] = [startCoords, endCoords];
      setRoutePath(path);
      fetchChildrenLocations();
      setRouteInfo({ distance: 'Unknown', duration: 'Unknown' });
      setTrafficMarkers([]);
      alert('Could not calculate route. Showing direct path instead.');
    }
  };

  // Generate accident-prone and high congestion markers only on the route
  const generateTrafficMarkers = (start: string, end: string, routePath: [number, number][]): Array<{
    position: [number, number];
    type: 'traffic' | 'accident' | 'hazard' | 'congestion';
    severity: 'low' | 'medium' | 'high';
    description: string;
  }> => {
    const markers: Array<{
      position: [number, number];
      type: 'traffic' | 'accident' | 'hazard' | 'congestion';
      severity: 'low' | 'medium' | 'high';
      description: string;
    }> = [];

    // Kerala accident-prone areas with severity levels
    const accidentProneAreas = [
      // Severe accident zones (high fatality/congestion areas)
      { lat: 9.95, lng: 76.28, severity: 'high' as const, desc: 'Kochi-Ernakulam Junction - Severe accident zone' },
      { lat: 10.65, lng: 76.45, severity: 'high' as const, desc: 'Palakkad-Thrissur Highway - High accident area' },
      { lat: 8.65, lng: 76.85, severity: 'high' as const, desc: 'Thiruvananthapuram-Kollam Highway - Severe crash zone' },
      { lat: 11.15, lng: 75.85, severity: 'high' as const, desc: 'Kozhikode-Calicut Bypass - Dangerous intersection' },
      { lat: 9.55, lng: 76.35, severity: 'high' as const, desc: 'Alappuzha-Kottayam Bridge - Accident hotspot' },
      { lat: 10.30, lng: 76.33, severity: 'high' as const, desc: 'Chalakudy River Bridge - Severe accident area' },
      { lat: 11.87, lng: 75.37, severity: 'high' as const, desc: 'Kannur Town Center - High congestion accidents' },
      { lat: 12.50, lng: 74.99, severity: 'high' as const, desc: 'Kasaragod Highway - Northern border accident zone' },

      // Medium accident zones (moderate risk areas)
      { lat: 9.98, lng: 76.30, severity: 'medium' as const, desc: 'MG Road Kochi - Moderate accident risk' },
      { lat: 10.53, lng: 76.21, severity: 'medium' as const, desc: 'Thrissur Round - Traffic accident zone' },
      { lat: 8.89, lng: 76.61, severity: 'medium' as const, desc: 'Kollam Junction - Moderate crash area' },
      { lat: 11.26, lng: 75.78, severity: 'medium' as const, desc: 'Kozhikode City Center - Urban accident zone' },
      { lat: 9.59, lng: 76.52, severity: 'medium' as const, desc: 'Kottayam Town - Moderate risk area' },
      { lat: 10.79, lng: 76.65, severity: 'medium' as const, desc: 'Palakkad Town - Traffic accident hotspot' },
      { lat: 11.07, lng: 76.07, severity: 'medium' as const, desc: 'Malappuram Junction - Moderate accident area' },
      { lat: 9.92, lng: 76.90, severity: 'medium' as const, desc: 'Idukki Highway - Mountain road risks' },
      { lat: 9.26, lng: 76.79, severity: 'medium' as const, desc: 'Pathanamthitta Town - Moderate accident zone' },
      { lat: 11.69, lng: 76.13, severity: 'medium' as const, desc: 'Wayanad Ghat Roads - Curvy road accidents' },
    ];

    // Helper function to check if a point is near the route
    const isNearRoute = (lat: number, lng: number, maxDistance: number = 0.05): boolean => {
      // Check distance to any point on the route
      for (const routePoint of routePath) {
        const distance = Math.sqrt(
          Math.pow(lat - routePoint[0], 2) + Math.pow(lng - routePoint[1], 2)
        );
        if (distance <= maxDistance) { // Within ~5km of route
          return true;
        }
      }
      return false;
    };

    // Add accident-prone markers that are on or near the route
    accidentProneAreas.forEach(area => {
      if (isNearRoute(area.lat, area.lng, 0.05)) { // Within ~5km of route
        markers.push({
          position: [area.lat, area.lng],
          type: 'accident',
          severity: area.severity,
          description: area.desc
        });
      }
    });

    // Add high congestion traffic markers only on the route
    const highCongestionAreas = [
      { lat: 9.97, lng: 76.29, desc: 'Kochi-Ernakulam traffic congestion' },
      { lat: 10.52, lng: 76.22, desc: 'Thrissur morning peak traffic' },
      { lat: 11.25, lng: 75.77, desc: 'Kozhikode city traffic' },
      { lat: 8.52, lng: 76.94, desc: 'Thiruvananthapuram city traffic' },
    ];

    highCongestionAreas.forEach(area => {
      if (isNearRoute(area.lat, area.lng, 0.03)) { // Within ~3km of route
        markers.push({
          position: [area.lat, area.lng],
          type: 'congestion',
          severity: 'high' as const,
          description: area.desc
        });
      }
    });

    return markers;
  };

// Animate car along the route
  const startJourney = () => {
    if (!routePath || routePath.length === 0) {
      alert('Please plan a route first');
      return;
    }

    setIsJourneyActive(true);
    setJourneyProgress(0);
    setIsScanningBackward(false);
    setBackwardScanMessage(null);
    setLastAlertMessage(null);
    setAlertedChildren(new Set()); // Reset alerted children when journey starts
    alertedChildrenRef.current = new Set(); // Also reset the ref
    setAnimatedCarLocation({ lat: routePath[0][0], lng: routePath[0][1] });
    
    // Store journey start position for backward detection
    journeyStartPositionRef.current = { lat: routePath[0][0], lng: routePath[0][1] };
    previousPositionRef.current = { lat: routePath[0][0], lng: routePath[0][1] };
    
    console.log('🚀 Starting journey animation...');

    let progress = 0;
    const animationSpeed = 50;
    const totalSteps = routePath.length;

    const animateStep = () => {
      progress += 1;
      const progressPercent = (progress / totalSteps) * 100;

      if (progress < totalSteps) {
        const currentPoint = routePath[progress];
        const currentPosition = { lat: currentPoint[0], lng: currentPoint[1] };
        setAnimatedCarLocation(currentPosition);
        setJourneyProgress(progressPercent);

        // Check for backward movement (when car moves more than 1km backward from start)
        const isBackward = checkBackwardMovement(currentPosition, routePath);
        
        if (isBackward && !isScanningBackward) {
          setIsScanningBackward(true);
          // When backward movement detected, scan 100m radius for children alert
          scanChildrenOnRoute(currentPosition, 100); // 100m for alert
        } else if (!isBackward && isScanningBackward) {
          setIsScanningBackward(false);
        }
        
        // Always check for children within 100m along the route as car moves (alert distance)
        scanChildrenOnRoute(currentPosition, 100); // 100m for alert

        setTimeout(animateStep, animationSpeed);
      } else {
        setIsJourneyActive(false);
        setJourneyProgress(100);
        alert('🎉 Journey completed!');
      }
    };

    animateStep();
  };

// Scan for children within radius along the route
  const scanChildrenOnRoute = (currentPosition: { lat: number; lng: number }, radiusMeters: number) => {
    if (!children || children.length === 0) return;

    const nearbyChildren: Array<{ childId: string; childName: string; distance: number }> = [];
    
    children.forEach(child => {
      if (child.location) {
        // Calculate distance from car to child
        const distance = calculateDistance(
          currentPosition.lat, currentPosition.lng,
          child.location.lat, child.location.lng
        );

        // Alert when child is within the radius (e.g., 100m) from the vehicle
        if (distance <= radiusMeters) {
          nearbyChildren.push({
            childId: child.id,
            childName: child.name,
            distance: Math.round(distance)
          });
        }
      }
    });

    if (nearbyChildren.length > 0) {
      setProximityAlerts(nearbyChildren);
      // Show single consolidated message - only once per child
      showConsolidatedAlert(nearbyChildren);
    }
  };

  // Stop journey
  const stopJourney = () => {
    setIsJourneyActive(false);
    setJourneyProgress(0);
    setAnimatedCarLocation(null);
    console.log('⏹️ Journey stopped');
  };

  // Clear route and show default map
  const clearRoute = () => {
    stopJourney();
    setRoute(null);
    setRoutePath([]);
    setRouteInfo(null);
    setTrafficMarkers([]);
    setAlertedChildren(new Set()); // Reset alerted children when route is cleared
    alertedChildrenRef.current = new Set(); // Also reset the ref
    updateMapWithDriverLocation();
  };

  // Update map with driver location and children
  const updateMapWithDriverLocation = () => {
    if (route) return; // Don't update if route is active
    // Map will automatically update via React state changes
  };

  useEffect(() => {
    // Check if user is logged in
    const user = getCurrentUser();
    if (!user) {
      console.log('⚠️ No driver logged in, redirecting to login...');
      navigate('/driver-login');
      return;
    }

    console.log('🚗 Driver logged in:', user);

    // Start tracking driver location
    startDriverLocationTracking();

    // Start fetching children locations
    fetchChildrenLocations();

    // update complaint count for dashboard
    const savedComplaints = getComplaints();
    setComplaintCount(savedComplaints.length);

    // Set up interval to fetch locations every 5 seconds
    const intervalId = setInterval(fetchChildrenLocations, 5000);

    // Cleanup interval on unmount
    return () => clearInterval(intervalId);
  }, [navigate]);

  const handleLogout = async () => {
    try {
        await auth.signOut();
      console.log('✅ Driver logout successful');
      navigate('/driver-login');
    } catch (error) {
      console.error('❌ Logout error:', error);
    }
  };

  const handleRefreshLocations = () => {
    console.log('🔄 Manual refresh of children locations...');
    fetchChildrenLocations();
  };

  const focusOnChild = (child: typeof children[0]) => {
    if (child.location) {
      // In a real implementation, you'd use the map ref to fly to the location
      // For now, we'll just log the action
      console.log('🎯 Focusing on', child.name, 'at', child.location.lat, child.location.lng);
      // You could implement map.flyTo([child.location.lat, child.location.lng], 16) here
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-800">Driver Dashboard</h1>
                <p className="text-sm text-gray-600">Manage child transportation</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/driver-complaint')}
                className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition"
              >
                Register Complaint
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex">
        {/* Map Section */}
        <div className="flex-1 bg-white">
          <div className="h-full relative">
            {/* Route Planning Controls */}
            <div className="absolute top-4 left-4 z-10 bg-white rounded-lg shadow-lg p-4 min-w-80">
              <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <Navigation className="w-5 h-5 text-blue-600" />
                Route Planning
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
                  <input
                    type="text"
                    placeholder="e.g., Thiruvananthapuram, Kochi, Kovalam, Munnar"
                    className="route-input w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const inputs = e.currentTarget.parentElement?.parentElement?.querySelectorAll('input');
                        if (inputs && inputs.length >= 2) {
                          const start = (inputs[0] as HTMLInputElement).value;
                          const end = (inputs[1] as HTMLInputElement).value;
                          planRoute(start, end);
                        }
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
                  <input
                    type="text"
                    placeholder="e.g., Kollam, Thrissur, Bekal, Sabarimala"
                    className="route-input w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const inputs = e.currentTarget.parentElement?.parentElement?.querySelectorAll('input');
                        if (inputs && inputs.length >= 2) {
                          const start = (inputs[0] as HTMLInputElement).value;
                          const end = (inputs[1] as HTMLInputElement).value;
                          planRoute(start, end);
                        }
                      }
                    }}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const inputs = document.querySelectorAll('.route-input');
                      if (inputs.length >= 2) {
                        const start = (inputs[0] as HTMLInputElement).value;
                        const end = (inputs[1] as HTMLInputElement).value;
                        planRoute(start, end);
                      }
                    }}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition flex items-center justify-center gap-2"
                  >
                    <Navigation className="w-4 h-4" />
                    Plan Route
                  </button>
                  {route && (
                    <>
                      {!isJourneyActive ? (
                        <button
                          onClick={startJourney}
                          className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition font-medium flex items-center gap-2"
                        >
                          <CheckCircle className="w-4 h-4" />
                          Start
                        </button>
                      ) : (
                        <button
                          onClick={stopJourney}
                          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition font-medium"
                        >
                          Stop
                        </button>
                      )}
                      <button
                        onClick={clearRoute}
                        className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition"
                      >
                        Clear
                      </button>
                    </>
                  )}
                </div>
                {route && (
                  <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded">
                    <p className="font-medium text-blue-800 mb-1">🚗 Route: {route.start} → {route.end}</p>
                    {routeInfo && (
                      <div className="space-y-1 text-xs">
                        <p>📏 Distance: <span className="font-medium">{routeInfo.distance}</span></p>
                        <p>⏱️ Duration: <span className="font-medium">{routeInfo.duration}</span></p>
                      </div>
                    )}
                    {isJourneyActive && (
                      <div className="mt-2 pt-2 border-t border-blue-200">
                        <p className="font-medium text-blue-900">🎯 Journey Progress</p>
                        <div className="w-full bg-blue-200 rounded-full h-2 mt-1">
                          <div
                            className="bg-green-500 h-2 rounded-full transition-all duration-100"
                            style={{ width: `${journeyProgress}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-blue-700 mt-1">{journeyProgress.toFixed(1)}% completed</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Map Container */}
            <MapContainer
              center={driverLocation ? [driverLocation.lat, driverLocation.lng] : [9.9312, 76.2673]}
              zoom={10}
              style={{ height: '100%', width: '100%' }}
              className="z-0"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {/* Driver Marker */}
              {driverLocation && (
                <Marker position={[driverLocation.lat, driverLocation.lng]} icon={driverIcon}>
                  <Popup>
                    <div className="text-center">
                      <div className="font-semibold text-red-600">🚗 Driver Location</div>
                      <div className="text-sm text-gray-600">
                        Lat: {driverLocation.lat.toFixed(6)}<br />
                        Lng: {driverLocation.lng.toFixed(6)}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Children Markers */}
              {children.map((child, index) => (
                child.location && (
                  <Marker
                    key={child.id}
                    position={[child.location.lat, child.location.lng]}
                    icon={child.status === 'nearby' ? nearbyChildIcon : childIcon}
                  >
                    <Popup>
                      <div className="text-center">
                        <div className="font-semibold" style={{ color: child.status === 'nearby' ? '#ea580c' : '#2563eb' }}>
                          👶 {child.name}
                        </div>
                        <div className="text-sm text-gray-600">
                          Status: {child.status === 'nearby' ? 'Nearby (within 100m)' : 'Safe'}<br />
                          Lat: {child.location.lat.toFixed(6)}<br />
                          Lng: {child.location.lng.toFixed(6)}<br />
                          Updated: {new Date(child.location.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                )
              ))}

              {/* Route Path */}
              {routePath.length > 0 && (
                <Polyline
                  positions={routePath}
                  color="blue"
                  weight={4}
                  opacity={0.7}
                />
              )}

              {/* Animated Car on Route */}
              {isJourneyActive && animatedCarLocation && (
                <Marker 
                  position={[animatedCarLocation.lat, animatedCarLocation.lng]} 
                  icon={driverIcon}
                >
                  <Popup>
                    <div className="text-center">
                      <div className="font-semibold text-green-600">🚗 Journey in Progress</div>
                      <div className="text-sm text-gray-600">
                        Progress: {journeyProgress.toFixed(1)}%<br />
                        Lat: {animatedCarLocation.lat.toFixed(6)}<br />
                        Lng: {animatedCarLocation.lng.toFixed(6)}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Route Markers */}
              {route?.startCoords && (
                <Marker position={route.startCoords}>
                  <Popup>
                    <div className="text-center">
                      <div className="font-semibold text-green-600">🏁 Start: {route.start}</div>
                    </div>
                  </Popup>
                </Marker>
              )}

              {route?.endCoords && (
                <Marker position={route.endCoords}>
                  <Popup>
                    <div className="text-center">
                      <div className="font-semibold text-red-600">🎯 End: {route.end}</div>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Traffic and Hazard Markers */}
              {trafficMarkers.map((marker, index) => (
                <Marker
                  key={`traffic-${index}`}
                  position={marker.position}
                  icon={
                    marker.type === 'traffic' ? trafficIcon :
                    marker.type === 'accident' ? accidentIcon :
                    marker.type === 'hazard' ? hazardIcon :
                    congestionIcon
                  }
                >
                  <Popup>
                    <div className="text-center">
                      <div className={`font-semibold ${
                        marker.severity === 'high' ? 'text-red-600' :
                        marker.severity === 'medium' ? 'text-orange-600' :
                        'text-yellow-600'
                      }`}>
                        {marker.type === 'traffic' ? '🚗 Traffic' :
                         marker.type === 'accident' ? '🚨 Accident' :
                         marker.type === 'hazard' ? '⚠️ Hazard' :
                         '🚦 Congestion'}
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        Severity: <span className={`font-medium ${
                          marker.severity === 'high' ? 'text-red-600' :
                          marker.severity === 'medium' ? 'text-orange-600' :
                          'text-yellow-600'
                        }`}>{marker.severity.toUpperCase()}</span><br />
                        {marker.description}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-80 bg-gray-50 border-l border-gray-200 flex flex-col">
          {/* Stats Cards */}
          <div className="p-4 border-b border-gray-200">
            <div className="grid grid-cols-1 gap-4">
              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                    <Users className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Children</p>
                    <p className="text-xl font-bold text-gray-800">{children.length}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Safe Children</p>
                    <p className="text-xl font-bold text-gray-800">
                      {children.filter(c => c.status === 'safe').length}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {children.filter(c => c.location !== null).length} sharing location
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Nearby Children</p>
                    <p className="text-xl font-bold text-gray-800">
                      {children.filter(c => c.status === 'nearby').length}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Within 100 meters
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Active Routes</p>
                    <p className="text-xl font-bold text-gray-800">
                      {children.filter(c => c.location !== null).length}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Live tracking
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Complaints Filed</p>
                    <p className="text-xl font-bold text-gray-800">{complaintCount}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Children List */}
          <div className="flex-1 overflow-hidden">
            <div className="bg-white rounded-lg shadow m-4 h-full flex flex-col">
              <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">Children on Route</h2>
                  <p className="text-sm text-gray-600">
                    Monitor child locations and status
                    {lastUpdate && (
                      <span className="ml-2 text-xs text-gray-500">
                        • Updated {lastUpdate.toLocaleTimeString()}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRefreshLocations}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition"
                    title="Refresh locations"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Refresh
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-gray-200">
                {children.map((child) => (
                  <div key={child.id} className="px-4 py-3 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                          <span className="text-xs font-medium text-gray-600">
                            {child.name.split(' ').map(n => n[0]).join('')}
                          </span>
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-800 text-sm">{child.name}</p>
                          <p className="text-xs text-gray-600">{child.lastLocation}</p>
                          {child.location && (
                            <p className="text-xs text-blue-600 mt-1">
                              📍 Live tracking active
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${
                          child.status === 'nearby' ? 'bg-orange-500 animate-pulse' :
                          child.location ? 'bg-green-500 animate-pulse' :
                          child.status === 'safe' ? 'bg-green-500' :
                          child.status === 'alert' ? 'bg-red-500' : 'bg-gray-400'
                        }`} />
                        <span className={`text-xs font-medium ${
                          child.status === 'nearby' ? 'text-orange-700' :
                          child.location ? 'text-green-700' :
                          child.status === 'safe' ? 'text-green-700' :
                          child.status === 'alert' ? 'text-red-700' : 'text-gray-500'
                        }`}>
                          {child.status === 'nearby' ? 'Nearby' :
                           child.location ? 'Live' :
                           child.status === 'safe' ? 'Safe' :
                           child.status === 'alert' ? 'Alert' : 'Unknown'}
                        </span>
                        {child.location && (
                          <button
                            onClick={() => focusOnChild(child)}
                            className="ml-2 p-1 text-blue-600 hover:bg-blue-100 rounded transition"
                            title="Center map on this location"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                        )}
                        {child.location && (
                          <button
                            onClick={() => {
                              const url = `https://www.google.com/maps/search/?api=1&query=${child.location!.lat},${child.location!.lng}`;
                              window.open(url, '_blank');
                            }}
                            className="ml-1 p-1 text-green-600 hover:bg-green-100 rounded transition"
                            title="Open in Google Maps"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {proximityAlerts.length > 0 && (
                  <div className="px-4 py-3 bg-orange-50 border-t border-orange-200">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="w-4 h-4 text-orange-600" />
                      <h3 className="text-sm font-semibold text-orange-800">Proximity Alerts</h3>
                    </div>
                    <div className="space-y-1">
                      {proximityAlerts.map((alert) => (
                        <p key={alert.childId} className="text-xs text-orange-700">
                          🚨 {alert.childName} is {alert.distance}m away!
                        </p>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

