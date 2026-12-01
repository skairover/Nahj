import { useRef, useState } from "react";
import { Mic } from "lucide-react";
import api from "../../../api/api";

export default function VoiceRecorder({ onRecorded }) {
  const mediaRecorder = useRef(null);
  const chunks = useRef([]);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream);
      chunks.current = [];

      mediaRecorder.current.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };

      mediaRecorder.current.start();
      setRecording(true);
    } catch (error) {
      console.error("Microphone access error:", error);
      alert("Microphone permission denied or unavailable.");
    }
  };

  const stopRecording = () => {
    if (!mediaRecorder.current || mediaRecorder.current.state === "inactive") return;

    mediaRecorder.current.onstop = async () => {
      const recorder = mediaRecorder.current;
      const mimeType =
        recorder.mimeType || chunks.current[0]?.type || "audio/webm";
      const normalizedMimeType = mimeType.split(";")[0].trim().toLowerCase();
      const extensionByMimeType = {
        "audio/webm": "webm",
        "audio/ogg": "ogg",
        "audio/mp4": "mp4",
        "audio/mpeg": "mp3",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
      };
      const extension = extensionByMimeType[normalizedMimeType];

      if (!extension) {
        recorder.stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        alert("This browser produced an unsupported audio format.");
        return;
      }

      const audioBlob = new Blob(chunks.current, { type: mimeType });
      const formData = new FormData();
      formData.append("audio", audioBlob, `voice.${extension}`);

      try {
        setUploading(true);
        const { data } = await api.post("/api/upload/audio", formData);

        if (!data?.url) throw new Error("The server did not return an audio URL.");

        onRecorded({
          url: data.url,
          duration: data.duration || 0,
        });
      } catch (error) {
        console.error("Audio upload error:", error.response?.data || error);
        alert(error.response?.data?.message || "Could not upload the voice message.");
      } finally {
        recorder.stream.getTracks().forEach((track) => track.stop());
        setUploading(false);
        setRecording(false);
      }
    };

    mediaRecorder.current.stop();
  };

  return (
    <button
      type="button"
      disabled={uploading}
      aria-label={uploading ? "Uploading voice message" : recording ? "Stop recording" : "Start recording"}
      title={uploading ? "Uploading..." : recording ? "Stop recording" : "Record voice message"}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-surface disabled:cursor-wait disabled:opacity-50 ${
        recording ? "text-brand" : "text-ink-3 hover:text-ink"
      }`}
      onClick={recording ? stopRecording : startRecording}
    >
      <Mic size={20} />
    </button>
  );
}
