import React, { useEffect, useState } from "react";
import * as exifr from "exifr";

import {
  APIProvider,
  Map,
  AdvancedMarker,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  MapPin,
  Camera,
  Plus,
  Search,
  Heart,
  Trash2,
  Edit3,
  X,
  Globe,
  Calendar,
  Image as ImageIcon,
  Compass,
  Menu,
} from "lucide-react";
import "./App.css";


// Demo memories
const sampleMemories = [
  {
    id: 1,
    title: "A Beautiful Evening",
    location: "Marina Beach, Chennai",
    date: "2026-01-15",
    category: "Travel",
    image:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900",
    description: "A peaceful evening beside the beautiful ocean.",
    lat: 13.0499,
    lng: 80.2824,
    favorite: true,
  },
  {
    id: 2,
    title: "Mountain Adventures",
    location: "Ooty, Tamil Nadu",
    date: "2026-02-10",
    category: "Adventure",
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900",
    description: "Exploring the mountains and enjoying nature.",
    lat: 11.4102,
    lng: 76.695,
    favorite: false,
  },
  {
    id: 3,
    title: "City Lights",
    location: "Hyderabad, Telangana",
    date: "2026-03-05",
    category: "Friends",
    image:
      "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=900",
    description: "An unforgettable day exploring the city.",
    lat: 17.385,
    lng: 78.4867,
    favorite: true,
  },
  {
    id: 4,
    title: "A Wonderful Journey",
    location: "Taj Mahal, Agra",
    date: "2026-04-12",
    category: "Travel",
    image:
      "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=900",
    description: "A memorable visit to a beautiful historic place.",
    lat: 27.1751,
    lng: 78.0421,
    favorite: false,
  },
];

const categories = ["All", "Travel", "Friends", "Family", "Adventure", "Other"];

const emptyForm = {
  title: "",
  location: "",
  date: "",
  category: "Travel",
  image: "",
  description: "",
  lat: "",
  lng: "",
};


function MapCameraController({ position }) {
  const map = useMap();

  useEffect(() => {
    if (map && position) {
      map.panTo(position);
      map.setZoom(12);
    }
  }, [map, position]);

  return null;
}

