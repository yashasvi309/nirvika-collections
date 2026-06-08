// js/firebase-config.js

// 1. Import the specific Firebase functions we need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

// 2. Your Firebase Configuration (You'll get this from your Firebase Console)
const firebaseConfig = {
    apiKey: "AIzaSyBKs3s-Y0RYKrcdpKIrq5vvusfFZQwfl_U",
    authDomain: "nirvika-store.firebaseapp.com",
    projectId: "nirvika-store",
    storageBucket: "nirvika-store.appspot.com",
    messagingSenderId: "215333343705",
    appId: "1:215333343705:web:7946ffd2e968a4c32fc9c8",
    measurementId: "G-RN90J5MMK9"
};

// 3. Initialize Firebase, Firestore, Auth, and Storage
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

// Export for use in other modules
export { app, db, auth, storage };
