import { useEffect, useRef } from "react";
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from "lucide-react";
import Avatar from "./Avatar";

export default function CallOverlay({
  call,
  localStream,
  remoteStream,
  callError,
  onAccept,
  onDecline,
  onEnd,
  onToggleMute,
  onToggleCamera,
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream || null;
    }

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream || null;
    }

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream || null;
    }
  }, [localStream, remoteStream, call]);

  if (!call) {
    if (!callError) return null;

    return (
      <div className="fixed bottom-5 left-1/2 z-[100] w-[calc(100%-32px)] max-w-md -translate-x-1/2 rounded-md border border-line-strong bg-raised px-4 py-3 text-center text-sm text-ink shadow-overlay">
        {callError}
      </div>
    );
  }

  const incoming = call.status === "incoming";
  const calling = call.status === "calling";
  const finished = ["declined", "ended"].includes(call.status);
  const videoCall = call.type === "video";

  const statusText = {
    incoming: videoCall ? "Incoming video call" : "Incoming voice call",
    calling: "Calling...",
    connecting: "Connecting...",
    connected: "Connected",
    declined: "Call declined",
    ended: "Call ended",
  }[call.status] || "Connecting...";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-canvas text-ink">
      {/* Remote video */}
      {videoCall && !incoming && !finished && (
        <div className="absolute inset-0 overflow-hidden bg-canvas">
          {remoteStream?.getVideoTracks().length > 0 ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4">
              <Avatar
                name={call.peerName}
                color={call.peerColor}
                online={false}
                theme={{
                  surface: "#111A17",
                  online: "#3FAF72",
                }}
                size={112}
              />
              <span className="text-lg font-semibold">
                {call.peerName}
              </span>
              <span className="text-sm text-ink-2">
                {statusText}
              </span>
            </div>
          )}

          {/* Local camera preview */}
          {localStream && call.cameraEnabled && (
            <div className="absolute right-4 top-4 h-36 w-28 overflow-hidden rounded-md border border-field bg-surface shadow-overlay sm:right-6 sm:top-6 sm:h-48 sm:w-36">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      )}

      {/* Voice call and incoming call layout */}
      {(!videoCall || incoming || finished) && (
        <div className="flex w-full max-w-md flex-col items-center px-6 text-center">
          <Avatar
            name={call.peerName}
            color={call.peerColor}
            online={false}
            theme={{
              surface: "#111A17",
              online: "#3FAF72",
            }}
            size={100}
          />

          <h2 className="mt-5 text-xl font-semibold">
            {call.peerName}
          </h2>

          <p className="mt-2 text-sm text-ink-2">
            {statusText}
          </p>
        </div>
      )}

      {/* Remote voice audio */}
      {!videoCall && remoteStream && (
        <audio
          ref={remoteAudioRef}
          autoPlay
        />
      )}

      {/* Call controls */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-5 px-5 pb-10 pt-16">
        {incoming && (
          <>
            <button
              onClick={onDecline}
              aria-label="Decline call"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-danger text-ink transition-colors hover:bg-danger"
            >
              <PhoneOff size={23} />
            </button>

            <button
              onClick={onAccept}
              aria-label="Accept call"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-brand-ink transition-colors hover:bg-brand-strong"
            >
              <Phone size={23} />
            </button>
          </>
        )}

        {calling && (
          <button
            onClick={onEnd}
            aria-label="Cancel call"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-danger text-ink hover:bg-danger"
          >
            <PhoneOff size={23} />
          </button>
        )}

        {!incoming && !calling && !finished && (
          <>
            <button
              onClick={onToggleMute}
              aria-label={call.isMuted ? "Unmute microphone" : "Mute microphone"}
              className={`flex h-12 w-12 items-center justify-center rounded-full ${
                call.isMuted
                  ? "bg-danger text-ink"
                  : "bg-line-strong text-ink hover:bg-line-strong"
              }`}
            >
              {call.isMuted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>

            {videoCall && (
              <button
                onClick={onToggleCamera}
                aria-label={call.cameraEnabled ? "Turn camera off" : "Turn camera on"}
                className={`flex h-12 w-12 items-center justify-center rounded-full ${
                  call.cameraEnabled
                    ? "bg-line-strong text-ink hover:bg-line-strong"
                    : "bg-danger text-ink"
                }`}
              >
                {call.cameraEnabled ? (
                  <Video size={20} />
                ) : (
                  <VideoOff size={20} />
                )}
              </button>
            )}

            <button
              onClick={onEnd}
              aria-label="End call"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-danger text-ink transition-colors hover:bg-danger"
            >
              <PhoneOff size={23} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}