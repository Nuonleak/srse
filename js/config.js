// CSL Dictionary Configuration
// API URL - automatically detects Vercel domain or uses localhost for development
const CSL_CONFIG = {
  API_BASE_URL: window.location.hostname.includes('vercel.app')
    ? 'https://' + window.location.hostname + '/api'
    : 'http://localhost:8000/api',
  APP_NAME: 'CSL Dictionary',
  APP_VERSION: '1.0.0',

  // Real-time polling interval (milliseconds)
  POLL_INTERVAL: 5000,

  // Admin credentials (for demo - change in production)
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'admin123',

  // ============================================================
  // GOOGLE SHEETS CLOUD SYNC (AUTOMATIC - no user input needed)
  // ============================================================
  // Your Google Sheet ID (from your sheet URL)
  GOOGLE_SHEET_ID: '16fFffVqkiOOEY0HobyBRryjzdatb-CUCET1NYtOW4nc',

  // Google Apps Script Web App URL - SET THIS AFTER DEPLOYING APPS SCRIPT
  // Format: 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec'
  // Leave empty '' until you deploy the Apps Script (see instructions below)
  GOOGLE_SHEETS_API_URL: '',
};