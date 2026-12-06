import { FirebaseProvider } from './FirebaseProvider';
import type { IDataProvider } from './IDataProvider';
import { MockSimulationProvider } from './MockSimulationProvider';

let cachedProvider: IDataProvider | null = null;

export function getDataProvider(): IDataProvider {
  if (cachedProvider) return cachedProvider;
  const mode = import.meta.env.VITE_DATA_MODE || 'mock';
  if (mode === 'firebase_live') {
    cachedProvider = new FirebaseProvider();
  } else {
    cachedProvider = new MockSimulationProvider();
  }
  return cachedProvider;
}
