import React, { useState, useEffect } from "react";
import VideoPlayer from "./VideoPlayer";
import "./App.css";

export default function App() {
  const [channels, setChannels] = useState([]);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchIptvData() {
      try {
        // Fetch channels and streams concurrently
        const [channelsRes, streamsRes] = await Promise.all([
          fetch("https://iptv-org.github.io/api/channels.json"),
          fetch("https://iptv-org.github.io/api/streams.json"),
        ]);

        const channelsData = await channelsRes.json();
        const streamsData = await streamsRes.json();

        // Create a quick lookup map for channel names
        const channelMap = {};
        channelsData.forEach((c) => {
          channelMap[c.id] = c;
        });

        // Merge the data
        const combined = streamsData
          .filter((stream) => stream.url && stream.channel)
          .map((stream) => ({
            id: stream.channel,
            name: channelMap[stream.channel]?.name || stream.channel,
            url: stream.url,
          }))
          // We limit to 100 for the MVP so the browser doesn't freeze rendering thousands of list items.
          // Later, we can implement virtualization or pagination.
          .slice(0, 100);

        setChannels(combined);
        if (combined.length > 0) {
          setCurrentChannel(combined[0]);
        }
      } catch (error) {
        console.error("Failed to fetch IPTV data:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchIptvData();
  }, []);

  return (
    <div className="app-container">
      {/* Sidebar */}
      <div className={`sidebar ${isTheaterMode ? "hidden" : ""}`}>
        <div className="sidebar-header">📺 Personal TV</div>
        <div className="channel-list">
          {isLoading ? (
            <div style={{ padding: "20px" }}>Loading channels...</div>
          ) : (
            channels.map((channel, index) => (
              <div
                key={index}
                className={`channel-item ${currentChannel?.url === channel.url ? "active" : ""}`}
                onClick={() => setCurrentChannel(channel)}
              >
                {channel.name}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Video Stage */}
      <div className="main-content">
        <div className="video-wrapper">
          {currentChannel ? (
            <VideoPlayer streamUrl={currentChannel.url} />
          ) : (
            <p>Select a channel to start watching</p>
          )}
        </div>

        <div className="channel-info">
          <h2>
            {currentChannel ? currentChannel.name : "No channel selected"}
          </h2>
          <button
            className="theater-btn"
            onClick={() => setIsTheaterMode(!isTheaterMode)}
          >
            {isTheaterMode ? "Exit Theater Mode" : "Theater Mode"}
          </button>
        </div>
      </div>
    </div>
  );
}
