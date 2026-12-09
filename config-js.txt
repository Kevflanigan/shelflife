// Optional settings. Leave firebase as null to keep everything on this device.
window.SHELFLIFE_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCJBDGd7Atcl1syIaIPSlKvXQ6D3cSqxzc",
    authDomain: "shelf-life-c3ca9.firebaseapp.com",
    projectId: "shelf-life-c3ca9",
    storageBucket: "shelf-life-c3ca9.firebasestorage.app",
    messagingSenderId: "973983315367",
    appId: "1:973983315367:web:23fe4a40e7f2862e803282"
  },
  // Advisor endpoint served by worker.js (same site). Set to null to use shelf-only matches.
  advisorUrl: "/api/advisor"
};
