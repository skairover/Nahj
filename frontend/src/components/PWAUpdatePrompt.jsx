
import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

export default function PWAUpdatePrompt() {
  const [registration, setRegistration] = useState(null);

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, swRegistration) {
      if (swRegistration) {
        setRegistration(swRegistration);
      }
    },

    onRegisterError(error) {
      console.error("[Nahj] Service worker registration failed:", error);
    },
  });

  useEffect(() => {
    if (!registration) return;

    const checkForUpdates = () => {
      if (!navigator.onLine || document.visibilityState !== "visible") {
        return;
      }

      registration.update().catch((error) => {
        console.warn("[Nahj] Update check failed:", error);
      });
    };

    // Check immediately after registration.
    checkForUpdates();

    // Check periodically while the app is open.
    const intervalId = window.setInterval(
      checkForUpdates,
      5 * 60 * 1000
    );

    // Check when the student returns to the app.
    document.addEventListener("visibilitychange", checkForUpdates);

    // Check when internet connectivity returns.
    window.addEventListener("online", checkForUpdates);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", checkForUpdates);
      window.removeEventListener("online", checkForUpdates);
    };
  }, [registration]);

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
