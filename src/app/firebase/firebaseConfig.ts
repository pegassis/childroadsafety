// Local Storage based location sharing
// No Firebase required - uses browser localStorage to share locations

// FormSubmit Configuration - Primary email service
// Replace 'your@email.com' with your actual email address
// Sign up at: https://formsubmit.co/ (free service)
const FORMSUBMIT_ENDPOINT = 'https://formsubmit.co/christepherbiju@gmail.com';

// Email queue for failed sends
const EMAIL_QUEUE_KEY = 'email_queue';

// Storage key for children locations
const CHILDREN_LOCATIONS_KEY = 'children_locations';
const DRIVER_ROUTE_KEY = 'driver_route';

// Email queue management
export const addToEmailQueue = (complaint: Complaint) => {
  try {
    const queue = getEmailQueue();
    queue.push({
      complaint,
      attempts: 0,
      lastAttempt: Date.now(),
      nextRetry: Date.now() + 60000 // Retry in 1 minute
    });
    localStorage.setItem(EMAIL_QUEUE_KEY, JSON.stringify(queue));
    console.log('📧 Added complaint to email queue:', complaint.id);
  } catch (error) {
    console.error('❌ Failed to queue email:', error);
  }
};

export const getEmailQueue = (): Array<{
  complaint: Complaint;
  attempts: number;
  lastAttempt: number;
  nextRetry: number;
}> => {
  try {
    const data = localStorage.getItem(EMAIL_QUEUE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error reading email queue:', error);
    return [];
  }
};

export const processEmailQueue = async () => {
  const queue = getEmailQueue();
  const now = Date.now();
  const updatedQueue = [];

  for (const item of queue) {
    if (now >= item.nextRetry && item.attempts < 5) {
      try {
        console.log('🔄 Retrying queued email for complaint:', item.complaint.id);
        const result = await sendEmailDirectly(item.complaint);
        
        if (result.emailSent) {
          console.log('✅ Queued email sent successfully:', item.complaint.id);
        } else {
          item.attempts++;
          item.lastAttempt = now;
          item.nextRetry = now + (item.attempts * 300000); // 5, 10, 15, 20, 25 minutes
          updatedQueue.push(item);
          console.log(`⏰ Queued email failed, retrying in ${item.attempts * 5} minutes`);
        }
      } catch (error) {
        item.attempts++;
        item.lastAttempt = now;
        item.nextRetry = now + (item.attempts * 300000);
        updatedQueue.push(item);
        console.error('❌ Queued email retry failed:', error);
      }
    } else if (item.attempts >= 5) {
      console.warn('🗑️ Giving up on queued email after 5 attempts:', item.complaint.id);
    } else {
      updatedQueue.push(item);
    }
  }

  localStorage.setItem(EMAIL_QUEUE_KEY, JSON.stringify(updatedQueue));
};

// Direct email sending (uses FormSubmit)
const sendEmailDirectly = async (complaint: Complaint) => {
  try {
    console.log('📧 Sending complaint via FormSubmit to:', complaint.authorityEmail);
    
    // Create FormData as FormSubmit expects
    const formData = new FormData();
    formData.append('email', complaint.authorityEmail);
    formData.append('subject', `Road Complaint Report - ${complaint.id}`);
    formData.append('name', complaint.id);
    formData.append('message', generateEmailContent(complaint));
    formData.append('_captcha', 'false');
    formData.append('_next', ''); // Optional: redirect URL after submission

    const response = await fetch(FORMSUBMIT_ENDPOINT, {
      method: 'POST',
      body: formData
    });

    console.log('📧 FormSubmit response status:', response.status);
    
    if (response.ok) {
      const responseText = await response.text();
      console.log('✅ Email sent successfully via FormSubmit to:', complaint.authorityEmail);
      return { success: true, emailSent: true, method: 'formsubmit', data: responseText };
    } else if (response.status === 429) {
      console.warn('⚠️ FormSubmit rate limited (429 Too Many Requests)');
      return { success: true, emailSent: false, method: 'formsubmit', error: 'Rate limited' };
    } else {
      console.warn('⚠️ FormSubmit failed with status:', response.status);
      try {
        const errorText = await response.text();
        console.error('❌ FormSubmit error details:', errorText);
      } catch (readError) {
        console.error('❌ Could not read error response:', readError);
      }
      return { success: true, emailSent: false, method: 'formsubmit', error: `HTTP ${response.status}` };
    }
  } catch (formSubmitError) {
    console.error('❌ FormSubmit error:', formSubmitError);
    return { success: true, emailSent: false, error: String(formSubmitError) };
  }
};

// Get all children locations from localStorage
export const getChildrenLocations = (): Record<string, {
  child_id: string;
  name: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}> => {
  try {
    const data = localStorage.getItem(CHILDREN_LOCATIONS_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error reading children locations:', error);
  }
  return {};
};

// Save a child location to localStorage
export const saveChildLocation = (childId: string, name: string, latitude: number, longitude: number) => {
  try {
    const locations = getChildrenLocations();
    locations[childId] = {
      child_id: childId,
      name: name,
      latitude: latitude,
      longitude: longitude,
      timestamp: new Date().toISOString()
    };
    localStorage.setItem(CHILDREN_LOCATIONS_KEY, JSON.stringify(locations));
    console.log(`📍 Saved location for ${name} (${childId})`);
  } catch (error) {
    console.error('Error saving child location:', error);
  }
};

// Remove a child location from localStorage (when child logs out)
export const removeChildLocation = (childId: string) => {
  try {
    const locations = getChildrenLocations();
    delete locations[childId];
    localStorage.setItem(CHILDREN_LOCATIONS_KEY, JSON.stringify(locations));
    console.log(`👋 Removed location for ${childId}`);
  } catch (error) {
    console.error('Error removing child location:', error);
  }
};

// Save driver route path for child simulation
export const saveDriverRoute = (routePath: [number, number][]) => {
  try {
    localStorage.setItem(DRIVER_ROUTE_KEY, JSON.stringify(routePath));
    console.log('🛣️ Saved driver route for child simulation');
  } catch (error) {
    console.error('Error saving driver route:', error);
  }
};

// Get driver route path
export const getDriverRoute = (): [number, number][] | null => {
  try {
    const data = localStorage.getItem(DRIVER_ROUTE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error reading driver route:', error);
  }
  return null;
};

// Complaints storage
const COMPLAINTS_KEY = 'driver_complaints';

export interface Complaint {
  id: string;
  description: string;
  locationDesc?: string; // optional typed location/address
  photoBase64: string;
  lat: number;
  lng: number;
  timestamp: string;
  authorityEmail: string;
}

// Save a complaint to localStorage
// Generate email content for complaint
const generateEmailContent = (complaint: Complaint): string => {
  return `Complaint ID: ${complaint.id}\nDate: ${new Date(complaint.timestamp).toLocaleString()}\n\nISSUE:\n${complaint.description}\n\nLOCATION:\n${complaint.locationDesc || 'Not specified'}\nCoordinates: ${complaint.lat.toFixed(5)}, ${complaint.lng.toFixed(5)}\n\nPhoto: ${complaint.photoBase64 ? 'Yes' : 'No'}`;
};

export const saveComplaint = async (complaint: Complaint) => {
  try {
    // Step 1: Always save to localStorage first
    const existing = getComplaints();
    existing.push(complaint);
    localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(existing));
    console.log('📢 Saved complaint to localStorage:', complaint.id);

    // Step 2: Send email via FormSubmit
    const result = await sendEmailDirectly(complaint);
    
    if (result.emailSent) {
      console.log('✅ Email sent successfully via FormSubmit');
      return { success: true, emailSent: true, method: 'formsubmit' };
    } else {
      // Email failed - add to queue for later retry
      console.log('📧 Email failed, adding to queue for retry');
      addToEmailQueue(complaint);
      return { 
        success: true, 
        emailSent: false, 
        queued: true,
        warning: 'Email queued for retry. Will be sent automatically later.' 
      };
    }
  } catch (storageError) {
    console.error('❌ Critical error - failed to save complaint:', storageError);
    throw storageError;
  }
};

// Retrieve complaints
export const getComplaints = (): Complaint[] => {
  try {
    const data = localStorage.getItem(COMPLAINTS_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error reading complaints:', error);
  }
  return [];
};

// Mock firestore for compatibility
export const firestore = {
  collection: (name: string) => ({
    doc: (id: string) => ({
      set: async (data: any) => {
        saveChildLocation(data.child_id, data.name, data.latitude, data.longitude);
      }
    }),
    get: async () => {
      const locations = getChildrenLocations();
      return {
        docs: Object.values(locations).map((d: any) => ({ data: () => d }))
      };
    }
  })
};

// Mock auth for child login
export const mockAuth = {
  currentUser: null as { uid: string; email: string } | null,
  
  signInWithEmailAndPassword: async (email: string, password: string) => {
    console.log('🔐 Signing in...', { email });
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const user = {
      uid: `child_${Date.now()}`,
      email: email
    };
    
    mockAuth.currentUser = user;
    console.log('✅ Sign in successful', user);
    return { user };
  },
  
  signOut: async () => {
    console.log('🔐 Signing out...');
    const user = mockAuth.currentUser;
    if (user) {
      removeChildLocation(user.email);
    }
    mockAuth.currentUser = null;
    console.log('✅ Sign out successful');
  }
};

// Export auth as mockAuth
export const auth = mockAuth;

// Helper function to get current user
export const getCurrentUser = () => {
  return mockAuth.currentUser;
};

// Firebase config placeholder (not used anymore)
export const firebaseConfig = null;
