import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/boot/firebase';
import type { AboutContent } from '@/types/models';

const aboutRef = doc(db, 'site', 'about');

export async function getAbout(): Promise<AboutContent> {
  const snap = await getDoc(aboutRef).catch(() => null);
  const d = snap?.data() ?? {};
  return { content: d.content ?? '', email: d.email ?? '', instagram: d.instagram ?? '' };
}

export async function saveAbout(data: AboutContent, byUid: string): Promise<void> {
  await setDoc(aboutRef, { ...data, updatedAt: serverTimestamp(), updatedBy: byUid });
}
