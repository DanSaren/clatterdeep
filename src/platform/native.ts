interface TauriGlobal {
  readonly core: { invoke(command: string, args?: Record<string, unknown>): Promise<unknown> };
}
const tauri = (window as { __TAURI__?: TauriGlobal }).__TAURI__;

/** True inside the desktop app, false on a web page. */
export const isNative = tauri !== undefined;

export function toggleFullscreen(): void {
  if (tauri) void tauri.core.invoke('toggle_fullscreen').catch(() => {});
  else if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

export const quit = (): void => void tauri?.core.invoke('quit').catch(() => {});
