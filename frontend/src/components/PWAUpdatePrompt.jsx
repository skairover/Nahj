
import { useRegisterSW } from "virtual:pwa-register/react";

export default function PWAUpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error("[Nahj] Service worker registration failed:", error);
    },
  });

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  if (!offlineReady && !needRefresh) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 z-[100] mx-auto max-w-md"
      role="status"
      aria-live="polite"
    >
      <div className="rounded-xl border border-[#2c3a34] bg-[#111a17] p-4 shadow-xl">
        <p className="text-sm font-medium text-[#f2f5f3]">
          {offlineReady
            ? "Nahj's app files are ready for offline access."
            : "A new version of Nahj is available."}
        </p>

        {needRefresh && (
          <p className="mt-1 text-sm text-[#a5b2aa]">
            Update now to get the latest improvements.
          </p>
        )}

        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={close}
            className="rounded-lg px-3 py-2 text-sm text-[#a5b2aa] hover:bg-[#202d27]"
          >
            Later
          </button>

          {needRefresh && (
            <button
              type="button"
              onClick={() => updateServiceWorker(true)}
              className="rounded-lg bg-brand-strong px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Update now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
