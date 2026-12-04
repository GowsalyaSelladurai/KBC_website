"use client";
 
import { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Play,
  Clock3,
  Eye,
  Video,
  Film,
  Sparkles,
  TrendingUp,
  Trash2,
  X,
  Upload,
  Bookmark,
  Star,
  Crown,
  CirclePlay,
  GraduationCap,
  BarChart3,
} from "lucide-react";
 
type VideoItem = {
  id: number;
  title: string;
  category: string;
  instructor: string;
  duration: string;
  views: number;
  level: string;
  thumbnail: string;
  featured: boolean;
  progress: number;
};
 
const initialVideos: VideoItem[] = [
  {
    id: 1,
    title: "Professional Bridal Makeup Masterclass",
    category: "Makeup",
    instructor: "Kavya",
    duration: "42:18",
    views: 2450,
    level: "Advanced",
    thumbnail:
      "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=900",
    featured: true,
    progress: 78,
  },
  {
    id: 2,
    title: "The Art of Perfect Hair Styling",
    category: "Hair Styling",
    instructor: "Priya",
    duration: "28:45",
    views: 1820,
    level: "Intermediate",
    thumbnail:
      "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=900",
    featured: true,
    progress: 45,
  },
  {
    id: 3,
    title: "Luxury Party Makeup Techniques",
    category: "Makeup",
    instructor: "Kavya",
    duration: "35:20",
    views: 1560,
    level: "Intermediate",
    thumbnail:
      "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=900",
    featured: false,
    progress: 100,
  },
  {
    id: 4,
    title: "Creative Nail Art Designs",
    category: "Nail Art",
    instructor: "Anitha",
    duration: "19:32",
    views: 980,
    level: "Beginner",
    thumbnail:
      "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=900",
    featured: false,
    progress: 0,
  },
  {
    id: 5,
    title: "Bridal Hair Transformation",
    category: "Hair Styling",
    instructor: "Meena",
    duration: "31:10",
    views: 2140,
    level: "Advanced",
    thumbnail:
      "https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=900",
    featured: true,
    progress: 25,
  },
  {
    id: 6,
    title: "Professional Skin Preparation",
    category: "Skin Care",
    instructor: "Divya",
    duration: "24:50",
    views: 1120,
    level: "Beginner",
    thumbnail:
      "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=900",
    featured: false,
    progress: 0,
  },
];
 
const categories = [
  "All Videos",
  "Makeup",
  "Hair Styling",
  "Nail Art",
  "Skin Care",
  "Bridal Beauty",
];
 
const cardHover =
  "group transition-all duration-500 ease-out hover:-translate-y-2 hover:border-[#B99B70] hover:bg-gradient-to-br hover:from-[#FFFDF2] hover:via-[#F5EED5] hover:to-[#E9D9AE] hover:shadow-[0_12px_35px_rgba(185,155,112,0.30),0_0_18px_rgba(239,232,168,0.22)]";
 
