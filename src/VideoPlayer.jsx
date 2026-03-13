import React, { useEffect, useRef, useState, memo } from "react";
import Hls from "hls.js";

const VideoPlayer = memo(({ streamUrls }) => {
  const videoRef = useRef(null);
  const hlsRef = useRef(null); // Keep a reference to the HLS instance to change tracks

  const [currentUrlIndex, setCurrentUrlIndex] = useState(0);
  const [errorStatus, setErrorStatus] = useState(null);
  const [isTestingStream, setIsTestingStream] = useState(true);

  // NEW: State for Embedded Audio Tracks
  const [audioTracks, setAudioTracks] = useState([]);
  const [activeAudioTrack, setActiveAudioTrack] = useState(-1);

  useEffect(() => {
    setCurrentUrlIndex(0);
    setErrorStatus(null);
    setIsTestingStream(true);
    setAudioTracks([]); // Reset tracks on channel change
  }, [streamUrls]);

  useEffect(() => {
    const video = videoRef.current;
    const currentUrl = streamUrls && streamUrls[currentUrlIndex];
    if (!video || !currentUrl) return;

    let attachedNativeError = false;
    let audioOnlyCheckTimeout;

    const handleFallback = () => {
      if (currentUrlIndex + 1 < streamUrls.length) {
        setIsTestingStream(true);
        setCurrentUrlIndex((prev) => prev + 1);
      } else {
        setErrorStatus("error");
        setIsTestingStream(false);
      }
    };

    const handlePlaying = () => {
      clearTimeout(audioOnlyCheckTimeout);
      audioOnlyCheckTimeout = setTimeout(() => {
        if (video && video.videoWidth === 0) {
          handleFallback();
        } else {
          setIsTestingStream(false);
        }
      }, 3000);
    };

    if (Hls.isSupported()) {
      const hls = new Hls();
      hlsRef.current = hls; // Save to ref for the track switcher

      hls.loadSource(currentUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});

        // NEW: Check for embedded audio tracks once the stream loads
        if (hls.audioTracks && hls.audioTracks.length > 1) {
          setAudioTracks(hls.audioTracks);
          setActiveAudioTrack(hls.audioTrack); // The currently active track ID
        } else {
          setAudioTracks([]);
        }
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

    video.addEventListener("playing", handlePlaying);

    return () => {
      clearTimeout(audioOnlyCheckTimeout);
      if (hlsRef.current) hlsRef.current.destroy();
      if (attachedNativeError)
        video.removeEventListener("error", handleFallback);
      video.removeEventListener("playing", handlePlaying);
    };
  }, [streamUrls, currentUrlIndex]);

  // NEW: Handler for changing embedded audio tracks
  const handleAudioTrackChange = (e) => {
    const trackId = Number(e.target.value);
    if (hlsRef.current) {
      hlsRef.current.audioTrack = trackId; // Tell hls.js to swap the audio
      setActiveAudioTrack(trackId);
    }
  };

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

      {/* NEW: Embedded Audio Track Selector (Only shows if >1 track exists) */}
      {audioTracks.length > 1 && errorStatus !== "error" && (
        <div style={{ position: "absolute", top: 15, right: 15, zIndex: 10 }}>
          <select
            value={activeAudioTrack}
            onChange={handleAudioTrackChange}
            style={{
              background: "rgba(0,0,0,0.8)",
              color: "white",
              border: "1px solid #444",
              padding: "5px",
              borderRadius: "4px",
              outline: "none",
              cursor: "pointer",
            }}
          >
            {audioTracks.map((track) => (
              <option key={track.id} value={track.id}>
                Audio: {track.name || track.language || `Track ${track.id + 1}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Fallback Badge */}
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

      {/* Error Overlay */}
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
