declare global {
  interface ImportMeta {
    readonly env?: Record<string, string>;
  }
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (res: {
              access_token?: string;
              expires_in?: number;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => { requestAccessToken: (cfg?: { prompt?: string }) => void };
          revoke: (token: string, done?: () => void) => void;
        };
      };
      picker?: {
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setCallback: (cb: (data: PickerCallbackData) => void) => unknown;
          setOrigin: (origin: string) => unknown;
          enableFeature: (feature: unknown) => unknown;
          build: () => { setVisible: (visible: boolean) => void };
        };
        ViewId: {
          DOCS_IMAGES: unknown;
          DOCS: unknown;
        };
        Feature: {
          MULTISELECT_ENABLED: unknown;
        };
        Action: {
          PICKED: string;
        };
      };
    };
    gapi?: {
      load: (api: string, cb: () => void) => void;
    };
  }
}

export interface PickerCallbackData {
  action: string;
  docs?: Array<{
    id: string;
    name: string;
    mimeType?: string;
    url?: string;
  }>;
}

export const SCOPES: string[] = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

const DEFAULT_EXPIRY_S = 3599;
const EXPIRY_BUFFER_S = 300;
const AUTH_TIMEOUT_MS = 60_000;

let tokenClient: { requestAccessToken: (cfg?: { prompt?: string }) => void } | null = null;
let inFlightRequest: Promise<string> | null = null;
let authInitialized = false;
// In-memory only: NEVER localStorage, sessionStorage, or IndexedDB.
let cachedAccessToken: string | null = null;
let tokenExpiryTime: number | null = null;
let pendingResolve: ((token: string) => void) | null = null;
let pendingReject: ((err: Error) => void) | null = null;

export function resolveGoogleClientId(): string {
  const cid = import.meta.env?.VITE_GOOGLE_CLIENT_ID || '';
  if (!cid || cid.startsWith('YOUR_CLIENT_ID')) return '';
  return cid;
}

export function setAccessToken(token: string, expiresInSeconds = DEFAULT_EXPIRY_S): void {
  cachedAccessToken = token;
  tokenExpiryTime = Date.now() + (expiresInSeconds - EXPIRY_BUFFER_S) * 1000;
}

export function initGoogleAuth(clientId = resolveGoogleClientId()): void {
  if (authInitialized || typeof window === 'undefined' || !window.google?.accounts?.oauth2) return;
  if (!clientId) return;

  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES.join(' '),
    callback: (res) => {
      const [resolve, reject] = [pendingResolve, pendingReject];
      pendingResolve = pendingReject = null;
      if (res.error) return reject?.(new Error(res.error_description || res.error));
      if (!res.access_token) return reject?.(new Error('No access_token returned by GSI.'));
      if (!resolve) return;
      setAccessToken(res.access_token, res.expires_in || DEFAULT_EXPIRY_S);
      resolve(res.access_token);
    },
    error_callback: (err) => {
      const reject = pendingReject;
      pendingResolve = pendingReject = null;
      reject?.(new Error(err.message || err.type || 'popup_closed_or_blocked'));
    },
  });
  authInitialized = true;
}

export function hasValidAccessToken(): boolean {
  return Boolean(cachedAccessToken && tokenExpiryTime && Date.now() < tokenExpiryTime);
}

export function clearAccessToken(): void {
  cachedAccessToken = tokenExpiryTime = null;
  const reject = pendingReject;
  pendingResolve = pendingReject = inFlightRequest = null;
  reject?.(new Error('Authentication cleared'));
}

export async function getAccessToken(
  options: { interactive?: boolean; prompt?: string } = { interactive: true }
): Promise<string> {
  if (hasValidAccessToken() && cachedAccessToken) return cachedAccessToken;
  if (!options.interactive) throw new Error('Not authenticated');
  if (!authInitialized) initGoogleAuth();
  if (!tokenClient) {
    throw new Error(
      'Google Picker requires VITE_GOOGLE_CLIENT_ID to be configured.'
    );
  }
  if (inFlightRequest) return inFlightRequest;

  const client = tokenClient;
  inFlightRequest = new Promise<string>((resolve, reject) => {
    const tid = window.setTimeout(() => {
      if (!pendingReject) return;
      pendingResolve = pendingReject = inFlightRequest = null;
      reject(new Error('timeout: Google authorization popup timed out.'));
    }, AUTH_TIMEOUT_MS);

    pendingResolve = (t) => {
      window.clearTimeout(tid);
      inFlightRequest = null;
      resolve(t);
    };
    pendingReject = (e) => {
      window.clearTimeout(tid);
      inFlightRequest = null;
      reject(e);
    };
    try {
      client.requestAccessToken(
        options.prompt !== undefined ? { prompt: options.prompt } : {}
      );
    } catch (err) {
      window.clearTimeout(tid);
      pendingResolve = pendingReject = inFlightRequest = null;
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
  return inFlightRequest;
}

export async function openGoogleDriveImagePicker(): Promise<
  Array<{ id: string; name: string; dataUrl: string }>
> {
  const token = await getAccessToken({ interactive: true });
  if (!window.gapi) {
    throw new Error('Google Picker script not loaded yet.');
  }

  await new Promise<void>((resolve) => {
    window.gapi!.load('picker', () => resolve());
  });

  if (!window.google?.picker) {
    throw new Error('Google Picker failed to initialize.');
  }

  const pickerApi = window.google.picker;
  const pickerOrigin = window.location.ancestorOrigins?.length
    ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
    : window.location.origin;

  const pickedDocs = await new Promise<Array<{ id: string; name: string }>>((resolve) => {
    const builder = pickerApi.PickerBuilder
      ? new pickerApi.PickerBuilder()
      : null;
    if (!builder) {
      resolve([]);
      return;
    }

    interface PickerBuilderChain {
      addView: (v: unknown) => PickerBuilderChain;
      enableFeature: (f: unknown) => PickerBuilderChain;
      setOAuthToken: (t: string) => PickerBuilderChain;
      setOrigin: (o: string) => PickerBuilderChain;
      setCallback: (cb: (d: PickerCallbackData) => void) => PickerBuilderChain;
      build: () => { setVisible: (v: boolean) => void };
    }

    // Starter Tier: omit .setDeveloperKey; .setOAuthToken + .setOrigin works cleanly.
    const picker = (builder as unknown as PickerBuilderChain)
      .addView(pickerApi.ViewId.DOCS_IMAGES)
      .enableFeature(pickerApi.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(token)
      .setOrigin(pickerOrigin)
      .setCallback((data: PickerCallbackData) => {
        if (data.action === pickerApi.Action.PICKED && data.docs) {
          resolve(data.docs.map((d) => ({ id: d.id, name: d.name })));
        } else if (data.action === 'cancel') {
          resolve([]);
        }
      })
      .build();

    picker.setVisible(true);
  });

  const results: Array<{ id: string; name: string; dataUrl: string }> = [];
  for (const doc of pickedDocs) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(doc.id)}?alt=media`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.status === 401) {
      clearAccessToken();
      throw new Error('401 Unauthorized: Google session expired. Please authorize again.');
    }
    if (!res.ok) continue;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed reading downloaded Drive image'));
      reader.readAsDataURL(blob);
    });
    results.push({ id: doc.id, name: doc.name, dataUrl });
  }
  return results;
}