export default function VideoLibraryPage() {
  const [videos, setVideos] = useState(initialVideos);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Videos");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Makeup");
  const [newInstructor, setNewInstructor] = useState("Kavya");
  const [savedIds, setSavedIds] = useState<number[]>([]);
 
  const filteredVideos = useMemo(() => {
    return videos.filter((video) => {
      const matchesCategory =
        category === "All Videos" || video.category === category;
 
      const matchesSearch =
        video.title.toLowerCase().includes(search.toLowerCase()) ||
        video.instructor.toLowerCase().includes(search.toLowerCase());
 
      return matchesCategory && matchesSearch;
    });
  }, [videos, category, search]);
 
  const totalViews = videos.reduce((sum, video) => sum + video.views, 0);
  const featuredCount = videos.filter((video) => video.featured).length;
  const completedCount = videos.filter(
    (video) => video.progress === 100
  ).length;
 
  function addVideo() {
    if (!newTitle.trim()) return;
 
    const newVideo: VideoItem = {
      id: Date.now(),
      title: newTitle.trim(),
      category: newCategory,
      instructor: newInstructor,
      duration: "00:00",
      views: 0,
      level: "Beginner",
      thumbnail:
        "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=900",
      featured: false,
      progress: 0,
    };
 
    setVideos((current) => [newVideo, ...current]);
    setNewTitle("");
    setShowAddModal(false);
  }
 
  function deleteVideo(id: number) {
    if (!window.confirm("Are you sure you want to delete this video?")) {
      return;
    }
 
    setVideos((current) => current.filter((video) => video.id !== id));
  }
 
  function toggleFeatured(id: number) {
    setVideos((current) =>
      current.map((video) =>
        video.id === id
          ? { ...video, featured: !video.featured }
          : video
      )
    );
  }
 
  function toggleSaved(id: number) {
    setSavedIds((current) =>
      current.includes(id)
        ? current.filter((savedId) => savedId !== id)
        : [...current, id]
    );
  }
 
  return (
    <main className="min-h-screen bg-[#F1EEE5] px-4 py-6 text-[#211F1A] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1600px] space-y-8">
 
        {/* HERO */}
        <section className="relative overflow-hidden rounded-[28px] border border-[#B99B70]/30 bg-gradient-to-br from-[#24221D] via-[#171613] to-[#111111] p-7 text-[#F5F1E6] shadow-xl sm:p-10">
          <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-[#EFE8A8]/10 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#B99B70]/15 blur-[90px]" />
 
          <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#EFE8A8]/30 bg-[#EFE8A8]/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#EFE8A8]">
                <Sparkles size={14} />
                Kavyas Beauty Centre
              </div>
 
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.35em] text-[#B99B70]">
                The Golden Screen Experience
              </p>
 
              <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Video Library
                <span className="block bg-gradient-to-r from-[#EFE8A8] via-[#C6A66D] to-[#F5F1E6] bg-clip-text text-transparent">
                  Learn. Create. Transform.
                </span>
              </h1>
 
              <p className="mt-5 max-w-xl text-sm leading-7 text-[#C5BFAF] sm:text-base">
                Manage your academy&apos;s beauty masterclasses, professional
                tutorials and creative learning experiences in one place.
              </p>
 
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#EFE8A8] to-[#B99B70] px-6 py-3 text-sm font-bold text-[#191711] shadow-lg transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <Plus size={18} />
                  Add New Video
                </button>
 
                <button
                  onClick={() =>
                    document
                      .getElementById("video-collection")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-[#EFE8A8]/30 bg-white/5 px-6 py-3 text-sm font-semibold text-[#EFE8A8] transition hover:bg-[#EFE8A8]/10"
                >
                  <CirclePlay size={18} />
                  Explore Library
                </button>
              </div>
            </div>
 
            <div className="relative mx-auto w-full max-w-sm lg:mx-0">
              <div className="absolute -inset-3 rounded-[28px] bg-gradient-to-br from-[#EFE8A8]/20 to-transparent blur-xl" />
              <div className="relative overflow-hidden rounded-[24px] border border-[#EFE8A8]/30 bg-[#1b1915] p-3">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[18px]">
                  {videos[0] && (
                    <img
                      src={videos[0].thumbnail}
                      alt="Featured beauty masterclass"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/10" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#EFE8A8]/60 bg-black/40 text-[#EFE8A8] backdrop-blur-md transition hover:scale-110">
                      <Play size={27} fill="currentColor" />
                    </div>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#EFE8A8]">
                      Featured Masterclass
                    </span>
                    <h3 className="mt-1 text-lg font-semibold text-white">
                      {videos[0]?.title ?? "Add your first masterclass"}
                    </h3>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
 
        {/* STATISTICS */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Videos",
              value: videos.length,
              icon: Film,
              detail: "In your library",
            },
            {
              label: "Total Views",
              value: totalViews.toLocaleString("en-IN"),
              icon: Eye,
              detail: "Across all videos",
            },
            {
              label: "Featured Videos",
              value: featuredCount,
              icon: Star,
              detail: "Highlighted content",
            },
            {
              label: "Completed",
              value: completedCount,
              icon: GraduationCap,
              detail: "Fully watched demos",
            },
          ].map((stat) => {
            const Icon = stat.icon;
 
            return (
              <div
                key={stat.label}
                className={`group relative overflow-hidden rounded-2xl border border-[#28251F] bg-[#171717] p-5 text-[#F5F1E6] ${cardHover}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#B8B2A4] transition-colors group-hover:text-[#75664C]">
                      {stat.label}
                    </p>
                    <h2 className="mt-3 text-3xl font-bold text-[#EFE8A8] transition-colors group-hover:text-[#70572E]">
                      {stat.value}
                    </h2>
                    <p className="mt-2 text-xs text-[#827D72] transition-colors group-hover:text-[#84765D]">
                      {stat.detail}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFE8A8]/20 bg-[#EFE8A8]/10 p-3 text-[#EFE8A8] transition-all duration-500 group-hover:scale-110 group-hover:border-[#A98B58] group-hover:bg-[#B99B70]/20 group-hover:text-[#70572E]">
                    <Icon size={23} />
                  </div>
                </div>
              </div>
            );
          })}
        </section>
 
        {/* CONTINUE WATCHING */}
        <section>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#A58651]">
                Learning in progress
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-[#211F1A]">
                Continue Watching
              </h2>
            </div>
            <TrendingUp className="text-[#967443]" size={24} />
          </div>
 
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {videos
              .filter((video) => video.progress > 0 && video.progress < 100)
              .slice(0, 3)
              .map((video) => (
                <div
                  key={video.id}
                  className={`relative flex gap-4 overflow-hidden rounded-2xl border border-[#302D26] bg-[#171717] p-3 text-[#F5F1E6] ${cardHover}`}
                >
                  <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl">
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <Play size={22} fill="white" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 py-1">
                    <p className="text-[10px] uppercase tracking-wider text-[#B99B70] transition-colors group-hover:text-[#8B6B38]">
                      {video.category}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-[#F5F1E6] transition-colors group-hover:text-[#272219]">
                      {video.title}
                    </h3>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10 group-hover:bg-black/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#B99B70] to-[#EFE8A8]"
                        style={{ width: `${video.progress}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-[#A49D8E] transition-colors group-hover:text-[#76684F]">
                      {video.progress}% completed
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </section>
 
        {/* VIDEO COLLECTION */}
        <section id="video-collection" className="scroll-mt-8">
          <div className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#A58651]">
                Explore the collection
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-[#211F1A] sm:text-3xl">
                Your Video Collection
              </h2>
              <p className="mt-2 text-sm text-[#716A5D]">
                Discover and manage your academy&apos;s learning content.
              </p>
            </div>
 
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A58651]"
                  size={18}
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search videos..."
                  className="w-full rounded-xl border border-[#B99B70]/40 bg-white py-3 pl-11 pr-4 text-sm text-[#211F1A] outline-none transition placeholder:text-[#938A79] focus:border-[#967443] sm:w-64"
                />
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#B99B70]/50 bg-[#211F1A] px-5 py-3 text-sm font-semibold text-[#EFE8A8] transition hover:bg-[#B99B70] hover:text-[#171611]"
              >
                <Plus size={17} />
                Add Video
              </button>
            </div>
          </div>
 
          {/* CATEGORY FILTERS */}
          <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
            {categories.map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-full border px-5 py-2.5 text-xs font-semibold transition-all duration-300 ${
                  category === item
                    ? "border-[#211F1A] bg-[#211F1A] text-[#EFE8A8] shadow-md"
                    : "border-[#B99B70]/30 bg-white text-[#625943] hover:border-[#A58651] hover:bg-[#E8DFC9] hover:text-[#211F1A]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
 
          {/* VIDEO GRID */}
          {filteredVideos.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredVideos.map((video) => (
                <article
                  key={video.id}
                  className={`relative overflow-hidden rounded-[22px] border border-[#302D26] bg-[#171717] text-[#F5F1E6] ${cardHover}`}
                >
                  {/* THUMBNAIL */}
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-black/15" />
 
                    <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-2">
                      {video.featured && (
                        <span className="flex items-center gap-1 rounded-full border border-[#EFE8A8]/40 bg-black/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#EFE8A8] backdrop-blur-md">
                          <Star size={11} fill="currentColor" />
                          Featured
                        </span>
                      )}
                      <span className="rounded-full bg-black/60 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-md">
                        {video.level}
                      </span>
                    </div>
 
                    <div className="absolute right-4 top-4 z-10 flex gap-2">
                      <button
                        onClick={() => toggleSaved(video.id)}
                        aria-label="Bookmark video"
                        className={`rounded-full p-2.5 backdrop-blur-md transition ${
                          savedIds.includes(video.id)
                            ? "bg-[#EFE8A8] text-[#171611]"
                            : "bg-black/50 text-white hover:bg-[#EFE8A8] hover:text-black"
                        }`}
                      >
                        <Bookmark
                          size={16}
                          fill={
                            savedIds.includes(video.id)
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>
                      <button
                        onClick={() => toggleFeatured(video.id)}
                        aria-label="Toggle featured video"
                        className="rounded-full bg-black/50 p-2.5 text-white backdrop-blur-md transition hover:bg-[#EFE8A8] hover:text-black"
                      >
                        <Star size={16} />
                      </button>
                    </div>
 
                    <div className="absolute inset-0 z-10 flex items-center justify-center">
                      <button
                        aria-label={`Preview ${video.title}`}
                        onClick={() =>
                          alert(
                            "Video player integration will be added in the next step."
                          )
                        }
                        className="flex h-14 w-14 items-center justify-center rounded-full border border-[#EFE8A8]/70 bg-black/40 text-[#EFE8A8] opacity-0 backdrop-blur-md transition duration-300 hover:scale-110 hover:bg-[#EFE8A8] hover:text-black group-hover:opacity-100"
                      >
                        <Play size={22} fill="currentColor" />
                      </button>
                    </div>
 
                    <span className="absolute bottom-4 right-4 z-10 flex items-center gap-1 rounded-md bg-black/75 px-2.5 py-1.5 text-xs text-white">
                      <Clock3 size={12} />
                      {video.duration}
                    </span>
                  </div>
 
                  {/* CARD CONTENT */}
                  <div className="space-y-4 p-5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#B99B70] transition-colors group-hover:text-[#8B6B38]">
                        {video.category}
                      </p>
                      <h3 className="mt-2 min-h-[48px] text-base font-semibold leading-6 text-[#F5F1E6] transition-colors duration-500 group-hover:text-[#211F1A]">
                        {video.title}
                      </h3>
                    </div>
 
                    <div className="flex items-center justify-between border-b border-white/10 pb-4 text-xs text-[#A49D8E] transition-colors group-hover:border-[#A58651]/30 group-hover:text-[#766B56]">
                      <span className="flex items-center gap-2">
                        <Crown size={14} className="text-[#B99B70] group-hover:text-[#8B6B38]" />
                        {video.instructor}
                      </span>
                      <span className="flex items-center gap-2">
                        <Eye size={14} />
                        {video.views.toLocaleString("en-IN")} views
                      </span>
                    </div>
 
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs text-[#BDB5A5] transition-colors group-hover:text-[#766B56]">
                        <BarChart3 size={14} className="text-[#EFE8A8] group-hover:text-[#8B6B38]" />
                        {video.progress === 100
                          ? "Completed"
                          : video.progress > 0
                            ? `${video.progress}% watched`
                            : "Not started"}
                      </span>
 
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleFeatured(video.id)}
                          title="Toggle featured"
                          className="rounded-lg border border-[#EFE8A8]/15 p-2 text-[#B99B70] transition hover:border-[#8B6B38] hover:bg-[#B99B70]/20 hover:text-[#211F1A] group-hover:border-[#B99B70]/50 group-hover:text-[#70572E]"
                        >
                          <Star size={15} />
                        </button>
                        <button
                          onClick={() => deleteVideo(video.id)}
                          title="Delete video"
                          className="rounded-lg border border-red-500/20 p-2 text-red-400 transition hover:bg-red-500/10 group-hover:border-red-700/30 group-hover:text-red-700"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#B99B70]/50 bg-white px-6 py-16 text-center">
              <Video className="mx-auto text-[#A58651]" size={38} />
              <h3 className="mt-4 text-lg font-semibold text-[#211F1A]">
                No videos found
              </h3>
              <p className="mt-2 text-sm text-[#716A5D]">
                Try another search or choose a different category.
              </p>
            </div>
          )}
        </section>
 
        {/* ADD VIDEO MODAL */}
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-3xl border border-[#EFE8A8]/30 bg-[#1d1c18] p-6 text-[#F5F1E6] shadow-[0_0_60px_rgba(239,232,168,0.12)] sm:p-8">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#B99B70]">
                    Content Management
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold">
                    Add New Video
                  </h2>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="rounded-full border border-white/10 p-2 text-[#BDB5A5] transition hover:bg-white/10 hover:text-white"
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>
              </div>
 
              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm text-[#D7CFBD]">
                    Video Title
                  </label>
                  <input
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    placeholder="Enter video title"
                    className="w-full rounded-xl border border-[#EFE8A8]/20 bg-black/30 px-4 py-3 text-sm text-white outline-none placeholder:text-[#716B60] focus:border-[#EFE8A8]/60"
                  />
                </div>
 
                <div>
                  <label className="mb-2 block text-sm text-[#D7CFBD]">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(event) => setNewCategory(event.target.value)}
                    className="w-full rounded-xl border border-[#EFE8A8]/20 bg-[#24221c] px-4 py-3 text-sm text-white outline-none focus:border-[#EFE8A8]/60"
                  >
                    {categories
                      .filter((item) => item !== "All Videos")
                      .map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                  </select>
                </div>
 
                <div>
                  <label className="mb-2 block text-sm text-[#D7CFBD]">
                    Instructor
                  </label>
                  <select
                    value={newInstructor}
                    onChange={(event) => setNewInstructor(event.target.value)}
                    className="w-full rounded-xl border border-[#EFE8A8]/20 bg-[#24221c] px-4 py-3 text-sm text-white outline-none focus:border-[#EFE8A8]/60"
                  >
                    {["Kavya", "Priya", "Anitha", "Divya", "Meena"].map(
                      (item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      )
                    )}
                  </select>
                </div>
 
                <div className="rounded-xl border border-dashed border-[#EFE8A8]/30 bg-[#EFE8A8]/5 p-5 text-center">
                  <Upload className="mx-auto text-[#EFE8A8]" size={25} />
                  <p className="mt-3 text-sm font-semibold">
                    Video upload will be connected next
                  </p>
                  <p className="mt-1 text-xs text-[#9B9383]">
                    This first step creates a library entry with a demo
                    thumbnail.
                  </p>
                </div>
 
                <button
                  onClick={addVideo}
                  disabled={!newTitle.trim()}
                  className="w-full rounded-xl bg-gradient-to-r from-[#EFE8A8] to-[#B99B70] px-5 py-3.5 text-sm font-bold text-[#171611] transition hover:shadow-lg hover:shadow-[#EFE8A8]/15 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Create Video Entry
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}