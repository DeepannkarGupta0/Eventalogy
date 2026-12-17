import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { initializeApp, cert, getApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export function initVerifyFirestore(options?: { customDb?: any }): any {
  if (options?.customDb) {
    return options.customDb;
  }

  let app: any;
  if (getApps().length > 0) {
    app = getApp();
  } else {
    const serviceAccountPath = path.resolve(__dirname, '../../serviceAccountKey.json');
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        app = initializeApp({ credential: cert(parsed) });
      } catch (e: any) {
        throw new Error(
          `FIREBASE_SERVICE_ACCOUNT is set but not valid JSON: ${e?.message || e}`
        );
      }
    } else if (
      process.env.GOOGLE_APPLICATION_CREDENTIALS &&
      fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)
    ) {
      try {
        app = initializeApp();
      } catch (e: any) {
        throw new Error(
          `Failed to initialize Firebase Admin with GOOGLE_APPLICATION_CREDENTIALS: ${e?.message || e}`
        );
      }
    } else if (fs.existsSync(serviceAccountPath)) {
      try {
        const serviceAccount = require(serviceAccountPath);
        app = initializeApp({ credential: cert(serviceAccount) });
      } catch (e: any) {
        throw new Error(
          `Failed to initialize Firebase Admin from serviceAccountKey.json: ${e?.message || e}`
        );
      }
    } else {
      throw new Error(
        'Firebase Admin credentials are missing. Set FIREBASE_SERVICE_ACCOUNT, GOOGLE_APPLICATION_CREDENTIALS, or provide serviceAccountKey.json.'
      );
    }
  }

  try {
    return getFirestore(app, 'user-data');
  } catch (err: any) {
    throw new Error(
      `Failed to initialize Firestore 'user-data' database: ${err?.message || err}`
    );
  }
}

export function formatOverallStatus(passed: boolean, totalCount: number): string {
  if (!passed) return 'FAIL';
  if (totalCount === 0) return 'PASS (Empty Collection)';
  return 'PASS';
}
