import * as Diplomat from "@americana/diplomat";
import React, { useEffect, useMemo, useState, useRef } from "react";
import * as exifr from "exifr";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  MapPin, Camera, Plus, Search, Heart, Trash2, Edit3, X,
  Globe, Calendar, Image as ImageIcon, Compass, Menu, Images
} from "lucide-react";
import "./App.css";
maplibregl.setWorkerUrl(workerUrl);
const sampleMemories = [
  { id: 1, title: "A Beautiful Evening", location: "Marina Beach, Chennai", date: "2026-01-15", category: "Travel", image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900", description: "A peaceful evening beside the beautiful ocean.", lat: 13.0499, lng: 80.2824, favorite: true },
  { id: 2, title: "Mountain Adventures", location: "Ooty, Tamil Nadu", date: "2026-02-10", category: "Adventure", image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900", description: "Exploring the mountains and enjoying nature.", lat: 11.4102, lng: 76.695, favorite: false },
  { id: 3, title: "City Lights", location: "Hyderabad, Telangana", date: "2026-03-05", category: "Friends", image: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=900", description: "An unforgettable day exploring the city.", lat: 17.385, lng: 78.4867, favorite: true },
  { id: 4, title: "A Wonderful Journey", location: "Taj Mahal, Agra", date: "2026-04-12", category: "Travel", image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=900", description: "A memorable visit to a beautiful historic place.", lat: 27.1751, lng: 78.0421, favorite: false },
];

const categories = ["All", "Travel", "Friends", "Family", "Adventure", "Other"];
const emptyForm = { title: "", location: "", date: "", category: "Travel", description: "", lat: "", lng: "" };

async function searchPlaces(query) {
  if (!query.trim()) return [];

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=en&q=${encodeURIComponent(query)}`
  );

  if (!response.ok) {
    throw new Error("Location search is temporarily unavailable.");
  }

  return response.json();
}

async function reversePlace(lat, lng) {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=en`
  );

  if (!response.ok) {
    throw new Error("Could not identify this location.");
  }

  const data = await response.json();

  return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
function MemoryMap({ position, locationGroups, onChoose, onSelectGroup }) {
  const mapContainer = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  // Create the map
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [78.9629, 20.5937],
      zoom: 5,
    });

    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl(), "top-right");

    map.once("styledata", () => {
      Diplomat.localizeStyle(map, ["en"], {
        glossLocalNames: true,
      });
    });

    map.on("click", async (event) => {
      const lat = event.lngLat.lat;
      const lng = event.lngLat.lng;

      onChoose({
        lat,
        lng,
        label: "Finding place name...",
      });

      try {
        const label = await reversePlace(lat, lng);
        onChoose({ lat, lng, label });
      } catch {
        onChoose({
          lat,
          lng,
          label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
      }
    });

    const observer = new ResizeObserver(() => {
      map.resize();
    });

    observer.observe(mapContainer.current);

    return () => {
      observer.disconnect();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Move the map when a new location is selected
  useEffect(() => {
    const map = mapRef.current;

    if (map && position) {
      map.flyTo({
        center: [position.lng, position.lat],
        zoom: 13,
        duration: 800,
      });
    }
  }, [position]);

  // Display saved memory markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    locationGroups.forEach((group) => {
      const markerElement = document.createElement("div");
      markerElement.className = "memoramap-marker";
      markerElement.innerHTML = "📍";

      const popupContent = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = group.name;

      const count = document.createElement("p");
      count.textContent = `${group.memories.length} photo(s)`;

      const button = document.createElement("button");
      button.className = "popup-button";
      button.textContent = "Open photo gallery";
      button.addEventListener("click", () => onSelectGroup(group));

      popupContent.append(title, count, button);

      const marker = new maplibregl.Marker({
        element: markerElement,
      })
        .setLngLat([group.lng, group.lat])
        .setPopup(new maplibregl.Popup().setDOMContent(popupContent))
        .addTo(map);

      markerElement.addEventListener("click", () => {
        onSelectGroup(group);
      });

      markersRef.current.push(marker);
    });
  }, [locationGroups, onSelectGroup]);

  return <div ref={mapContainer} className="maplibre-map" />;
}
function App() {
  const [memories, setMemories] = useState(() => {
    try {
      const saved = localStorage.getItem("memoramap_memories");
      return saved ? JSON.parse(saved) : sampleMemories;
    } catch {
      return sampleMemories;
    }
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [showFavorites, setShowFavorites] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [detailMemory, setDetailMemory] = useState(null);
  const [mapPosition, setMapPosition] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState([]);
  const [placeLoading, setPlaceLoading] = useState(false);
  const [placeError, setPlaceError] = useState("");
  const [autoDetectLocation, setAutoDetectLocation] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem("memoramap_memories", JSON.stringify(memories));
    } catch {
      alert("Browser storage is full. Please use smaller photos or remove some memories.");
    }
  }, [memories]);

  useEffect(() => {
    if (!placeQuery.trim()) {
      setPlaceResults([]);
      setPlaceError("");
      return;
    }
    const timer = setTimeout(async () => {
      setPlaceLoading(true);
      setPlaceError("");
      try {
        setPlaceResults(await searchPlaces(placeQuery));
      } catch (error) {
        setPlaceError(error.message);
      } finally {
        setPlaceLoading(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [placeQuery]);

  const filteredMemories = useMemo(() => memories.filter((memory) => {
    const term = search.toLowerCase();
    const matchesSearch = (memory.title || "").toLowerCase().includes(term) || (memory.location || "").toLowerCase().includes(term);
    return matchesSearch && (category === "All" || memory.category === category) && (!showFavorites || memory.favorite);
  }), [memories, search, category, showFavorites]);

  // Memories with the same normalized place name are shown under one map marker/gallery.
  const locationGroups = useMemo(() => {
    const groups = new Map();
    filteredMemories.forEach((memory) => {
      const key = (memory.location || "").trim().toLowerCase();
      if (!key || !Number.isFinite(Number(memory.lat)) || !Number.isFinite(Number(memory.lng))) return;
      if (!groups.has(key)) groups.set(key, { key, name: memory.location, lat: Number(memory.lat), lng: Number(memory.lng), memories: [] });
      groups.get(key).memories.push(memory);
    });
    return [...groups.values()];
  }, [filteredMemories]);

  const totalLocations = new Set(memories.map((m) => (m.location || "").trim().toLowerCase()).filter(Boolean)).size;
  const favoriteCount = memories.filter((m) => m.favorite).length;

  const choosePlace = (place) => {
    const lat = Number(place.lat);
    const lng = Number(place.lon);
    const label = place.display_name;
    setForm((prev) => ({ ...prev, location: label, lat: String(lat), lng: String(lng) }));
    setPlaceQuery(label);
    setPlaceResults([]);
    setMapPosition({ lat, lng });
  };

  const openAddModal = (preset = null) => {
    setEditingId(null);
    setSelectedFiles([]);
    setForm({
      ...emptyForm,
      ...(preset ? { location: preset.name || preset.label || "", lat: String(preset.lat), lng: String(preset.lng) } : {}),
    });
    setPlaceQuery(preset?.name || preset?.label || "");
    setShowModal(true);
    setSelectedLocation(null);
  };

  const openEditModal = (memory) => {
    setEditingId(memory.id);
    setSelectedFiles([]);
    setForm({ ...memory, lat: String(memory.lat), lng: String(memory.lng) });
    setPlaceQuery(memory.location || "");
    setDetailMemory(null);
    setShowModal(true);
  };

  const handlePhotoChange = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const valid = files.filter((file) => file.type.startsWith("image/"));
    if (valid.length !== files.length) alert("Only image files are accepted.");
    const tooLarge = valid.find((file) => file.size > 1.5 * 1024 * 1024);
    if (tooLarge) {
      alert("Each photo must be smaller than 1.5 MB. Please choose smaller images.");
      event.target.value = "";
      return;
    }
    setSelectedFiles(valid);
    if (valid[0] && autoDetectLocation) {
      try {
        const gps = await exifr.gps(valid[0]);
        const metadata = await exifr.parse(valid[0]);
        if (gps?.latitude != null && gps?.longitude != null) {
          const label = await reversePlace(gps.latitude, gps.longitude).catch(() => form.location);
          setForm((prev) => ({ ...prev, lat: String(gps.latitude), lng: String(gps.longitude), location: prev.location || label }));
          setPlaceQuery((prev) => prev || label);
          setMapPosition({ lat: gps.latitude, lng: gps.longitude });
        }
        const photoDate = metadata?.DateTimeOriginal || metadata?.CreateDate;
        if (photoDate instanceof Date && !Number.isNaN(photoDate.getTime())) {
          setForm((prev) => ({ ...prev, date: photoDate.toISOString().slice(0, 10) }));
        }
      } catch (error) {
        console.log("Photo metadata unavailable:", error);
      }
    }
  };

  const readFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read one of the selected photos."));
    reader.readAsDataURL(file);
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.location.trim()) {
      alert("Please search for and select a location.");
      return;
    }
    if (!editingId && !selectedFiles.length) {
      alert("Please upload at least one photo.");
      return;
    }
    let lat = Number(form.lat);
    let lng = Number(form.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !form.lat || !form.lng) {
      try {
        const results = await searchPlaces(form.location);
        if (!results.length) {
          alert("Location not found. Please choose a suggestion from the location search.");
          return;
        }
        lat = Number(results[0].lat);
        lng = Number(results[0].lon);
      } catch {
        alert("Could not find this location. Please try again.");
        return;
      }
    }

    try {
      if (editingId) {
        const updated = { ...form, id: editingId, lat, lng, image: selectedFiles.length ? await readFile(selectedFiles[0]) : memories.find((m) => m.id === editingId)?.image, favorite: memories.find((m) => m.id === editingId)?.favorite || false };
        setMemories((prev) => prev.map((m) => m.id === editingId ? updated : m));
      } else {
        const newItems = await Promise.all(selectedFiles.map(async (file, index) => ({
          ...form,
          id: Date.now() + index,
          title: form.title.trim() || file.name.replace(/\.[^.]+$/, ""),
          image: await readFile(file),
          lat, lng,
          favorite: false,
        })));
        setMemories((prev) => [...newItems, ...prev]);
      }
      setShowModal(false);
      setForm(emptyForm);
      setSelectedFiles([]);
      setEditingId(null);
    } catch (error) {
      alert(error.message || "Unable to save photos.");
    }
  };

  const deleteMemory = (id) => {
    if (window.confirm("Are you sure you want to delete this memory?")) {
      setMemories((prev) => prev.filter((m) => m.id !== id));
      setDetailMemory(null);
      setSelectedLocation(null);
    }
  };

  const toggleFavorite = (id) => setMemories((prev) => prev.map((m) => m.id === id ? { ...m, favorite: !m.favorite } : m));
  const selectGroup = (group) => {
    setSelectedLocation(group);
    setMapPosition({ lat: group.lat, lng: group.lng });
  };
  const handleMapChoose = (point) => {
    setMapPosition({ lat: point.lat, lng: point.lng });
    if (point.label && point.label !== "Finding place name...") {
      openAddModal(point);
    }
  };

  return (
    <div className="app">
      <nav className="navbar">
        <a className="brand" href="#home"><div className="brand-icon"><MapPin size={23} /></div><span>Memora<span className="brand-highlight">Map</span></span></a>
        <div className={`nav-links ${menuOpen ? "active" : ""}`}>
          <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
          <a href="#explore" onClick={() => setMenuOpen(false)}>Explore</a>
          <a href="#memories" onClick={() => setMenuOpen(false)}>Memories</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
        </div>
        <button className="nav-add" onClick={() => openAddModal()}><Plus size={18} /> Add Memory</button>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation"><Menu /></button>
      </nav>

      <section className="hero" id="home">
        <div className="hero-overlay" />
        <div className="hero-content">
          <span className="hero-tag"><Globe size={15} /> YOUR LIFE. YOUR JOURNEY. YOUR MAP.</span>
          <h1>Every Place Has<br /><span>A Story To Tell.</span></h1>
          <p>Capture your special moments, pin your memories<br className="desktop-break" /> and relive every journey around the world.</p>
          <div className="hero-buttons">
            <button className="primary-btn" onClick={() => openAddModal()}><Plus size={18} /> Create Your Memory</button>
            <a href="#explore" className="outline-btn"><Compass size={18} /> Explore Map</a>
          </div>
        </div>
        <div className="hero-bottom"><span>✦ COLLECT MOMENTS, NOT JUST PLACES</span><span>01 — 04</span></div>
      </section>

      <section className="stats-section">
        <div className="stat"><div className="stat-icon"><Camera /></div><div><h2>{memories.length}</h2><p>Memories Saved</p></div></div>
        <div className="stat"><div className="stat-icon"><MapPin /></div><div><h2>{totalLocations}</h2><p>Places Visited</p></div></div>
        <div className="stat"><div className="stat-icon"><Heart /></div><div><h2>{favoriteCount}</h2><p>Favorite Moments</p></div></div>
      </section>

      <section className="map-section" id="explore">
        <div className="section-heading">
          <div><span className="eyebrow">DISCOVER YOUR JOURNEY</span><h2>Your World of Memories</h2><p>Click a saved marker to view its photo collection, or click the map to add a new place.</p></div>
          <button className="primary-btn" onClick={() => openAddModal()}><Plus size={18} /> Add Location</button>
        </div>

        <div className="map-search-wrap">
          <div className="map-search">
            <Search size={19} />
            <input value={placeQuery} onChange={(e) => setPlaceQuery(e.target.value)} placeholder="Search city, village, state or landmark..." />
            {placeLoading && <span className="search-status">Searching…</span>}
          </div>
          {placeError && <p className="place-error">{placeError}</p>}
          {placeResults.length > 0 && <div className="place-suggestions">{placeResults.map((place) => (
            <button key={place.place_id} onClick={() => { choosePlace(place); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" }); }}>
              <MapPin size={16} /><span>{place.display_name}</span>
            </button>
          ))}</div>}
        </div>

        <div className="map-container">
          <MemoryMap
            position={mapPosition}
            locationGroups={locationGroups}
            onChoose={handleMapChoose}
            onSelectGroup={selectGroup}
          />

          <div className="map-label">
            <span className="live-dot" /> OPENFREEMAP
          </div>

          <div className="map-count">
            <MapPin size={16} /> {locationGroups.length} Saved Locations
          </div>
        </div>
        <p className="map-help">Tip: click anywhere on the map to choose a location and add photos there.</p>

        {selectedLocation && (
          <div className="location-gallery">
            <div className="gallery-heading">
              <div><span className="eyebrow">YOUR LOCATION COLLECTION</span><h2><MapPin size={22} /> {selectedLocation.name}</h2><p>{selectedLocation.memories.length} photo(s) saved at this location</p></div>
              <div className="gallery-actions">
                <button className="primary-btn" onClick={() => openAddModal(selectedLocation)}><Plus size={17} /> Add Photos</button>
                <button className="close-button" onClick={() => setSelectedLocation(null)} aria-label="Close gallery"><X /></button>
              </div>
            </div>
            <div className="location-photo-grid">
              {selectedLocation.memories.map((memory) => (
                <article className="location-photo-card" key={memory.id}>
                  <img
                    src={memory.image}
                    alt={memory.title || memory.location}
                    onClick={() => setDetailMemory(memory)}
                  />

                  <div>
                    <strong>{memory.title || "Untitled memory"}</strong>
                    <span>{memory.date || "Date not set"}</span>

                    <div className="location-photo-actions">
                      <button onClick={() => setDetailMemory(memory)}>View</button>
                      <button onClick={() => openEditModal(memory)} aria-label="Edit photo">
                        <Edit3 size={15} />
                      </button>
                      <button onClick={() => deleteMemory(memory.id)} aria-label="Delete photo">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}

              {/* Add new photo card at the end */}
              <button
                className="add-memory-card"
                onClick={() => openAddModal(selectedLocation)}
              >
                <Plus size={32} />
                <strong>Add Memory / Photo</strong>
                <span>Save another memory at this location</span>
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="memories-section" id="memories">
        <div className="section-heading"><div><span className="eyebrow">YOUR PERSONAL COLLECTION</span><h2>Captured Moments</h2><p>Explore the stories behind your favorite photographs.</p></div></div>
        <div className="filter-area">
          <div className="search-box"><Search size={19} /><input placeholder="Search memories or locations..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <button className={`favorite-filter ${showFavorites ? "selected" : ""}`} onClick={() => setShowFavorites(!showFavorites)}><Heart size={17} /> Favorites</button>
        </div>
        <div className="categories">{categories.map((item) => <button key={item} className={category === item ? "category active" : "category"} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <div className="memory-grid">
          {filteredMemories.map((memory) => (
            <article className="memory-card" key={memory.id}>
              <div className="memory-image" onClick={() => setDetailMemory(memory)}>
                <img src={memory.image} alt={memory.title || memory.location} onError={(e) => { e.currentTarget.src = "https://placehold.co/900x600?text=Memory+Photo"; }} />
                <span className="category-tag">{memory.category}</span>
                <button className={`heart-button ${memory.favorite ? "liked" : ""}`} onClick={(e) => { e.stopPropagation(); toggleFavorite(memory.id); }} aria-label="Toggle favorite"><Heart size={19} fill={memory.favorite ? "currentColor" : "none"} /></button>
              </div>
              <div className="memory-info">
                <div className="memory-date"><Calendar size={14} /> {memory.date || "Date not set"}</div>
                <h3>{memory.title || "Untitled memory"}</h3>
                <p className="memory-location"><MapPin size={15} /> {memory.location}</p>
                <p className="memory-description">{memory.description}</p>
                <div className="card-actions"><button onClick={() => { const group = locationGroups.find((g) => g.key === memory.location.trim().toLowerCase()); if (group) selectGroup(group); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" }); }}>View Location</button><div><button onClick={() => openEditModal(memory)} aria-label="Edit memory"><Edit3 size={16} /></button><button onClick={() => deleteMemory(memory.id)} aria-label="Delete memory"><Trash2 size={16} /></button></div></div>
              </div>
            </article>
          ))}
        </div>
        {filteredMemories.length === 0 && <div className="empty-state"><ImageIcon size={42} /><h3>No memories found</h3><p>Try another search or create a new memory.</p><button className="primary-btn" onClick={() => openAddModal()}><Plus size={18} /> Add Memory</button></div>}
      </section>

      <section className="about-section" id="about">
        <div className="about-content"><span className="eyebrow">THE IDEA BEHIND MEMORAMAP</span><h2>Memories Fade.<br /><span>Places Remember.</span></h2><p>MemoraMap is your personal memory journal on a map. Save your photographs, remember special dates and revisit the places that made your life memorable.</p><button className="primary-btn" onClick={() => openAddModal()}>Start Your Journey <Compass size={18} /></button></div>
        <div className="about-image"><img src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1000" alt="Beautiful landscape" /></div>
      </section>

      <footer className="footer"><a href="#home" className="brand footer-brand"><MapPin size={22} /><span>Memora<span className="brand-highlight">Map</span></span></a><p>Every picture has a place. Every place has a story.</p><span>© 2027 MemoraMap. Made with memories.</span></footer>

      {showModal && <div className="modal-overlay" onClick={() => setShowModal(false)}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header"><div><span className="eyebrow">YOUR PERSONAL MEMORY JOURNAL</span><h2>{editingId ? "Edit Memory" : "Add Photos to a Location"}</h2></div><button className="close-button" onClick={() => setShowModal(false)} aria-label="Close"><X /></button></div>
          <form onSubmit={handleSubmit}>
            <label htmlFor="memory-title">Memory Title (optional)</label>
            <input id="memory-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. My First Trip" />
            <label htmlFor="memory-location">Search and select location *</label>
            <input id="memory-location" required value={placeQuery} onChange={(e) => { setPlaceQuery(e.target.value); setForm((prev) => ({ ...prev, location: e.target.value, lat: "", lng: "" })); }} placeholder="Type a city, village or landmark" />
            {placeResults.length > 0 && <div className="modal-place-suggestions">{placeResults.map((place) => <button type="button" key={place.place_id} onClick={() => choosePlace(place)}>{place.display_name}</button>)}</div>}
            <p className="form-hint">Choose a suggestion so MemoraMap can save the correct map coordinates.</p>
            <label htmlFor="memory-date">Date (optional)</label><input id="memory-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <label htmlFor="memory-category">Category</label><select id="memory-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.filter((c) => c !== "All").map((c) => <option key={c}>{c}</option>)}</select>
            <label className="auto-detect-toggle"><input type="checkbox" checked={autoDetectLocation} onChange={(e) => setAutoDetectLocation(e.target.checked)} /> Try to detect location from photo GPS data</label>
            <label htmlFor="memory-image">{editingId ? "Replace photo (optional)" : "Upload photos *"}</label>
            <input id="memory-image" type="file" accept="image/*" multiple={!editingId} onChange={handlePhotoChange} />
            {selectedFiles.length > 0 && <p className="form-hint">{selectedFiles.length} photo(s) selected. Each photo must be under 1.5 MB.</p>}
            <label htmlFor="memory-description">Description</label><textarea id="memory-description" rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Write your beautiful memory..." />
            <p className="form-hint">Photo GPS is used when available. Otherwise, select a place using the location search above. Photos are currently saved in this browser.</p>
            <button className="primary-btn submit-btn" type="submit"><Plus size={18} /> {editingId ? "Save Changes" : "Save Photo(s)"}</button>
          </form>
        </div>
      </div>}

      {detailMemory && <div className="modal-overlay" onClick={() => setDetailMemory(null)}>
        <div className="detail-modal" onClick={(e) => e.stopPropagation()}>
          <button className="detail-close" onClick={() => setDetailMemory(null)} aria-label="Close"><X /></button>
          <img src={detailMemory.image} alt={detailMemory.title || detailMemory.location} className="detail-image" />
          <div className="detail-content"><span className="eyebrow">{detailMemory.category}</span><h2>{detailMemory.title || "Untitled memory"}</h2><p><MapPin size={16} /> {detailMemory.location}</p><p><Calendar size={16} /> {detailMemory.date || "Date not set"}</p><p>{detailMemory.description}</p><button className="primary-btn" onClick={() => { const point = { lat: Number(detailMemory.lat), lng: Number(detailMemory.lng) }; setMapPosition(point); setDetailMemory(null); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" }); }}><MapPin size={17} /> Show on Map</button></div>
        </div>
      </div>}
    </div>
  );
}

export default App;
