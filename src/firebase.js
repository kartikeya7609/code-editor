import { initializeApp, getApps, getApp } from "firebase/app";
import {
    getAuth,
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged
} from "firebase/auth";
import {
    getFirestore,
    collection,
    addDoc,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
    orderBy,
    deleteDoc
} from "firebase/firestore";

// TODO: Replace with your Firebase Project Configuration
const firebaseConfig = {
    apiKey: "AIzaSyBMeDxtloblDOAlmtqUCLemJQbRHLudcCM",
    authDomain: "code-editor-4805a.firebaseapp.com",
    projectId: "code-editor-4805a",
    storageBucket: "code-editor-4805a.firebasestorage.app",
    messagingSenderId: "544742947431",
    appId: "1:544742947431:web:116916d6d29822b3eb32c2",
    measurementId: "G-Y19SRMSLQZ"
};
// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

export {
    auth,
    db,
    signInWithPopup,
    GoogleAuthProvider,
    googleProvider,
    signOut,
    onAuthStateChanged,
    collection,
    addDoc,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
    orderBy,
    deleteDoc
};
