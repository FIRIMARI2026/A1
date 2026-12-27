import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import type { AeroXModelId, AppLanguage, ChatMessage, Conversation } from "../types";
import { getTodayKey, getWeekKey, type PlanId } from "./plans";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

export interface UserProfileRecord {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  plan: PlanId;
  language: AppLanguage;
  theme: "dark" | "light";
  dailyDate: string;
  dailyUsedSeconds: number;
  weekKey: string;
  weeklyUsedSeconds: number;
  tokens: number;
  unlockedFeatures: string[];
}

function clampStr(raw: string | null | undefined, max: number): string {
  return String(raw || "").trim().slice(0, max);
}

export async function ensureUserProfile(defaults: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  language: AppLanguage;
  theme: "dark" | "light";
}): Promise<UserProfileRecord> {
  const path = `users/${defaults.uid}`;
  const ref = doc(db, "users", defaults.uid);
  const today = getTodayKey();
  const week = getWeekKey();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfileRecord>;
      const dailyDate = today;
      const dailyUsedSeconds =
        data.dailyDate === today && typeof data.dailyUsedSeconds === "number"
          ? Math.max(0, Math.min(86400, data.dailyUsedSeconds))
          : 0;
      const weekKey = week;
      const weeklyUsedSeconds =
        data.weekKey === week && typeof data.weeklyUsedSeconds === "number"
          ? Math.max(0, Math.min(604800, data.weeklyUsedSeconds))
          : 0;

      const plan: PlanId =
        data.plan === "pro" || data.plan === "ultra" ? data.plan : "free";
      const language: AppLanguage =
        data.language === "en" || data.language === "ru"
          ? data.language
          : "uz";
      const theme: "dark" | "light" =
        data.theme === "light" ? "light" : "dark";
      const tokens =
        typeof data.tokens === "number"
          ? Math.max(0, Math.min(1000000, Math.floor(data.tokens)))
          : 0;
      const unlockedFeatures = Array.isArray(data.unlockedFeatures)
        ? data.unlockedFeatures.filter((x) => typeof x === "string").slice(0, 10)
        : [];

      if (data.dailyDate !== today || data.weekKey !== week) {
        await updateDoc(ref, {
          dailyDate,
          dailyUsedSeconds,
          weekKey,
          weeklyUsedSeconds,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        ownerId: defaults.uid,
        displayName: clampStr(data.displayName || defaults.displayName || "User", 120),
        email: clampStr(data.email || defaults.email || "", 200),
        photoURL: data.photoURL ? clampStr(data.photoURL, 500) : undefined,
        plan,
        language,
        theme,
        dailyDate,
        dailyUsedSeconds,
        weekKey,
        weeklyUsedSeconds,
        tokens,
        unlockedFeatures,
      };
    }

    const record: Record<string, unknown> = {
      ownerId: defaults.uid,
      displayName: clampStr(defaults.displayName || "AeroX User", 120),
      email: clampStr(defaults.email || "", 200),
      plan: "free",
      language: defaults.language,
      theme: defaults.theme,
      dailyDate: today,
      dailyUsedSeconds: 0,
      weekKey: week,
      weeklyUsedSeconds: 0,
      tokens: 0,
      unlockedFeatures: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const photo = clampStr(defaults.photoURL, 500);
    if (photo) record.photoURL = photo;

    await setDoc(ref, record);

    return {
      ownerId: defaults.uid,
      displayName: record.displayName as string,
      email: record.email as string,
      photoURL: photo || undefined,
      plan: "free",
      language: defaults.language,
      theme: defaults.theme,
      dailyDate: today,
      dailyUsedSeconds: 0,
      weekKey: week,
      weeklyUsedSeconds: 0,
      tokens: 0,
      unlockedFeatures: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUsageToCloud(
  uid: string,
  dailyDate: string,
  dailyUsedSeconds: number,
  weekKey: string,
  weeklyUsedSeconds: number
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      dailyDate,
      dailyUsedSeconds: Math.max(0, Math.min(86400, Math.floor(dailyUsedSeconds))),
      weekKey,
      weeklyUsedSeconds: Math.max(0, Math.min(604800, Math.floor(weeklyUsedSeconds))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTokensInCloud(uid: string, nextTokens: number) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      tokens: Math.max(0, Math.min(1000000, Math.floor(nextTokens))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unlockPlanWithTokensInCloud(
  uid: string,
  plan: PlanId,
  nextTokens: number
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      plan,
      tokens: Math.max(0, Math.min(1000000, Math.floor(nextTokens))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unlockStudioWithTokensInCloud(
  uid: string,
  unlockedFeatures: string[],
  nextTokens: number
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      unlockedFeatures: unlockedFeatures.slice(0, 10),
      tokens: Math.max(0, Math.min(1000000, Math.floor(nextTokens))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetAccountToFreeInCloud(uid: string) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      plan: "free",
      tokens: 0,
      unlockedFeatures: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePrefsInCloud(
  uid: string,
  prefs: { language?: AppLanguage; theme?: "dark" | "light" }
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      ...prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadConversationsFromCloud(
  uid: string
): Promise<Conversation[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      orderBy("updatedAt", "desc"),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as {
        title?: string;
        updatedAt?: Timestamp;
      };
      return {
        id: d.id,
        title: data.title || "Suhbat",
        messages: [],
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMessagesFromCloud(
  uid: string,
  convId: string
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${convId}/messages`;
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      orderBy("createdAt", "asc"),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as {
        role?: "user" | "assistant";
        text?: string;
        thought?: string;
        model?: AeroXModelId;
        createdAt?: Timestamp;
      };
      return {
        id: d.id,
        role: data.role === "assistant" ? "assistant" : "user",
        text: data.text || "",
        thought: data.thought || undefined,
        model: data.model || undefined,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertConversationInCloud(
  uid: string,
  convId: string,
  title: string,
  messageCount: number
) {
  const path = `users/${uid}/conversations/${convId}`;
  const ref = doc(db, "users", uid, "conversations", convId);
  const safeTitle = clampStr(title || "Yangi suhbat", 120) || "Yangi suhbat";
  const safeCount = Math.max(0, Math.min(500, Math.floor(messageCount)));

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: safeTitle,
        messageCount: safeCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        title: safeTitle,
        messageCount: safeCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMessageToCloud(
  uid: string,
  convId: string,
  msg: ChatMessage
) {
  const safeMsgId = msg.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
  const path = `users/${uid}/conversations/${convId}/messages/${safeMsgId}`;
  const ref = doc(db, "users", uid, "conversations", convId, "messages", safeMsgId);

  const payload: Record<string, unknown> = {
    ownerId: uid,
    conversationId: convId,
    role: msg.role,
    text: clampStr(msg.text, 32000),
    createdAt: serverTimestamp(),
  };
  if (msg.thought && msg.thought.trim()) {
    payload.thought = clampStr(msg.thought, 8000);
  }
  if (msg.model) {
    payload.model = clampStr(msg.model, 64);
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteConversationFromCloud(uid: string, convId: string) {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "conversations", convId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
