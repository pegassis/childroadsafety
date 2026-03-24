Create a React web application for the Child Side of a Road Safety Tracking System.

Tech Stack:

React (Vite)

JavaScript

Node.js and npm

Firebase Authentication

Firebase Firestore

Browser Geolocation API

Google Maps API (for testing preview)

Project Goal:
This website will be used by children to share their live GPS location so nearby drivers can see them on a map and get alerts if they are within 20 meters.

Features Required:

Child Login Page

Simple login form with Child ID and Password

Use Firebase Authentication

After successful login redirect to /child-dashboard

Child Dashboard

Display a message like "Location Sharing Active"

Ask for location permission when the page loads

If permission granted, start tracking the child's GPS location

Live Location Tracking

Use navigator.geolocation.watchPosition

Enable high accuracy

Continuously get latitude and longitude

Send Location to Firebase

Store child location in Firestore

Collection name: children_locations

Document ID should be the child's user ID

Fields:

latitude

longitude

timestamp

Update Frequency

Send location updates every 5 seconds to reduce database load.

UI Requirements

Clean minimal UI

Show:

login page

dashboard

location sharing status

error message if location permission is denied

Error Handling

If location permission denied show:
"Location permission is required for safety tracking."

Project Structure

src/
components/
pages/
ChildLogin.jsx
ChildDashboard.jsx
firebase/
firebaseConfig.js
App.jsx
main.jsx

Code Requirements

Use React hooks

Use useEffect to start location tracking

Use Firebase Firestore setDoc to update location

Write clean modular code

Extra

Add console logs so we can test if location is updating correctly.

Generate the full React code for all required files.