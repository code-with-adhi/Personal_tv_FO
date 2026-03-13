import React, { useEffect, useRef, useState, memo } from "react";
import Hls from "hls.js";

const VideoPlayer = memo(({ streamUrls }) => {
  const videoRef = useRef(null);

  const [currentUrlIndex, setCurrentUrlIndex] = useState(0);
  const [errorStatus, setErrorStatus] = useState(null);

  // NEW: State to track if we are still testing the stream's health
  const [isTestingStream, setIsTestingStream] = useState(true);

  // Reset the fallback engine completely when a new channel is clicked
  useEffect(() => {
    setCurrentUrlIndex(0);
    setErrorStatus(null);
    setIsTestingStream(true); // Reset the testing state
  }, [streamUrls]);

  useEffect(() => {
    const video = videoRef.current;
    const currentUrl = streamUrls && streamUrls[currentUrlIndex];
    if (!video || !currentUrl) return;

    let hls;
    let attachedNativeError = false;
    let audioOnlyCheckTimeout;

    // --- The Fallback Trigger ---
    const handleFallback = () => {
      if (currentUrlIndex + 1 < streamUrls.length) {
        console.warn(
          `Stream failed. Falling back to URL ${currentUrlIndex + 2} of ${streamUrls.length}`,
        );
        setIsTestingStream(true); // Keep the badge visible while we test the next one
        setCurrentUrlIndex((prev) => prev + 1);
      } else {
        console.error("All available streams for this channel failed.");
        setErrorStatus("error");
        setIsTestingStream(false); // Hide the badge if we hit a total failure
      }
    };

    // --- The Audio-Only Trap Checker ---
    const handlePlaying = () => {
      clearTimeout(audioOnlyCheckTimeout);
      // Wait 3 seconds after audio starts playing to give the video frame time to decode
      audioOnlyCheckTimeout = setTimeout(() => {
        if (video && video.videoWidth === 0) {
          console.warn("Audio-Only (Codec) Trap Detected. Forcing fallback...");
          handleFallback();
        } else {
          // SUCCESS! The video has dimensions. Hide the "Trying backup stream..." badge.
          setIsTestingStream(false);
        }
      }, 3000);
    };

    // --- Standard Playback Logic ---
    if (Hls.isSupported()) {
      hls = new Hls();
      hls.loadSource(currentUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          hls.destroy();
          handleFallback();
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = currentUrl;
      video.addEventListener("loadedmetadata", () =>
        video.play().catch(() => {}),
      );
      video.addEventListener("error", handleFallback);
      attachedNativeError = true;
    }

    // Attach the audio-only trap check
    video.addEventListener("playing", handlePlaying);

    // Cleanup when URL changes or component unmounts
    return () => {
      clearTimeout(audioOnlyCheckTimeout);
      if (hls) hls.destroy();
      if (attachedNativeError)
        video.removeEventListener("error", handleFallback);
      video.removeEventListener("playing", handlePlaying);
    };
  }, [streamUrls, currentUrlIndex]);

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

      {/* UPDATE: Only show the badge if currentUrlIndex > 0 AND we are actively testing it */}
      {currentUrlIndex > 0 && isTestingStream && errorStatus !== "error" && (
        <div
          style={{
            position: "absolute",
            top: 15,
            left: 15,
            background: "rgba(0,0,0,0.7)",
            padding: "5px 10px",
            borderRadius: "4px",
            fontSize: "0.8rem",
            color: "#fff",
            zIndex: 5,
          }}
        >
          Trying backup stream {currentUrlIndex + 1} of {streamUrls.length}...
        </div>
      )}

      {/* Static Error Overlay (Only shows if ALL fallback URLs fail) */}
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
            All available streams for this channel failed or are unsupported.
          </p>
        </div>
      )}
    </div>
  );
});

export default VideoPlayer;
