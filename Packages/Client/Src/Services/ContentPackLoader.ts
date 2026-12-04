/**
 * Fetches the current content pack published under public/ContentPacks.
 */
import type { ContentPack } from '@learnthai/core';

/** Loaded pack plus the base URL its relative audio paths resolve against. */
export interface LoadedPack {
  /** The pack. */
  pack: ContentPack;
  /** Base URL of the pack directory (ends with '/'). */
  baseUrl: string;
}

/** Loads Latest.json and then the pack it points to. */
export async function loadLatestPack(rootUrl = './ContentPacks/'): Promise<LoadedPack> {
  const pointerResponse = await fetch(`${rootUrl}Latest.json`, { cache: 'no-cache' });
  if (!pointerResponse.ok) throw new Error(`Cannot load content pack pointer (${pointerResponse.status})`);
  const pointer = (await pointerResponse.json()) as { version: string; path: string };
  const packResponse = await fetch(`${rootUrl}${pointer.path}`);
  if (!packResponse.ok) throw new Error(`Cannot load content pack ${pointer.version} (${packResponse.status})`);
  const pack = (await packResponse.json()) as ContentPack;
  return { pack, baseUrl: `${rootUrl}${pointer.path.slice(0, pointer.path.lastIndexOf('/') + 1)}` };
}
