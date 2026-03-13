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
        if (field === "nsfw" && value === true) {
          newState.category = "";
        }
        return newState;
      });
    };

    const handleSubmit = (e) => {
      e.preventDefault();
      onApply(draft);
    };

    return (
      <form onSubmit={handleSubmit} className="filters-form">
        <input
          type="text"
          placeholder="Search channels..."
          value={draft.search}
          onChange={(e) => handleChange("search", e.target.value)}
          className="search-input"
        />

        <div className="filters-row">
          <select
            value={draft.category}
            onChange={(e) => handleChange("category", e.target.value)}
            className="category-select"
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
          className="filters-row"
          style={{ alignItems: "center", justifyContent: "space-between" }}
        >
          <select
            value={draft.language}
            onChange={(e) => handleChange("language", e.target.value)}
            className="category-select"
            style={{ flex: 1 }}
          >
            <option value="">All Languages</option>
            {uniqueLanguages.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>

          <label className="nsfw-label">
            <input
              type="checkbox"
              checked={draft.nsfw}
              onChange={(e) => handleChange("nsfw", e.target.checked)}
            />
            18+
          </label>
        </div>

        <button type="submit" className="apply-btn">
          Apply Filters
        </button>
      </form>
    );
  },
);

export default Filters;
