import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAn3fIxT1dNTI4N4GjqR1yH1I8StkOFmgw",
  authDomain: "webrag-451411.firebaseapp.com",
  projectId: "webrag-451411",
  storageBucket: "webrag-451411.firebasestorage.app",
  messagingSenderId: "937599122816",
  appId: "1:937599122816:web:22aaddbcf96625a2d95565"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);