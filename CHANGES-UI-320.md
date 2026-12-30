# v320
- Android Back no longer closes the app. It closes an open pop-up or the menu, then returns to the previous screen.
- On the Dashboard it asks "Are you sure you want to exit?" (Yes, or Back again, closes the app; No stays).
- js/back.js (new), js/app.js, css/styles.css, package.json (@capacitor/app); sw.js: cache ielts-v320.
- Rebuild the APK: npm install, then sync.
