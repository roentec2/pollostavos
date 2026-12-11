import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import fs from 'node:fs';
import { doc, getDoc, getDocs, collection, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

/**
 * Security test suite verifying all "Dirty Dozen" adversarial payloads are rejected
 * with PERMISSION_DENIED against firestore.rules.
 */
export async function runRulesSecurityTests() {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: 'gen-lang-client-0945351694',
    firestore: { rules },
  });

  try {
    const adminCtx = testEnv.authenticatedContext('admin-uid-1', {
      email: 'rrrayas@gmail.com',
      email_verified: true,
    });
    const spoofedEmailCtx = testEnv.authenticatedContext('attacker-uid', {
      email: 'rrrayas@gmail.com',
      email_verified: false,
    });
    const regularUserCtx = testEnv.authenticatedContext('user-uid-2', {
      email: 'cliente@gmail.com',
      email_verified: true,
    });
    const unauthCtx = testEnv.unauthenticatedContext();

    // Seed valid baseline docs as admin
    await assertSucceeds(
      setDoc(doc(adminCtx.firestore(), 'adminConfig', 'sheets'), {
        spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUvWxYz123456',
        spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit',
        adminEmail: 'rrrayas@gmail.com',
        updatedByUid: 'admin-uid-1',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // 1. Unauthenticated read of private sheet config
    await assertFails(getDoc(doc(unauthCtx.firestore(), 'adminConfig', 'sheets')));
    // 2. Regular signed-in user read of private sheet config
    await assertFails(getDoc(doc(regularUserCtx.firestore(), 'adminConfig', 'sheets')));
    // 3. Unverified email spoofing admin email
    await assertFails(getDoc(doc(spoofedEmailCtx.firestore(), 'adminConfig', 'sheets')));
    // 4. Self-assigned admin privilege escalation
    await assertFails(
      setDoc(doc(regularUserCtx.firestore(), 'admins', 'user-uid-2'), {
        uid: 'user-uid-2',
        email: 'cliente@gmail.com',
        role: 'admin',
        addedByUid: 'user-uid-2',
        createdAt: serverTimestamp(),
      })
    );
    // 5. Shadow/ghost field on adminConfig
    await assertFails(
      updateDoc(doc(adminCtx.firestore(), 'adminConfig', 'sheets'), {
        isVerified: true,
        updatedAt: serverTimestamp(),
      })
    );
    // 6. Shadow sheet link leaked into publicCatalog
    await assertFails(
      setDoc(doc(adminCtx.firestore(), 'publicCatalog', 'current'), {
        spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // 7. Author spoofing on publicCatalog
    await assertFails(
      setDoc(doc(adminCtx.firestore(), 'publicCatalog', 'current'), {
        storeInfo: { name: 'Pollos Tavos' },
        promoItems: [],
        polloVariants: [],
        carneVariants: [],
        paqueteItems: [],
        salchichaVariants: [],
        salchichaPrepVariants: [],
        complementoCards: [],
        extraSideRows: [],
        menuHeroImages: {},
        source: 'sheets',
        lastSyncedAt: '2026-12-08T00:00:00Z',
        updatedByUid: 'someone-else',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // 8. Forged timestamp instead of request.time
    await assertFails(
      updateDoc(doc(adminCtx.firestore(), 'adminConfig', 'sheets'), {
        adminEmail: 'rrrayas@gmail.com',
        updatedByUid: 'admin-uid-1',
        updatedAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
      })
    );
    // 9. Mutating immutable createdAt
    await assertFails(
      updateDoc(doc(adminCtx.firestore(), 'adminConfig', 'sheets'), {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // 10. Invalid document ID poisoning
    await assertFails(getDoc(doc(unauthCtx.firestore(), 'publicCatalog', 'bad$id..dot')));
    // 11. Invalid spreadsheetUrl domain
    await assertFails(
      updateDoc(doc(adminCtx.firestore(), 'adminConfig', 'sheets'), {
        spreadsheetUrl: 'https://evil.example.com/phishing-sheet-link-long-enough',
        updatedByUid: 'admin-uid-1',
        updatedAt: serverTimestamp(),
      })
    );
    // 12. Unauthorized collection list scraping
    await assertFails(getDocs(collection(unauthCtx.firestore(), 'adminConfig')));
    await assertFails(getDocs(collection(unauthCtx.firestore(), 'publicCatalog')));
    await assertFails(getDocs(collection(unauthCtx.firestore(), 'sitePhotos')));
    // 13. Non-admin photo upload or poisoned imageData URI
    await assertFails(
      setDoc(doc(regularUserCtx.firestore(), 'sitePhotos', 'hero_grill'), {
        slotKey: 'hero_grill',
        section: 'inicio',
        label: 'Hero',
        imageData: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
        updatedByUid: 'user-uid-2',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(adminCtx.firestore(), 'sitePhotos', 'hero_grill'), {
        slotKey: 'hero_grill',
        section: 'inicio',
        label: 'Hero',
        imageData: 'javascript:alert(1)//1234567890',
        updatedByUid: 'admin-uid-1',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // 14. Non-admin write or empty message on siteStatus/maintenance
    await assertFails(
      setDoc(doc(regularUserCtx.firestore(), 'siteStatus', 'maintenance'), {
        enabled: true,
        message: 'Cerrado por ataque',
        updatedByUid: 'user-uid-2',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(adminCtx.firestore(), 'siteStatus', 'maintenance'), {
        enabled: true,
        message: '',
        updatedByUid: 'admin-uid-1',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } finally {
    await testEnv.cleanup();
  }
}
