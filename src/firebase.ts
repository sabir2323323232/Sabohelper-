import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const FIREBASE_DATABASE_ID =
  'ai-studio-android-sabohelp-6de3d0be-7cb6-4df6-8d38-683ed514892f';

export const firebaseConfig = {
  apiKey: 'AIzaSyA0a77nghOjnXRxXbMEctrwkqaW_c9fAIE',
  authDomain: 'taskly-66613.firebaseapp.com',
  databaseURL: 'https://taskly-66613-default-rtdb.firebaseio.com',
  projectId: 'taskly-66613',
  storageBucket: 'taskly-66613.firebasestorage.app',
  messagingSenderId: '1034439982186',
  appId: '1:1034439982186:web:d0a1d7486c97771a709e13',
  measurementId: 'G-473BMR2N3D',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db = getFirestore(app, FIREBASE_DATABASE_ID);