function AppContent() {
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
  const [showModal, setShowModal] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [autoDetectLocation, setAutoDetectLocation] = useState(true);
  const [mapPosition, setMapPosition] = useState(null);
  const [showFavorites, setShowFavorites] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(
      "memoramap_memories",
      JSON.stringify(memories)
    );
  }, [memories]);

  const filteredMemories = memories.filter((memory) => {
    const matchesSearch =
      (memory.title || "").toLowerCase().includes(search.toLowerCase()) ||
      memory.location.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      category === "All" || memory.category === category;

    const matchesFavorite =
      !showFavorites || memory.favorite;

    return matchesSearch && matchesCategory && matchesFavorite;
  });
  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      e.target.value = "";
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      alert("Please choose an image smaller than 1.5 MB.");
      e.target.value = "";
      return;
    }

    // Read GPS coordinates and capture date from photo metadata.
    try {
      const gps = await exifr.gps(file);
      const metadata = await exifr.parse(file);

      setForm((prev) => {
        const updated = { ...prev };

        if (
          autoDetectLocation &&
          gps?.latitude != null &&
          gps?.longitude != null
        ) {
          updated.lat = String(gps.latitude);
          updated.lng = String(gps.longitude);
        }

        const photoDate =
          metadata?.DateTimeOriginal || metadata?.CreateDate;

        if (
          photoDate instanceof Date &&
          !Number.isNaN(photoDate.getTime())
        ) {
          updated.date = photoDate.toISOString().slice(0, 10);
        }

        return updated;
      });
    } catch (error) {
      console.log("Photo metadata not available:", error);
    }

    // Convert photo GPS coordinates into a familiar place name.
    if (autoDetectLocation) {
      try {
        const gps = await exifr.gps(file);
        if (gps?.latitude != null && gps?.longitude != null && window.google?.maps?.Geocoder) {
          const geocoder = new window.google.maps.Geocoder();
          const result = await geocoder.geocode({
            location: { lat: gps.latitude, lng: gps.longitude },
          });
          const placeName = result.results?.[0]?.formatted_address;
          if (placeName) {
            setForm((prev) => ({ ...prev, location: placeName, lat: String(gps.latitude), lng: String(gps.longitude) }));
          }
        }
      } catch (error) {
        console.log("Could not convert photo GPS to a place name:", error);
      }
    }

    // Read the selected image so it can be previewed and saved.
    const reader = new FileReader();

    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        image: reader.result,
      }));
    };

    reader.onerror = () => {
      alert("Unable to read this image. Please try again.");
      e.target.value = "";
    };

    reader.readAsDataURL(file);
  };

  const openAddModal = () => {
      setEditingId(null);
      setForm(emptyForm);
      setShowModal(true);
    };

    const openEditModal = (memory) => {
      setEditingId(memory.id);
      setForm({
        ...memory,
        lat: String(memory.lat),
        lng: String(memory.lng),
      });
      setSelectedMemory(null);
      setShowModal(true);
    };

    const handleSubmit = async (e) => {
      e.preventDefault();

      if (!form.location.trim() || !form.image.trim()) {
        alert("Please add a photo and enter or select a location.");
        return;
      }

      let lat = Number(form.lat);
      let lng = Number(form.lng);

      // If photo GPS is unavailable, find coordinates from the place name.
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !form.lat || !form.lng) {
        if (!window.google?.maps?.Geocoder) {
          alert("Map location search is not ready. Please wait a moment and try again.");
          return;
        }

        try {
          const geocoder = new window.google.maps.Geocoder();
          const result = await geocoder.geocode({ address: form.location });
          const point = result.results?.[0]?.geometry?.location;
          if (!point) {
            alert("We couldn't find that place. Please enter a clearer location name.");
            return;
          }
          lat = point.lat();
          lng = point.lng();
        } catch (error) {
          console.error("Location lookup failed:", error);
          alert("We couldn't find that location. Please check the place name and try again.");
          return;
        }
      }

      const newMemory = {
        ...form,
        id: editingId || Date.now(),
        lat,
        lng,
        favorite: editingId
          ? memories.find((m) => m.id === editingId)?.favorite ?? false
          : false,
      };

      if (editingId) {
        setMemories((prev) =>
          prev.map((m) => (m.id === editingId ? newMemory : m))
        );
      } else {
        setMemories((prev) => [newMemory, ...prev]);
      }

      setShowModal(false);
      setForm(emptyForm);
      setEditingId(null);
    };

    const deleteMemory = (id) => {
      if (window.confirm("Are you sure you want to delete this memory?")) {
        setMemories((prev) => prev.filter((m) => m.id !== id));
        setSelectedMemory(null);
      }
    };

    const toggleFavorite = (id) => {
      setMemories((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, favorite: !m.favorite } : m
        )
      );
    };

    const selectMemory = (memory) => {
      setSelectedMemory(memory);
      setMapPosition({ lat: Number(memory.lat), lng: Number(memory.lng) });
    };

    const totalPhotos = memories.length;
    const totalLocations = new Set(
      memories.map((m) => m.location)
    ).size;
    const favoriteCount = memories.filter((m) => m.favorite).length;

    return (
      <div className="app">
        {/* NAVBAR */}
        <nav className="navbar">
          <a className="brand" href="#home">
            <div className="brand-icon">
              <MapPin size={23} />
            </div>
            <span>Memora<span className="brand-highlight">Map</span></span>
          </a>

          <div className={`nav-links ${menuOpen ? "active" : ""}`}>
            <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
            <a href="#explore" onClick={() => setMenuOpen(false)}>Explore</a>
            <a href="#memories" onClick={() => setMenuOpen(false)}>Memories</a>
            <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
          </div>

          <button className="nav-add" onClick={openAddModal}>
            <Plus size={18} /> Add Memory
          </button>

          <button
            className="menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
          >
            <Menu />
          </button>
        </nav>

        {/* HERO */}
        <section className="hero" id="home">
          <div className="hero-overlay"></div>

          <div className="hero-content">
            <span className="hero-tag">
              <Globe size={15} /> YOUR LIFE. YOUR JOURNEY. YOUR MAP.
            </span>

            <h1>
              Every Place Has
              <br />
              <span>A Story To Tell.</span>
            </h1>

            <p>
              Capture your special moments, pin your memories
              <br className="desktop-break" />
              and relive every journey around the world.
            </p>

            <div className="hero-buttons">
              <button className="primary-btn" onClick={openAddModal}>
                <Plus size={18} /> Create Your Memory
              </button>
              <a href="#explore" className="outline-btn">
                <Compass size={18} /> Explore Map
              </a>
            </div>
          </div>

          <div className="hero-bottom">
            <span>✦ COLLECT MOMENTS, NOT JUST PLACES</span>
            <span>01 — 04</span>
          </div>
        </section>

        {/* STATS */}
        <section className="stats-section">
          <div className="stat">
            <div className="stat-icon"><Camera /></div>
            <div>
              <h2>{totalPhotos}</h2>
              <p>Memories Saved</p>
            </div>
          </div>

          <div className="stat">
            <div className="stat-icon"><MapPin /></div>
            <div>
              <h2>{totalLocations}</h2>
              <p>Places Visited</p>
            </div>
          </div>

          <div className="stat">
            <div className="stat-icon"><Heart /></div>
            <div>
              <h2>{favoriteCount}</h2>
              <p>Favorite Moments</p>
            </div>
          </div>
        </section>

        {/* MAP */}
        <section className="map-section" id="explore">
          <div className="section-heading">
            <div>
              <span className="eyebrow">DISCOVER YOUR JOURNEY</span>
              <h2>Your World of Memories</h2>
              <p>Every pin represents a moment worth remembering.</p>
            </div>
            <button className="primary-btn" onClick={openAddModal}>
              <Plus size={18} /> Add Location
            </button>
          </div>


          <div className="map-container">
            <Map
              style={{ width: "100%", height: "100%" }}
              defaultCenter={{ lat: 20.5937, lng: 78.9629 }}
              defaultZoom={4}
              gestureHandling="greedy"
              mapTypeControl={true}
              mapId="DEMO_MAP_ID"
            >
              <MapCameraController position={mapPosition} />
              {filteredMemories.map((memory) => (
                <AdvancedMarker
                  key={memory.id}
                  position={{
                    lat: Number(memory.lat),
                    lng: Number(memory.lng),
                  }}
                  title={memory.title}
                  onClick={() => selectMemory(memory)}
                />
              ))}
            </Map>

            <div className="map-label">
              <span className="live-dot"></span>
              LIVE MEMORY MAP
            </div>

            <div className="map-count">
              <MapPin size={16} /> {filteredMemories.length} Pinned Memories
            </div>
          </div>

        </section>

        {/* MEMORIES */}
        <section className="memories-section" id="memories">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR PERSONAL COLLECTION</span>
              <h2>Captured Moments</h2>
              <p>Explore the stories behind your favorite photographs.</p>
            </div>
          </div>

          <div className="filter-area">
            <div className="search-box">
              <Search size={19} />
              <input
                id="memory-search"
                name="memorySearch"
                type="text"
                placeholder="Search memories or locations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              className={`favorite-filter ${showFavorites ? "selected" : ""}`}
              onClick={() => setShowFavorites(!showFavorites)}
            >
              <Heart size={17} /> Favorites
            </button>
          </div>

          <div className="categories">
            {categories.map((item) => (
              <button
                key={item}
                className={category === item ? "category active" : "category"}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="memory-grid">
            {filteredMemories.map((memory) => (
              <article className="memory-card" key={memory.id}>
                <div
                  className="memory-image"
                  onClick={() => selectMemory(memory)}
                >
                  <img
                    src={memory.image}
                    alt={memory.title}
                    onError={(e) => {
                      e.currentTarget.src =
                        "https://placehold.co/900x600?text=Memory+Photo";
                    }}
                  />

                  <span className="category-tag">
                    {memory.category}
                  </span>

                  <button
                    className={`heart-button ${memory.favorite ? "liked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(memory.id);
                    }}
                    aria-label="Toggle favorite"
                  >
                    <Heart
                      size={19}
                      fill={memory.favorite ? "currentColor" : "none"}
                    />
                  </button>
                </div>

                <div className="memory-info">
                  <div className="memory-date">
                    <Calendar size={14} />
                    {memory.date}
                  </div>

                  <h3>{memory.title}</h3>

                  <p className="memory-location">
                    <MapPin size={15} /> {memory.location}
                  </p>

                  <p className="memory-description">
                    {memory.description}
                  </p>

                  <div className="card-actions">
                    <button onClick={() => selectMemory(memory)}>
                      View Details
                    </button>
                    <div>
                      <button
                        onClick={() => openEditModal(memory)}
                        aria-label="Edit memory"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        onClick={() => deleteMemory(memory.id)}
                        aria-label="Delete memory"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {filteredMemories.length === 0 && (
            <div className="empty-state">
              <ImageIcon size={42} />
              <h3>No memories found</h3>
              <p>Try another search or create a new memory.</p>
              <button className="primary-btn" onClick={openAddModal}>
                <Plus size={18} /> Add Memory
              </button>
            </div>
          )}
        </section>

        {/* ABOUT */}
        <section className="about-section" id="about">
          <div className="about-content">
            <span className="eyebrow">THE IDEA BEHIND MEMORAMAP</span>
            <h2>
              Memories Fade.
              <br />
              <span>Places Remember.</span>
            </h2>
            <p>
              MemoraMap is your personal memory journal on a map.
              Save your photographs, remember special dates and
              revisit the places that made your life memorable.
            </p>
            <button className="primary-btn" onClick={openAddModal}>
              Start Your Journey <Compass size={18} />
            </button>
          </div>
          <div className="about-image">
            <img
              src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1000"
              alt="Beautiful landscape"
            />
          </div>
        </section>

        {/* FOOTER */}
        <footer className="footer">
          <a href="#home" className="brand footer-brand">
            <MapPin size={22} />
            <span>Memora<span className="brand-highlight">Map</span></span>
          </a>
          <p>Every picture has a place. Every place has a story.</p>
          <span>© 2026 MemoraMap. Made with memories.</span>
        </footer>

        {/* ADD / EDIT MODAL */}
        {showModal && (
          <div
            className="modal-overlay"
            onClick={() => setShowModal(false)}
          >
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <span className="eyebrow">
                    YOUR PERSONAL MEMORY JOURNAL
                  </span>
                  <h2>{editingId ? "Edit Memory" : "Create a Memory"}</h2>
                </div>
                <button
                  className="close-button"
                  onClick={() => setShowModal(false)}
                  aria-label="Close"
                >
                  <X />
                </button>
              </div>


              <form onSubmit={handleSubmit}>
                <label htmlFor="memory-title">Memory Title (Optional)</label>
                <input
                  id="memory-title"
                  name="title"
                  placeholder="e.g. My First Trip"
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                />

                <label htmlFor="memory-location">Where was this photo taken? *</label>
                <input
                  id="memory-location"
                  name="location"
                  required
                  placeholder="Search a city, village, landmark or place"
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                />

                <label htmlFor="memory-date">Date (Optional)</label>
                <input
                  id="memory-date"
                  name="date"
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm({ ...form, date: e.target.value })
                  }
                />

                <label htmlFor="memory-category">Category</label>
                <select
                  id="memory-category"
                  name="category"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                >
                  {categories.filter((c) => c !== "All").map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <label className="auto-detect-toggle">
                  <input
                    type="checkbox"
                    checked={autoDetectLocation}
                    onChange={(e) => setAutoDetectLocation(e.target.checked)}
                  />
                  Try to detect the photo location automatically
                </label>
                <label htmlFor="memory-image">Upload Your Photo *</label>

                <input
                  id="memory-image"
                  name="image"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                />

                {form.image && (
                  <div className="photo-preview">
                    <img
                      src={form.image}
                      alt="Selected photo preview"
                      style={{
                        width: "100%",
                        maxHeight: "220px",
                        objectFit: "cover",
                        borderRadius: "12px",
                        marginTop: "12px",
                      }}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, image: "" }))
                      }
                    >
                      Remove Photo
                    </button>
                  </div>
                )}

                <label htmlFor="memory-description">Description</label>
                <textarea
                  id="memory-description"
                  name="description"
                  rows="3"
                  placeholder="Write your beautiful memory..."
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />

                <p className="form-hint">
                  Your photo location will be detected automatically when GPS information is available.
                  Otherwise, MemoraMap will find the place from the location name you entered.
                </p>

                <button className="primary-btn submit-btn" type="submit">
                  <Plus size={18} />
                  {editingId ? "Save Changes" : "Save Memory"}
                </button>
              </form>

            </div>
          </div>
        )}

        {/* MEMORY DETAILS */}
        {selectedMemory && (
          <div
            className="modal-overlay"
            onClick={() => setSelectedMemory(null)}
          >
            <div className="detail-modal" onClick={(e) => e.stopPropagation()}>
              <button
                className="detail-close"
                onClick={() => setSelectedMemory(null)}
                aria-label="Close"
              >
                <X />
              </button>

              <img
                src={selectedMemory.image}
                alt={selectedMemory.title}
                className="detail-image"
                onError={(e) => {
                  e.currentTarget.src =
                    "https://placehold.co/900x600?text=Memory+Photo";
                }}
              />

              <div className="detail-content">
                <span className="eyebrow">
                  {selectedMemory.category}
                </span>
                <h2>{selectedMemory.title}</h2>
                <p><MapPin size={16} /> {selectedMemory.location}</p>
                <p><Calendar size={16} /> {selectedMemory.date}</p>
                <p>{selectedMemory.description}</p>

                <button
                  className="primary-btn"
                  onClick={() => {
                    const memory = selectedMemory;
                    setSelectedMemory(null);
                    setMapPosition({ lat: Number(memory.lat), lng: Number(memory.lng) });
                    document.getElementById("explore")?.scrollIntoView({
                      behavior: "smooth",
                    });
                  }}
                >
                  <MapPin size={17} /> Show on Map
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

function App() {
    return (
      <APIProvider
        apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
        language="en"
        region="IN"
      >
        <AppContent />
      </APIProvider>
    );
  }

  export default App;
