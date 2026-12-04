import { createClient } from '@neon/neon-js/supabase';
import { createAuthClient } from '@neon/neon-js/auth';

/**
 * Bootstrap Neon Auth + Data API for classic (non-module) script.js.
 * Expects window.NEON_AUTH_BASE_URL and window.NEON_DATA_API_URL (or window.NEON_URL).
 */
function createNeonClientFromConfig() {
	const authUrl = typeof window.NEON_AUTH_BASE_URL === 'string' ? window.NEON_AUTH_BASE_URL.trim() : '';
	const dataApiUrl = typeof window.NEON_DATA_API_URL === 'string' ? window.NEON_DATA_API_URL.trim() : '';
	const baseUrl = typeof window.NEON_URL === 'string' ? window.NEON_URL.trim() : '';

	if (authUrl && dataApiUrl) {
		return createClient({
			auth: { url: authUrl },
			dataApi: { url: dataApiUrl }
		});
	}
	if (baseUrl) {
		return createClient(baseUrl);
	}
	return null;
}

function createNeonPasswordResetClient() {
	const authUrl = typeof window.NEON_AUTH_BASE_URL === 'string' ? window.NEON_AUTH_BASE_URL.trim() : '';
	if (!authUrl) return null;
	// Vanilla Better Auth client exposes resetPassword / requestPasswordReset
	return createAuthClient(authUrl);
}

window.createNeonClientFromConfig = createNeonClientFromConfig;
window.createNeonPasswordResetClient = createNeonPasswordResetClient;

window.neonClientReady = Promise.resolve().then(() => {
	try {
		const client = createNeonClientFromConfig();
		window.neonClient = client;
		window.neonPasswordResetClient = createNeonPasswordResetClient();
		return client;
	} catch (err) {
		console.warn('Neon client init failed:', err);
		window.neonClient = null;
		window.neonPasswordResetClient = null;
		return null;
	}
});
