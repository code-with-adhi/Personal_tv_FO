import React, { useState } from "react";

const Filters = React.memo(
  ({ uniqueCategories, uniqueCountries, uniqueLanguages, onApply }) => {
    const [draft, setDraft] = useState({
      search: "",
      category: "",
      country: "",
      language: "",
      nsfw: false,
    });

    const handleChange = (field, value) => {
      setDraft((prev) => {
        const newState = { ...prev, [field]: value };
        // Prevent the "18+ Trap": Reset category if they check the NSFW box
        if (field === "nsfw" && value === true) {
          newState.category = "";
        }
        return newState;
      });
    };

    return (
      <div
        className="filter-section"
        style={{
          padding: "15px",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          borderBottom: "1px solid #333",
        }}
      >
        <input
          type="text"
          placeholder="Search channels..."
          value={draft.search}
          onChange={(e) => handleChange("search", e.target.value)}
          className="search-input"
        />

        <div style={{ display: "flex", gap: "8px" }}>
          <select
            value={draft.category}
            onChange={(e) => handleChange("category", e.target.value)}
            className="category-select"
            style={{ flex: 1 }}
          >
            <option value="">All Categories</option>
            {uniqueCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={draft.country}
            onChange={(e) => handleChange("country", e.target.value)}
            className="category-select"
            style={{ flex: 1 }}
          >
            <option value="">All Countries</option>
            {uniqueCountries.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <select
            value={draft.language}
            onChange={(e) => handleChange("language", e.target.value)}
            className="category-select"
            style={{ flex: 1 }}
          >
            <option value="">All Languages</option>
            {uniqueLanguages.map((code) => (
              <option key={code} value={code}>
                {code.toUpperCase()}
              </option>
            ))}
          </select>

          <label
            style={{
              fontSize: "0.9rem",
              display: "flex",
              alignItems: "center",
              gap: "5px",
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <input
              type="checkbox"
              checked={draft.nsfw}
              onChange={(e) => handleChange("nsfw", e.target.checked)}
            />
            18+
          </label>
        </div>

        <button className="apply-btn" onClick={() => onApply(draft)}>
          Apply Filters
        </button>
      </div>
    );
  },
);

export default Filters;
