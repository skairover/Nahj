import { useState, useEffect, useRef, useCallback } from "react";
import { getSocket } from "../services/socket";

const ICE_SERVERS = {
  iceServers: [
    {
      urls: "stun:stun.cloudflare.com:3478",
    },
    {
      urls: "stun:stun.l.google.com:19302",
    },
    {
      urls: "stun:stun1.l.google.com:19302",
    },
  ],
  iceCandidatePoolSize: 10,
};

function emitWithAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.timeout(10000).emit(event, payload, (error, response) => {
      if (error) {
        reject(new Error("The call server did not respond."));
        return;
      }

      if (!response?.ok) {
        reject(new Error(response?.message || "Call request failed."));
        return;
      }

      resolve(response);
    });
  });
}

function getMediaError(error) {
  if (error?.name === "NotAllowedError" || error?.name === "SecurityError") {
    return "Microphone or camera permission was denied. Check your browser permissions.";
  }

  if (error?.name === "NotFoundError") {
    return "No suitable microphone or camera was found.";
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    return "Calls require HTTPS or localhost and a supported browser.";
  }

  return error?.message || "Something went wrong with the call.";
}

export default function useCall() {
  const [call, setCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callError, setCallError] = useState("");

  const callRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingIceRef = useRef(new Map());

  const ringTimeoutRef = useRef(null);
  const feedbackTimeoutRef = useRef(null);
  const errorTimeoutRef = useRef(null);

  const localIceReadyRef = useRef(new Set());
  const localIceQueueRef = useRef(new Map());

  const updateCall = useCallback((nextCall) => {
    callRef.current = nextCall;
    setCall(nextCall);
  }, []);

  const patchCall = useCallback(
    (callId, changes) => {
      const current = callRef.current;

      if (!current || current.callId !== callId) return;

      updateCall({
        ...current,
        ...changes,
      });
    },
    [updateCall],
  );

  const showCallError = useCallback((message) => {
    setCallError(message);

    clearTimeout(errorTimeoutRef.current);

    errorTimeoutRef.current = setTimeout(() => {
      setCallError("");
    }, 5000);
  }, []);

  const finishLocalCall = useCallback(() => {
    localIceReadyRef.current.clear();
    localIceQueueRef.current.clear();
    clearTimeout(ringTimeoutRef.current);
    clearTimeout(feedbackTimeoutRef.current);

    const peer = peerConnectionRef.current;

    if (peer) {
      peer.onicecandidate = null;
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
    }

    peerConnectionRef.current = null;

    localStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    localStreamRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);

    pendingIceRef.current.clear();

    updateCall(null);
  }, [updateCall]);

  const flushPendingCandidates = useCallback(async (callId, peer) => {
    const candidates = pendingIceRef.current.get(callId) || [];

    pendingIceRef.current.delete(callId);

    for (const candidate of candidates) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error("ICE candidate error:", error);
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (callId, stream, role) => {
      const peer = new RTCPeerConnection(ICE_SERVERS);

      peerConnectionRef.current = peer;

      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
      });

      peer.onicecandidate = (event) => {
        if (!event.candidate) return;
        if (callRef.current?.callId !== callId) return;

        const candidate = event.candidate.toJSON();

        console.log("[CALL] Sending ICE candidate:", {
          callId,
          role,
          type: event.candidate.type,
          protocol: event.candidate.protocol,
        });

        if (role === "caller" && !localIceReadyRef.current.has(callId)) {
          const queued = localIceQueueRef.current.get(callId) || [];

          localIceQueueRef.current.set(callId, [...queued, candidate]);

          return;
        }

        getSocket().emit("call:ice-candidate", {
          callId,
          candidate,
        });
      };
      peer.ontrack = (event) => {
        if (event.streams?.[0]) {
          setRemoteStream(event.streams[0]);
        } else {
          setRemoteStream((previous) => {
            const stream = previous || new MediaStream();
            stream.addTrack(event.track);
            return stream;
          });
        }
      };

      peer.oniceconnectionstatechange = () => {
        console.log("[CALL] ICE connection state:", peer.iceConnectionState);
      };

      peer.onicegatheringstatechange = () => {
        console.log("[CALL] ICE gathering state:", peer.iceGatheringState);
      };

      peer.onsignalingstatechange = () => {
        console.log("[CALL] Signaling state:", peer.signalingState);
      };

      peer.onicecandidateerror = (event) => {
        console.error("[CALL] ICE candidate error:", {
          url: event.url,
          errorCode: event.errorCode,
          errorText: event.errorText,
        });
      };

      peer.onconnectionstatechange = async () => {
        console.log("[CALL] Peer connection state:", peer.connectionState);

        if (peer.connectionState === "connected") {
          patchCall(callId, {
            status: "connected",
          });
        }

        if (peer.connectionState === "failed") {
          console.error("[CALL] Connection failed. Gathering diagnostics...");

          const stats = await peer.getStats();

          stats.forEach((report) => {
            if (report.type === "candidate-pair") {
              console.log("[CALL] Candidate pair:", {
                state: report.state,
                nominated: report.nominated,
                localCandidateId: report.localCandidateId,
                remoteCandidateId: report.remoteCandidateId,
              });
            }

            if (
              report.type === "local-candidate" ||
              report.type === "remote-candidate"
            ) {
              console.log("[CALL] Candidate:", {
                type: report.type,
                candidateType: report.candidateType,
                protocol: report.protocol,
                address: report.address,
              });
            }
          });

          showCallError(
            "Connection failed. Check the browser console for call diagnostics.",
          );

          finishLocalCall();
        }
      };

      return peer;
    },
    [finishLocalCall, patchCall, showCallError],
  );

  // Socket.IO call events.
  useEffect(() => {
    const socket = getSocket();

    const onIncomingCall = (data) => {
      if (callRef.current) return;

      updateCall({
        callId: data.callId,
        conversationId: data.conversationId,
        type: data.type,
        role: "callee",
        status: "incoming",
        offer: data.offer,
        peerName: data.caller?.name || "Unknown user",
        peerColor: data.caller?.color || "#2563EB",
        isMuted: false,
        cameraEnabled: true,
      });
    };

    const onCallAnswered = async ({ callId, answer }) => {
      const current = callRef.current;

      if (!current || current.callId !== callId || current.role !== "caller") {
        return;
      }

      clearTimeout(ringTimeoutRef.current);

      try {
        const peer = peerConnectionRef.current;

        if (!peer) return;

        await peer.setRemoteDescription(new RTCSessionDescription(answer));

        await flushPendingCandidates(callId, peer);

        patchCall(callId, {
          status: "connecting",
        });
      } catch (error) {
        console.error("Call answer error:", error);
        showCallError("Could not establish the call.");
        finishLocalCall();
      }
    };

    const onCallDeclined = ({ callId }) => {
      if (callRef.current?.callId !== callId) return;

      clearTimeout(ringTimeoutRef.current);

      patchCall(callId, {
        status: "declined",
      });

      feedbackTimeoutRef.current = setTimeout(finishLocalCall, 1600);
    };

    const onCallCancelled = ({ callId }) => {
      if (callRef.current?.callId !== callId) return;

      finishLocalCall();
    };

    const onCallEnded = ({ callId }) => {
      if (callRef.current?.callId !== callId) return;

      patchCall(callId, {
        status: "ended",
      });

      feedbackTimeoutRef.current = setTimeout(finishLocalCall, 1300);
    };

    const onAcceptedElsewhere = ({ callId }) => {
      if (callRef.current?.callId === callId) {
        finishLocalCall();
      }
    };

    const onIceCandidate = async ({ callId, candidate }) => {
      const current = callRef.current;

      if (current?.callId !== callId || !candidate) return;

      console.log("[CALL] Received ICE candidate:", {
        callId,
        role: current.role,
        candidate: candidate.candidate,
      });

      const peer = peerConnectionRef.current;

      if (!peer || !peer.remoteDescription) {
        const queued = pendingIceRef.current.get(callId) || [];

        pendingIceRef.current.set(callId, [...queued, candidate]);

        console.log("[CALL] Candidate queued.");

        return;
      }

      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));

        console.log("[CALL] ICE candidate added successfully.");
      } catch (error) {
        console.error("[CALL] Failed to add ICE candidate:", error);
      }
    };

    socket.on("call:incoming", onIncomingCall);
    socket.on("call:answered", onCallAnswered);
    socket.on("call:declined", onCallDeclined);
    socket.on("call:cancelled", onCallCancelled);
    socket.on("call:ended", onCallEnded);
    socket.on("call:accepted-elsewhere", onAcceptedElsewhere);
    socket.on("call:ice-candidate", onIceCandidate);

    return () => {
      socket.off("call:incoming", onIncomingCall);
      socket.off("call:answered", onCallAnswered);
      socket.off("call:declined", onCallDeclined);
      socket.off("call:cancelled", onCallCancelled);
      socket.off("call:ended", onCallEnded);
      socket.off("call:accepted-elsewhere", onAcceptedElsewhere);
      socket.off("call:ice-candidate", onIceCandidate);
    };
  }, [
    finishLocalCall,
    flushPendingCandidates,
    patchCall,
    showCallError,
    updateCall,
  ]);

  // Start an outgoing voice or video call.
  const startCall = useCallback(
    async ({ conversationId, recipient, type = "audio" }) => {
      if (callRef.current) return;

      if (!conversationId || !recipient?._id) {
        showCallError("Could not identify the recipient.");
        return;
      }

      const callId = crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const outgoingCall = {
        callId,
        conversationId,
        type,
        role: "caller",
        status: "calling",
        peerName: recipient.name || "Unknown user",
        peerColor: recipient.color || "#2563EB",
        isMuted: false,
        cameraEnabled: true,
      };

      updateCall(outgoingCall);

      const socket = getSocket();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: type === "video" ? { facingMode: "user" } : false,
        });

        if (callRef.current?.callId !== callId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);

        const peer = createPeerConnection(callId, stream, "caller");
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);

        if (callRef.current?.callId !== callId) return;

        await emitWithAck(socket, "call:offer", {
          callId,
          conversationId,
          toUserId: recipient._id,
          type,
          offer: peer.localDescription,
        });
        localIceReadyRef.current.add(callId);

        const queuedCandidates = localIceQueueRef.current.get(callId) || [];

        localIceQueueRef.current.delete(callId);

        queuedCandidates.forEach((candidate) => {
          socket.emit("call:ice-candidate", {
            callId,
            candidate,
          });
        });

        ringTimeoutRef.current = setTimeout(() => {
          if (callRef.current?.callId !== callId) return;

          socket.emit("call:cancel", { callId });

          finishLocalCall();
          showCallError("No answer. The call was not answered.");
        }, 30000);
      } catch (error) {
        if (callRef.current?.callId === callId) {
          socket.emit("call:cancel", { callId });
          finishLocalCall();
          showCallError(getMediaError(error));
        }
      }
    },
    [createPeerConnection, finishLocalCall, showCallError, updateCall],
  );

  // Accept an incoming call.
  const acceptCall = useCallback(async () => {
    const current = callRef.current;

    if (!current || current.role !== "callee") return;

    const { callId } = current;
    const socket = getSocket();

    patchCall(callId, {
      status: "connecting",
    });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: current.type === "video" ? { facingMode: "user" } : false,
      });

      if (callRef.current?.callId !== callId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      const peer = createPeerConnection(callId, stream, "callee");
      await peer.setRemoteDescription(new RTCSessionDescription(current.offer));

      await flushPendingCandidates(callId, peer);

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      await emitWithAck(socket, "call:answer", {
        callId,
        answer: peer.localDescription,
      });
    } catch (error) {
      console.error("Accept call error:", error);

      socket.emit("call:decline", { callId });

      finishLocalCall();
      showCallError(getMediaError(error));
    }
  }, [
    createPeerConnection,
    finishLocalCall,
    flushPendingCandidates,
    patchCall,
    showCallError,
  ]);

  const declineCall = useCallback(() => {
    const current = callRef.current;

    if (!current) return;

    getSocket().emit("call:decline", {
      callId: current.callId,
    });

    finishLocalCall();
  }, [finishLocalCall]);

  const endCall = useCallback(() => {
    const current = callRef.current;

    if (!current) return;

    const socket = getSocket();

    if (current.role === "caller" && current.status === "calling") {
      socket.emit("call:cancel", { callId: current.callId });
    } else if (current.status === "incoming") {
      socket.emit("call:decline", { callId: current.callId });
    } else {
      socket.emit("call:end", { callId: current.callId });
    }

    finishLocalCall();
  }, [finishLocalCall]);

  const toggleMute = useCallback(() => {
    const current = callRef.current;

    if (!current) return;

    const muted = !current.isMuted;

    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });

    patchCall(current.callId, {
      isMuted: muted,
    });
  }, [patchCall]);

  const toggleCamera = useCallback(() => {
    const current = callRef.current;

    if (!current || current.type !== "video") return;

    const cameraEnabled = !current.cameraEnabled;

    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = cameraEnabled;
    });

    patchCall(current.callId, {
      cameraEnabled,
    });
  }, [patchCall]);

  // Release local media if the calling screen is unmounted.
  useEffect(() => {
    return () => {
      const current = callRef.current;

      if (current) {
        const socket = getSocket();

        const event =
          current.role === "caller" && current.status === "calling"
            ? "call:cancel"
            : current.status === "incoming"
              ? "call:decline"
              : "call:end";

        socket.emit(event, {
          callId: current.callId,
        });
      }

      finishLocalCall();
      clearTimeout(errorTimeoutRef.current);
    };
  }, [finishLocalCall]);

  return {
    call,
    localStream,
    remoteStream,
    callError,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
  };
}
