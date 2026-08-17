process.env.BACKEND_BASE_URL ??= 'http://localhost:3002/api';
process.env.BACKEND_ORIGIN ??= 'http://localhost:3002';
process.env.APP_PUBLIC_ORIGIN ??= 'http://localhost:3000';
process.env.NODE_ENV ??= 'test';
process.env.E2E_MOCK_GOOGLE ??= 'true';
process.env.GOOGLE_CLIENT_ID ??= 'test-google-client-id';
process.env.GOOGLE_CLIENT_SECRET ??= 'test-google-client-secret';
process.env.OAUTH_STATE_SECRET ??= 'test-oauth-state-secret-0123456789abcdef';

if (typeof Element !== 'undefined') {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => undefined;
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => undefined;
  }
}

import '@testing-library/jest-dom/vitest';

