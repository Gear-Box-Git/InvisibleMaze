/** What the Android app adds to the page. The other side is android/app/src/main/java/app/invisiblemaze/game/Bridge.java. */
interface Bridge {
  canSave(): boolean;
  savePicture(name: string, base64: string): boolean;
  sharePicture(name: string, base64: string, words: string): boolean;
}

/** Undefined everywhere but in the Android app. */
export const android = (globalThis as { MazeAndroid?: Bridge }).MazeAndroid;

/** Whether this page has an address that a friend could open. The Windows program and the Android app have none. */
export const hasAddress = (): boolean => location.protocol.startsWith('http') && !android;

/** A file's contents in the only form the bridge can carry. */
export async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
