import { Capacitor, registerPlugin } from "@capacitor/core";

export interface NativeItem { url: string; name: string }

const MaxPlayer = registerPlugin<{ play(o: { items: NativeItem[]; index: number }): Promise<void> }>("MaxPlayer");

export const hasNativePlayer = () => Capacitor.isNativePlatform();
export const playNative = (items: NativeItem[], index: number) => MaxPlayer.play({ items, index });
