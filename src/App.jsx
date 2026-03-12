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

        const seenChannels = new Set();
        const combined = streamsData
          .filter(
            (stream) =>
              stream.url && stream.channel && !seenChannels.has(stream.channel),
          )
          .map((stream) => {
            seenChannels.add(stream.channel);
            const channelInfo = channelMap[stream.channel] || {};
            let feedInfo =
              stream.feed && feedMap[stream.feed]
                ? feedMap[stream.feed]
                : mainFeedByChannel[stream.channel] || {};

            const countryCode = channelInfo.country || "Unknown";
            const langs = feedInfo.languages || channelInfo.languages || [];

            return {
              id: stream.channel,
              name: channelInfo.name || stream.channel,
              url: stream.url,
              category: channelInfo.categories?.[0] || "Uncategorized",
              countryCode: countryCode,
              countryName: getCountryName(countryCode),
              languages: langs.length > 0 ? langs : ["Unknown"],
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
    return allChannels.filter((channel) => {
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
    const langSet = new Set();
    allChannels.forEach((c) => {
      c.languages.forEach((l) => {
        if (l !== "Unknown") langSet.add(l);
      });
    });
    return Array.from(langSet).sort();
  }, [allChannels]);

  const handleApplyFilters = useCallback((newFilters) => {
    setAppliedFilters(newFilters);
  }, []);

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
              computeItemKey={(index, channel) => channel.url}
              itemContent={(index, channel) => (
                <div
                  className={`channel-item ${currentChannel?.url === channel.url ? "active" : ""}`}
                  onClick={() => setCurrentChannel(channel)}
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
            <VideoPlayer streamUrl={currentChannel.url} />
          ) : (
            <div className="no-video">Select a channel to start watching</div>
          )}
        </div>

        <div className="channel-info">
          <div>
            <h2>
              {currentChannel ? currentChannel.name : "No channel selected"}
            </h2>
            <p style={{ color: "#aaa", margin: "5px 0 0 0" }}>
              {currentChannel
                ? `${currentChannel.category} • ${currentChannel.countryName} • ${currentChannel.languages.join(", ").toUpperCase()}`
                : ""}
            </p>
          </div>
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
