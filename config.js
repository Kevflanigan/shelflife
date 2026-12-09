// Optional settings. Leave firebase as null to keep everything on this device.
window.SHELFLIFE_CONFIG = {
  // Paste the firebaseConfig object from Firebase console > Project settings > Your apps > Web app:
  firebase: null,
  // {
  //   apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..."
  // },
  // Advisor endpoint served by worker.js (same site). Set to null to use shelf-only matches.
  advisorUrl: "/api/advisor"
};
