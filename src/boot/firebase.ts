import { defineBoot } from '#q-app';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { firebaseConfig } from '@/config/firebase';

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

auth.languageCode = 'zh-TW';

// Local development: npm run dev:emu (together with npm run emulators)
// app-vite injects "true" as a boolean literal, so normalise via String()
export const usingEmulator = String(import.meta.env.QCLI_EMULATOR) === 'true';
if (usingEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export default defineBoot(() => {
  if (import.meta.env.PROD && !usingEmulator) {
    void isSupported().then((ok) => {
      if (ok) getAnalytics(firebaseApp);
    });
  }
});
