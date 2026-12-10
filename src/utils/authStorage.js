let inMemoryAccessToken = null;
let inMemoryUser = null;
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener({ token: inMemoryAccessToken, user: inMemoryUser });
    } catch {
      // ignore listener errors
    }
  });
}

export function getAuthToken() {
  return inMemoryAccessToken;
}

export function getStoredUser() {
  return inMemoryUser;
}

export function saveAuthSession(token, user) {
  inMemoryAccessToken = token || null;
  if (user !== undefined) {
    inMemoryUser = user || null;
  }
  notifyListeners();
}

export function clearAuthSession() {
  inMemoryAccessToken = null;
  inMemoryUser = null;
  notifyListeners();
}

export function subscribeAuthChange(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
