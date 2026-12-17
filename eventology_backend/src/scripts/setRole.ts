import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { initializeApp, cert, getApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const serviceAccountPath = path.resolve(__dirname, '../../serviceAccountKey.json');

if (!getApps().length) {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  } else if (
    process.env.GOOGLE_APPLICATION_CREDENTIALS &&
    fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)
  ) {
    initializeApp();
  } else if (fs.existsSync(serviceAccountPath)) {
    const serviceAccount = require(serviceAccountPath);
    initializeApp({ credential: cert(serviceAccount) });
  } else {
    console.error('\n❌ ERROR: Firebase Admin credentials are missing.');
    console.error('Set FIREBASE_SERVICE_ACCOUNT, GOOGLE_APPLICATION_CREDENTIALS, or provide serviceAccountKey.json.\n');
    process.exit(1);
  }
}

const args = process.argv.slice(2);
if (args.length < 2) {
  console.log('Usage: npm run set-role <uid> <role>');
  console.log('Roles: user, vendor, admin');
  process.exit(1);
}

const uid = args[0];
const newRole = args[1];

if (!['user', 'vendor', 'admin'].includes(newRole)) {
  console.error('Invalid role. Must be: user, vendor, admin');
  process.exit(1);
}

async function setRole() {
  try {
    // 1. Set Custom Claim
    await getAuth().setCustomUserClaims(uid, { role: newRole });
    console.log(`✅ Set custom claim { role: '${newRole}' } for UID: ${uid}`);

    // 2. Update Firestore user-data document to mirror the claim
    const firestoreDb = getFirestore(getApp(), 'user-data');

    await firestoreDb.collection('users').doc(uid).set({ role: newRole }, { merge: true });
    console.log(`✅ Updated Firestore users/${uid} with role: '${newRole}' in user-data database`);

    console.log('\nSUCCESS! The user must log out and log back in (or wait for token refresh) to receive the new permissions.');
  } catch (error) {
    console.error('Error setting role:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

setRole();
