
import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';


const firebaseConfig = {
  apiKey: "AIzaSyC8tLfajRiTfDflIC9NFQRz4_LLiP0KMkQ",
  authDomain: "outfitbuddyfirebase.firebaseapp.com",
  projectId: "outfitbuddyfirebase",
  storageBucket: "outfitbuddyfirebase.appspot.com",
  messagingSenderId: "348282541034",
  appId: "1:348282541034:web:10bcfb8a90d68820ea5893",
  measurementId: "G-10R2B4EZJ7"
};


const app = initializeApp(firebaseConfig);


export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

export default app;
