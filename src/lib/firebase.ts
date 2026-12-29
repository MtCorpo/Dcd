import { initializeApp } from 'firebase/app';
import { FacebookAuthProvider, getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';

// Konfiguracja z sekretów Actions VITE_FIREBASE_* ma pierwszeństwo;
// bez sekretów działa konfiguracja appletu AI Studio (ten sam projekt,
// konto rec.global2@gmail.com) — jak w dillocrocodillo.ai.studio.
const env = import.meta.env as Record<string, string | undefined>;
const firebaseConfig = env.VITE_FIREBASE_API_KEY
  ? {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig.authDomain,
      projectId: env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || firebaseAppletConfig.storageBucket,
      messagingSenderId:
        env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseAppletConfig.messagingSenderId,
      appId: env.VITE_FIREBASE_APP_ID || firebaseAppletConfig.appId,
      measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || '',
      firestoreDatabaseId:
        env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || firebaseAppletConfig.firestoreDatabaseId,
    }
  : firebaseAppletConfig;

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Jeden profil MTC: logowanie social przez Firebase Auth.
// Dostawcy wymagają włączenia w konsoli Firebase (Facebook: aplikacja
// Meta, Apple: konto Apple Developer). WhatsApp i Instagram nie mają
// dostawcy Firebase Auth — służą tylko jako kontakt/link do profilu.
export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');
export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

export const BOOTSTRAPPED_ADMIN_EMAIL = 'rec.global2@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'rec.global2@gmail.com',
  'dillocrocodillo@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.some((e) => e === normalized);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Błąd połączenia z Firebase: klient jest offline. Sprawdź konfigurację.');
    }
  }
}

void testConnection();
