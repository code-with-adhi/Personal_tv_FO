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
            if (!streamsByChannel[stream.channel])
              streamsByChannel[stream.channel] = [];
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
    const safeIndex =
      userSelectedFeedIndex < streams.length ? userSelectedFeedIndex : 0;
    return [
      streams[safeIndex].url,
      ...streams.filter((_, idx) => idx !== safeIndex).map((s) => s.url),
    ];
  }, [currentChannel, userSelectedFeedIndex]);

  return (
    <div className="app-container">
      {/* Sidebar Area */}
      <div className={`sidebar ${isTheaterMode ? "hidden" : ""}`}>
        <div className="sidebar-header">
          📺 Personal TV
          <span className="channel-count">{filteredChannels.length} Found</span>
        </div>

        <Filters
          uniqueCategories={uniqueCategories}
          uniqueCountries={uniqueCountries}
          uniqueLanguages={uniqueLanguages}
          onApply={handleApplyFilters}
        />

        <div className="channel-list">
          {isLoading ? (
            <div
              style={{
                padding: "20px",
                textAlign: "center",
                color: "var(--text-muted)",
              }}
            >
              Loading Channels...
            </div>
          ) : fetchError ? (
            <div
              style={{
                padding: "20px",
                color: "var(--danger)",
                textAlign: "center",
              }}
            >
              Database Error.
            </div>
          ) : filteredChannels.length === 0 ? (
            <div
              style={{
                padding: "20px",
                color: "var(--text-muted)",
                textAlign: "center",
              }}
            >
              No channels found.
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
                    setCurrentChannel(channel);
                    setUserSelectedFeedIndex(0);
                  }}
                >
                  <span className="channel-name">{channel.name}</span>
                  <span className="channel-meta">
                    {channel.countryName} • {channel.category}
                  </span>
                </div>
              )}
            />
          )}
        </div>
      </div>

      {/* Main Player Area */}
      <div className="main-content">
        <div className="video-wrapper">
          {currentChannel ? (
            <VideoPlayer streamUrls={streamUrlsToPlay} />
          ) : (
            <div className="no-video">Select a channel to start watching</div>
          )}
        </div>

        <div className="channel-info">
          <div>
            <h2>
              {currentChannel ? currentChannel.name : "No channel selected"}
            </h2>
            <p className="channel-info-meta">
              {currentChannel
                ? `${currentChannel.category} • ${currentChannel.countryName} • ${currentChannel.languages.map(getLanguageName).join(", ").toUpperCase()}`
                : ""}
            </p>
          </div>

          <div className="controls-group">
            {currentChannel && currentChannel.streams.length > 1 && (
              <select
                className="feed-select"
                value={
                  userSelectedFeedIndex < currentChannel.streams.length
                    ? userSelectedFeedIndex
                    : 0
                }
                onChange={(e) =>
                  setUserSelectedFeedIndex(Number(e.target.value))
                }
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
