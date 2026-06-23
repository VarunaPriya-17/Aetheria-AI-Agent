import { initializeApp, getApps, getApp, deleteApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDocs, deleteDoc, collection, query, where, orderBy, writeBatch } from 'firebase/firestore';
import { getAuth, signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider, signOut, onAuthStateChanged } from 'firebase/auth';

// Helper to check if credentials exist and return a config object
export function getFirebaseConfig() {
  // Try loading from environment variables first
  const envConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
  };

  if (envConfig.apiKey && envConfig.projectId) {
    return envConfig;
  }

  // Fall back to localStorage settings
  try {
    const savedConfigStr = localStorage.getItem('aetheria_firebase_config');
    if (savedConfigStr) {
      const savedConfig = JSON.parse(savedConfigStr);
      if (savedConfig.apiKey && savedConfig.projectId) {
        return savedConfig;
      }
    }
  } catch (e) {
    console.error("Failed to parse saved Firebase config:", e);
  }

  return null;
}

let firebaseApp = null;
let db = null;
let auth = null;

export function initFirebase() {
  const config = getFirebaseConfig();
  if (!config) {
    firebaseApp = null;
    db = null;
    return null;
  }

  try {
    const activeApps = getApps();
    if (activeApps.length > 0) {
      // Clean up previous apps to ensure the new config is applied instantly in HMR/reloads
      for (const app of activeApps) {
        deleteApp(app).catch(err => console.error("Error deleting old app:", err));
      }
    }
    firebaseApp = initializeApp(config);
    db = getFirestore(firebaseApp);
    auth = getAuth(firebaseApp);
    return db;
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    db = null;
    auth = null;
    firebaseApp = null;
    return null;
  }
}

// Get database instance (auto-init if needed)
export function getDB() {
  if (db) return db;
  return initFirebase();
}

// Check if Firebase is configured and initialized
export function isFirebaseConnected() {
  return getDB() !== null;
}

// Get auth instance (auto-init if needed)
export function getAuthInstance() {
  if (auth) return auth;
  getDB(); // triggers initFirebase if db is not initialized
  return auth;
}

// Open Google Sign-In popup
export function signInWithGoogle() {
  const authObj = getAuthInstance();
  if (!authObj) throw new Error("Firebase Authentication is not configured.");
  const provider = new GoogleAuthProvider();
  return signInWithPopup(authObj, provider);
}

// Open Google Sign-In via Redirect (avoids browser popup and COOP block issues)
export function signInWithGoogleRedirect() {
  const authObj = getAuthInstance();
  if (!authObj) throw new Error("Firebase Authentication is not configured.");
  const provider = new GoogleAuthProvider();
  return signInWithRedirect(authObj, provider);
}

// Get the result of the redirect flow on page load
export function handleRedirectResult() {
  const authObj = getAuthInstance();
  if (!authObj) return Promise.resolve(null);
  return getRedirectResult(authObj);
}

// Sign out user
export function signOutUser() {
  const authObj = getAuthInstance();
  if (!authObj) return Promise.resolve();
  return signOut(authObj);
}

// Listen to auth state changes
export function onAuthStateChangedListener(callback) {
  const authObj = getAuthInstance();
  if (!authObj) return () => {};
  return onAuthStateChanged(authObj, callback);
}

// Save or update a chat session in Firestore
export async function saveChatSession(chatId, title, messages, userId) {
  const database = getDB();
  if (!database) return false;

  try {
    const chatDocRef = doc(database, "chats", chatId);
    await setDoc(chatDocRef, {
      id: chatId,
      title: title,
      messages: messages,
      userId: userId,
      updatedAt: Date.now()
    }, { merge: true });
    return true;
  } catch (error) {
    console.error("Failed to save chat to Firestore:", error);
    throw error;
  }
}

// Fetch all chats for a specific user
export async function fetchChatSessions(userId) {
  const database = getDB();
  if (!database) return [];

  try {
    const chatsCol = collection(database, "chats");
    const q = query(
      chatsCol,
      where("userId", "==", userId)
    );
    const querySnapshot = await getDocs(q);
    const chats = [];
    querySnapshot.forEach((doc) => {
      chats.push(doc.data());
    });
    // Sort in memory by updatedAt descending to avoid requiring composite indexes!
    chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return chats;
  } catch (error) {
    console.error("Failed to fetch chats from Firestore:", error);
    throw error;
  }
}

// Delete a single chat session
export async function deleteChatSession(chatId) {
  const database = getDB();
  if (!database) return false;

  try {
    const chatDocRef = doc(database, "chats", chatId);
    await deleteDoc(chatDocRef);
    return true;
  } catch (error) {
    console.error("Failed to delete chat from Firestore:", error);
    throw error;
  }
}

// Clear all chats for a specific user
export async function clearAllChatSessions(userId) {
  const database = getDB();
  if (!database) return false;

  try {
    const chatsCol = collection(database, "chats");
    const q = query(chatsCol, where("userId", "==", userId));
    const querySnapshot = await getDocs(q);
    
    const batch = writeBatch(database);
    querySnapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
    return true;
  } catch (error) {
    console.error("Failed to clear all chats from Firestore:", error);
    throw error;
  }
}
