const GOOGLE_GSI_SCRIPT_ID = 'google-identity-services-sdk';
const GOOGLE_GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let sdkPromise = null;
let initPromise = null;
let pendingClientId = '';
let initializedClientId = '';
let activeCredentialHandler = null;

function dispatchGoogleCredential(response) {
  if (typeof activeCredentialHandler === 'function') {
    activeCredentialHandler(response);
  }
}

export function setGoogleCredentialHandler(handler) {
  activeCredentialHandler = typeof handler === 'function' ? handler : null;
}

export function clearGoogleCredentialHandler(handler) {
  if (!handler || activeCredentialHandler === handler) {
    activeCredentialHandler = null;
  }
}

export function loadGoogleSdk() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise((resolve, reject) => {
    let script = document.getElementById(GOOGLE_GSI_SCRIPT_ID);
    const created = !script;

    const cleanup = () => {
      if (!script) return;
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };

    const onLoad = () => {
      cleanup();
      if (window.google?.accounts?.id) {
        resolve(window.google.accounts.id);
      } else {
        sdkPromise = null;
        reject(new Error('Google Sign-In SDK loaded without accounts.id.'));
      }
    };

    const onError = () => {
      cleanup();
      sdkPromise = null;
      reject(new Error('Could not load Google Sign-In SDK.'));
    };

    if (!script) {
      script = document.createElement('script');
      script.id = GOOGLE_GSI_SCRIPT_ID;
      script.src = GOOGLE_GSI_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
    }

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    if (created) {
      document.head.appendChild(script);
    } else if (window.google?.accounts?.id) {
      onLoad();
    }
  });

  return sdkPromise;
}

export function ensureGoogleInitialized(clientId) {
  if (!clientId) {
    return Promise.resolve(false);
  }

  if (initializedClientId === clientId && window.google?.accounts?.id) {
    return Promise.resolve(true);
  }

  if (initPromise && pendingClientId === clientId) {
    return initPromise;
  }

  pendingClientId = clientId;
  initPromise = loadGoogleSdk()
    .then((gis) => {
      if (!gis) return false;
      if (initializedClientId !== clientId) {
        initializedClientId = clientId;
        gis.initialize({
          client_id: clientId,
          callback: dispatchGoogleCredential,
        });
      }
      return true;
    })
    .catch((err) => {
      if (pendingClientId === clientId) {
        pendingClientId = '';
        initPromise = null;
      }
      throw err;
    });

  return initPromise;
}

export async function renderGoogleButton(container, { clientId, text = 'continue_with', isCancelled } = {}) {
  if (!container || !clientId) return false;
  const ready = await ensureGoogleInitialized(clientId);
  if (!ready || isCancelled?.() || !container.isConnected || !window.google?.accounts?.id) {
    return false;
  }

  container.innerHTML = '';
  window.google.accounts.id.renderButton(container, {
    theme: 'outline',
    size: 'large',
    width: 320,
    text,
  });
  return true;
}

export function resetGoogleAuthForTests() {
  sdkPromise = null;
  initPromise = null;
  pendingClientId = '';
  initializedClientId = '';
  activeCredentialHandler = null;
}
