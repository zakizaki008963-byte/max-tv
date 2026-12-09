import { Capacitor, registerPlugin } from "@capacitor/core";

export interface NativePlayArgs {
  live: boolean;          // true = channels (info bar + channel list), false = movie/episode (seek bar)
  ids: string[];
  names: string[];
  urls: string[];
  groups: string[];
  nums: number[];
  index: number;
  group: string;          // "__all" | "__fav" | category name
  favs: string[];
}
export interface NativePlayResult { favs?: string[]; watched?: string[] }

const MaxPlayer = registerPlugin<{ play(o: NativePlayArgs): Promise<NativePlayResult> }>("MaxPlayer");

export const hasNativePlayer = () => Capacitor.isNativePlatform();
export const playNative = (args: NativePlayArgs) => MaxPlayer.play(args);
