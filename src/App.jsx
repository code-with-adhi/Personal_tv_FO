import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Virtuoso } from "react-virtuoso";
import VideoPlayer from "./VideoPlayer";
import Filters from "./Filters";
import "./App.css";

const getCountryName = (code) => {
  if (!code || code === "Unknown") return "Unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(
      code.toUpperCase(),
    );
  } catch (e) {
    return code.toUpperCase();
  }
};

const getLanguageName = (code) => {
  if (!code || code === "Unknown") return "Unknown";
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(code);
    return name === code ? code.toUpperCase() : name;
  } catch (e) {
    return code.toUpperCase();
  }
};

export default function App() {
  const [allChannels, setAllChannels] = useState([]);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    category: "",
    country: "",
    language: "",
    nsfw: false,
  });

  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  const [userSelectedFeedIndex, setUserSelectedFeedIndex] = useState(0);

  // Removed the slow useEffect reset, we now handle it synchronously below

  useEffect(() => {
    async function fetchIptvData() {
      try {
        const [channelsRes, streamsRes, feedsRes] = await Promise.all([
          fetch("https://iptv-org.github.io/api/channels.json"),
          fetch("https://iptv-org.github.io/api/streams.json"),
          fetch("https://iptv-org.github.io/api/feeds.json"),
        ]);

        const channelsData = await channelsRes.json();
        const streamsData = await streamsRes.json();
        const feedsData = await feedsRes.json();

        const channelMap = {};
        channelsData.forEach((c) => {
          channelMap[c.id] = c;
        });

        const feedMap = {};
        const mainFeedByChannel = {};
        feedsData.forEach((f) => {
          if (f.id) feedMap[f.id] = f;
          if (f.channel && f.is_main) mainFeedByChannel[f.channel] = f;
          else if (f.channel && !mainFeedByChannel[f.channel])
            mainFeedByChannel[f.channel] = f;
        });

        const streamsByChannel = {};
        streamsData.forEach((stream) => {
          if (stream.url && stream.channel) {
            if (!streamsByChannel[stream.channel]) {
              streamsByChannel[stream.channel] = [];
            }
            let feedInfo =
              stream.feed && feedMap[stream.feed]
                ? feedMap[stream.feed]
                : mainFeedByChannel[stream.channel] || {};
            const channelInfo = channelMap[stream.channel] || {};
            const streamLangs = feedInfo.languages ||
              channelInfo.languages || ["Unknown"];

            if (
              !streamsByChannel[stream.channel].find(
                (s) => s.url === stream.url,
              )
            ) {
              streamsByChannel[stream.channel].push({
                url: stream.url,
                languages: streamLangs,
              });
            }
          }
        });

        const combined = Object.keys(streamsByChannel).map((channelId) => {
          const channelInfo = channelMap[channelId] || {};
          const streams = streamsByChannel[channelId];
          const countryCode = channelInfo.country || "Unknown";

          const allLangs = new Set();
          streams.forEach((s) => s.languages.forEach((l) => allLangs.add(l)));

          return {
            id: channelId,
            name: channelInfo.name || channelId,
            streams: streams,
            category: channelInfo.categories?.[0] || "Uncategorized",
            countryCode: countryCode,
            countryName: getCountryName(countryCode),
            languages: allLangs.size > 0 ? Array.from(allLangs) : ["Unknown"],
            isNsfw: !!channelInfo.is_nsfw,
          };
        });

        setAllChannels(combined);
        if (combined.length > 0) {
          const firstSafe = combined.find((c) => !c.isNsfw) || combined[0];
          setCurrentChannel(firstSafe);
        }
      } catch (error) {
        console.error("Failed to fetch IPTV data:", error);
        setFetchError(true);
      } finally {
        setIsLoading(false);
      }
    }

    fetchIptvData();
  }, []);

  const filteredChannels = useMemo(() => {
    return allChannels
      .filter((channel) => {
        return (
          channel.name
            .toLowerCase()
            .includes(appliedFilters.search.toLowerCase()) &&
          (appliedFilters.category
            ? channel.category === appliedFilters.category
            : true) &&
          (appliedFilters.country
            ? channel.countryCode === appliedFilters.country
            : true) &&
          (appliedFilters.language
            ? channel.languages.includes(appliedFilters.language)
            : true) &&
          channel.isNsfw === appliedFilters.nsfw
        );
      })
      .map((channel) => {
        let sortedStreams = [...channel.streams];
        if (appliedFilters.language) {
          sortedStreams.sort((a, b) => {
            const aMatch = a.languages.includes(appliedFilters.language);
            const bMatch = b.languages.includes(appliedFilters.language);
            return aMatch === bMatch ? 0 : aMatch ? -1 : 1;
          });
        }
        return { ...channel, sortedStreams };
      });
  }, [allChannels, appliedFilters]);

  const uniqueCategories = useMemo(
    () =>
      Array.from(
        new Set(
          allChannels
            .map((c) => c.category)
            .filter((c) => c !== "Uncategorized"),
        ),
      ).sort(),
    [allChannels],
  );
  const uniqueCountries = useMemo(() => {
    const codeMap = new Map();
    allChannels.forEach((c) => {
      if (c.countryCode !== "Unknown")
        codeMap.set(c.countryCode, c.countryName);
    });
    return Array.from(codeMap.entries()).sort((a, b) =>
      a[1].localeCompare(b[1]),
    );
  }, [allChannels]);

  const uniqueLanguages = useMemo(() => {
    const codeMap = new Map();
    allChannels.forEach((c) => {
      c.languages.forEach((l) => {
        if (l !== "Unknown") codeMap.set(l, getLanguageName(l));
      });
    });
    return Array.from(codeMap.entries()).sort((a, b) =>
      a[1].localeCompare(b[1]),
    );
  }, [allChannels]);

  const handleApplyFilters = useCallback((newFilters) => {
    setAppliedFilters(newFilters);
  }, []);

  const streamUrlsToPlay = useMemo(() => {
    if (!currentChannel) return [];
    const streams = currentChannel.sortedStreams || currentChannel.streams;

    // FIX: Bulletproof bounds check. If the index is higher than the available streams, force it to 0.
    const safeIndex =
      userSelectedFeedIndex < streams.length ? userSelectedFeedIndex : 0;

    return [
      streams[safeIndex].url,
      ...streams.filter((_, idx) => idx !== safeIndex).map((s) => s.url),
    ];
  }, [currentChannel, userSelectedFeedIndex]);

  return (
    <div className="app-container">
      <div className={`sidebar ${isTheaterMode ? "hidden" : ""}`}>
        <div className="sidebar-header">
          📺 Personal TV
          <span style={{ fontSize: "0.7rem", display: "block", opacity: 0.6 }}>
            {filteredChannels.length} Channels Found
          </span>
        </div>

        <Filters
          uniqueCategories={uniqueCategories}
          uniqueCountries={uniqueCountries}
          uniqueLanguages={uniqueLanguages}
          onApply={handleApplyFilters}
        />

        <div className="channel-list">
          {isLoading ? (
            <div style={{ padding: "20px" }}>Loading Database...</div>
          ) : fetchError ? (
            <div style={{ padding: "20px", color: "#ff4d4d" }}>
              Failed to load channel database.
            </div>
          ) : filteredChannels.length === 0 ? (
            <div
              style={{ padding: "20px", color: "#aaa", textAlign: "center" }}
            >
              No channels found matching these filters.
            </div>
          ) : (
            <Virtuoso
              style={{ height: "100%" }}
              data={filteredChannels}
              computeItemKey={(index, channel) => channel.id}
              itemContent={(index, channel) => (
                <div
                  className={`channel-item ${currentChannel?.id === channel.id ? "active" : ""}`}
                  onClick={() => {
                    // FIX: Synchronously reset the feed index the exact moment a new channel is clicked
                    setCurrentChannel(channel);
                    setUserSelectedFeedIndex(0);
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span>{channel.name}</span>
                    <span style={{ fontSize: "0.7rem", color: "#888" }}>
                      {channel.countryName} • {channel.category}
                    </span>
                  </div>
                </div>
              )}
            />
          )}
        </div>
      </div>

      <div className="main-content">
        <div className="video-wrapper">
          {currentChannel ? (
            <VideoPlayer streamUrls={streamUrlsToPlay} />
          ) : (
            <div className="no-video">Select a channel to start watching</div>
          )}
        </div>

        <div className="channel-info">
          <div style={{ flex: 1 }}>
            <h2>
              {currentChannel ? currentChannel.name : "No channel selected"}
            </h2>
            <p style={{ color: "#aaa", margin: "5px 0 0 0" }}>
              {currentChannel
                ? `${currentChannel.category} • ${currentChannel.countryName} • ${currentChannel.languages.map(getLanguageName).join(", ").toUpperCase()}`
                : ""}
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            {currentChannel && currentChannel.streams.length > 1 && (
              <select
                // Using safeIndex visually here as well to prevent the dropdown from looking broken
                value={
                  userSelectedFeedIndex < currentChannel.streams.length
                    ? userSelectedFeedIndex
                    : 0
                }
                onChange={(e) =>
                  setUserSelectedFeedIndex(Number(e.target.value))
                }
                style={{
                  background: "#222",
                  color: "white",
                  border: "1px solid #444",
                  padding: "8px",
                  borderRadius: "4px",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                {(currentChannel.sortedStreams || currentChannel.streams).map(
                  (stream, idx) => (
                    <option key={idx} value={idx}>
                      Feed {idx + 1} (
                      {stream.languages.map(getLanguageName).join(", ")})
                    </option>
                  ),
                )}
              </select>
            )}

            <button
              className="theater-btn"
              onClick={() => setIsTheaterMode(!isTheaterMode)}
            >
              {isTheaterMode ? "Exit Theater Mode" : "Theater Mode"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
