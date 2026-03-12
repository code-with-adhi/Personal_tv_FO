import React, { useEffect, useRef, useState, memo } from "react";
import Hls from "hls.js";

const VideoPlayer = memo(({ streamUrl }) => {
  const videoRef = useRef(null);
  const [errorStatus, setErrorStatus] = useState(null);

  useEffect(() => {
    // Reset error state immediately when a new stream is requested
    setErrorStatus(null);

    const video = videoRef.current;
    if (!video || !streamUrl) return;

    let hls;
    let attachedNativeError = false;

    const handleError = () => {
      setErrorStatus("error");
    };

    if (Hls.isSupported()) {
      hls = new Hls();
      hls.loadSource(streamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          hls.destroy();
          handleError();
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = streamUrl;
      video.addEventListener("loadedmetadata", () =>
        video.play().catch(() => {}),
      );
      video.addEventListener("error", handleError);
      attachedNativeError = true;
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
      if (attachedNativeError) {
        video.removeEventListener("error", handleError);
      }
    };
  }, [streamUrl]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        background: "#000",
      }}
    >
      <video
        ref={videoRef}
        controls
        autoPlay
        muted
        style={{ width: "100%", height: "100%", outline: "none" }}
      />

      {/* Static Error Overlay */}
      {errorStatus === "error" && (
        <div
          className="video-error-placeholder"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(17, 17, 17, 0.9)",
            color: "#ff4d4d",
            zIndex: 10,
          }}
        >
          <h3 style={{ marginBottom: "10px" }}>⚠️ Stream Unavailable</h3>
          <p style={{ color: "#aaa", fontSize: "0.9rem" }}>
            This channel is offline or blocking access.
          </p>
        </div>
      )}
    </div>
  );
});

export default VideoPlayer;
