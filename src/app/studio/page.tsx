"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Sparkles,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Pause,
  CheckCircle2,
  AlertCircle,
  Music,
  Clock,
  Share2,
  ArrowRight,
  ArrowLeft,
  Save,
  Film,
} from "lucide-react";
import { SURPRISE_CATEGORIES, PRESENTATION_TEMPLATES } from "@/lib/demo-data";
import { UploadedMediaItem, SurpriseProject } from "@/lib/types";
import { getAccountStorageKey } from "@/lib/account-storage";

const MAX_FILE_SIZE_MB = 25;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"];
const MUSIC_TRACKS = [
  "None (Use Video Audio / Silent)",
  "Cinematic Piano & Strings (Royalty-Free)",
  "Warm Acoustic Celebration (Royalty-Free)",
  "Epic Film Premiere Brass (Royalty-Free)",
  "Soft Romantic Guitar (Royalty-Free)",
];

function StudioContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialOccasion = searchParams.get("occasion") || "birthday-surprise";

  const [step, setStep] = useState(1);
  const [categorySlug, setCategorySlug] = useState(initialOccasion);
  const [title, setTitle] = useState("A Big Screen Birthday Wish");
  const [receiverName, setReceiverName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [personalMessage, setPersonalMessage] = useState("");
  const [customText, setCustomText] = useState("");
  const [musicTrack, setMusicTrack] = useState(MUSIC_TRACKS[1]);
  const [templateSlug, setTemplateSlug] = useState("cinematic");

  const [media, setMedia] = useState<UploadedMediaItem[]>([
    {
      id: "sample-1",
      name: "celebration-sample.jpg",
      type: "image",
      url: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80",
      sizeBytes: 420000,
    },
  ]);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Preview state
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [showQr, setShowQr] = useState(false);

  const selectedTemplate =
    PRESENTATION_TEMPLATES.find((t) => t.slug === templateSlug) || PRESENTATION_TEMPLATES[1];

  useEffect(() => {
    if (!isPlaying || media.length <= 1) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % media.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [isPlaying, media.length]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setErrorMsg(`Unsupported format: ${file.name}. Use JPG, PNG, WEBP, MP4, or MOV.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setErrorMsg(`File ${file.name} exceeds ${MAX_FILE_SIZE_MB}MB limit.`);
        return;
      }
    }

    setUploadProgress(15);
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev === null || prev >= 100) {
          clearInterval(interval);
          return null;
        }
        return prev + 25;
      });
    }, 150);

    const newItems: UploadedMediaItem[] = files.map((file) => ({
      id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      type: file.type.startsWith("video/") ? "video" : "image",
      url: URL.createObjectURL(file),
      sizeBytes: file.size,
    }));

    setTimeout(() => {
      setMedia((prev) => [...prev, ...newItems]);
      setUploadProgress(null);
    }, 650);
  };

  const moveMedia = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= media.length) return;
    const copy = [...media];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setMedia(copy);
  };

  const removeMedia = (id: string) => {
    setMedia((prev) => prev.filter((m) => m.id !== id));
    setActiveSlide(0);
  };

  const saveProject = (goToBook: boolean) => {
    const project: SurpriseProject = {
      id: `proj-${Date.now()}`,
      categorySlug,
      templateSlug,
      title: title || "Untitled Big Screen Surprise",
      receiverName: receiverName || "Someone Special",
      senderName: senderName || "With Love",
      personalMessage:
        personalMessage || "Some moments deserve the biggest screen in town.",
      customText,
      musicTrack,
      media,
      status: goToBook ? "ready" : "draft",
      shareCode: Math.random().toString(36).substring(2, 10),
      createdAt: new Date().toISOString(),
    };

    const storageKey = getAccountStorageKey("surprizo_projects");
    const existing = JSON.parse(localStorage.getItem(storageKey) || "[]");
    localStorage.setItem(storageKey, JSON.stringify([project, ...existing]));
    localStorage.setItem(getAccountStorageKey("surprizo_active_project"), JSON.stringify(project));

    if (goToBook) {
      router.push("/book");
    } else {
      setSavedNotice("Draft saved to your Customer Dashboard!");
      setTimeout(() => setSavedNotice(null), 3500);
    }
  };

  const currentMedia = media[activeSlide] || media[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            5-Step Interactive Creator
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold mt-1">Surprise Creation Studio</h1>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { num: 1, label: "Occasion" },
            { num: 2, label: "Details" },
            { num: 3, label: "Media" },
            { num: 4, label: "Template" },
            { num: 5, label: "16:9 Preview" },
          ].map((s) => (
            <button
              key={s.num}
              onClick={() => setStep(s.num)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                step === s.num
                  ? "bg-purple-600 text-white shadow-lg shadow-purple-600/25"
                  : step > s.num
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "glass-card text-slate-400 hover:text-white"
              }`}
            >
              {s.num}. {s.label}
            </button>
          ))}
        </div>
      </div>

      {savedNotice && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {savedNotice}
        </div>
      )}

      {/* STEP 1: OCCASION */}
      {step === 1 && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <h2 className="text-xl font-semibold">Step 1: Select Occasion</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {SURPRISE_CATEGORIES.map((cat) => {
              const selected = categorySlug === cat.slug;
              return (
                <button
                  key={cat.slug}
                  onClick={() => setCategorySlug(cat.slug)}
                  className={`text-left rounded-2xl overflow-hidden border transition ${
                    selected
                      ? "border-amber-400 ring-2 ring-amber-400/30 bg-amber-500/10"
                      : "border-white/10 bg-white/5 hover:border-white/25"
                  }`}
                >
                  <img src={cat.imageUrl} alt={cat.name} className="w-full h-24 object-cover" />
                  <div className="p-3">
                    <p className="text-xs font-semibold text-white">{cat.name}</p>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-purple-600 hover:bg-purple-500 text-white"
            >
              Next: Enter Details <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: DETAILS */}
      {step === 2 && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
          <h2 className="text-xl font-semibold">Step 2: Personalize Your Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Receiver&apos;s Name *</label>
              <input
                type="text"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="e.g. Ananya Sharma"
                className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Sender&apos;s Name *</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. Rohan & Friends"
                className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Surprise Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Happy 25th Birthday, Ananya!"
              className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Personal Message (Displayed on Screen)</label>
            <textarea
              rows={3}
              value={personalMessage}
              onChange={(e) => setPersonalMessage(e.target.value)}
              placeholder="Write a heartfelt message that will appear on the big screen..."
              className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Optional Closing / Hashtag Text</label>
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="e.g. #AnanyaTurns25"
              className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <div className="flex justify-between pt-2">
            <button
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm bg-white/10 hover:bg-white/15"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-purple-600 hover:bg-purple-500 text-white"
            >
              Next: Upload Media <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: UPLOAD CONTENT */}
      {step === 3 && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Step 3: Upload Photos, Videos & Music</h2>
              <p className="text-xs text-slate-400 mt-1">
                Private storage • Max {MAX_FILE_SIZE_MB}MB per file • JPG, PNG, WEBP, MP4, MOV
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:opacity-90">
              <Upload className="w-4 h-4" />
              Add Photos / Videos
              <input
                type="file"
                multiple
                accept="image/*,video/mp4,video/quicktime"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
          )}

          {uploadProgress !== null && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Validating & encrypting media...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-amber-400 transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {media.map((item, idx) => (
              <div key={item.id} className="rounded-2xl bg-black/40 border border-white/10 p-3 space-y-2.5">
                <div className="aspect-video rounded-xl overflow-hidden bg-black">
                  {item.type === "video" ? (
                    <video src={item.url} className="w-full h-full object-cover" controls />
                  ) : (
                    <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate text-slate-200 max-w-[140px]">{item.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => moveMedia(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-30"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveMedia(idx, 1)}
                      disabled={idx === media.length - 1}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-30"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeMedia(item.id)}
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/10">
            <label className="flex items-center gap-2 text-xs text-slate-300 mb-2">
              <Music className="w-4 h-4 text-amber-400" /> Background Music (Where Licensing Permits)
            </label>
            <select
              value={musicTrack}
              onChange={(e) => setMusicTrack(e.target.value)}
              className="w-full sm:w-96 px-4 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white"
            >
              {MUSIC_TRACKS.map((track) => (
                <option key={track} value={track}>
                  {track}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-between pt-2">
            <button
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm bg-white/10"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-purple-600 hover:bg-purple-500 text-white"
            >
              Next: Choose Template <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: TEMPLATE */}
      {step === 4 && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <h2 className="text-xl font-semibold">Step 4: Choose Presentation Template</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {PRESENTATION_TEMPLATES.map((tpl) => {
              const selected = templateSlug === tpl.slug;
              return (
                <button
                  key={tpl.slug}
                  onClick={() => setTemplateSlug(tpl.slug)}
                  className={`text-left rounded-2xl p-5 border transition ${
                    selected
                      ? "border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/25"
                      : "border-white/10 bg-white/5 hover:border-white/25"
                  }`}
                >
                  <div className={`h-24 rounded-xl bg-gradient-to-br ${tpl.accentGradient} mb-4 flex items-center justify-center`}>
                    <Film className="w-8 h-8 text-white/90" />
                  </div>
                  <h3 className="font-semibold text-white">{tpl.name}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{tpl.description}</p>
                </button>
              );
            })}
          </div>
          <div className="flex justify-between pt-2">
            <button
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm bg-white/10"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep(5)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-amber-500 to-orange-500 text-black"
            >
              Launch 16:9 Cinema Preview <Sparkles className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: 16:9 CINEMA PREVIEW */}
      {step === 5 && (
        <div className="space-y-6">
          <div className="glass-card-gold rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs border ${selectedTemplate.badgeColor}`}>
                  {selectedTemplate.name} Template
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-400" /> 16:9 Cinema Aspect Ratio
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? "Pause" : "Play"}
                </button>
                <button
                  onClick={() => setShowQr(!showQr)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600/30 border border-purple-500/40 text-xs font-medium text-purple-200"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share QR
                </button>
              </div>
            </div>

            {/* 16:9 SCREEN */}
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
              <AnimatePresence mode="wait">
                {currentMedia && (
                  <motion.div
                    key={currentMedia.id}
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.9 }}
                    className="absolute inset-0"
                  >
                    {currentMedia.type === "video" ? (
                      <video
                        src={currentMedia.url}
                        className="w-full h-full object-cover"
                        autoPlay
                        muted
                        loop
                      />
                    ) : (
                      <img
                        src={currentMedia.url}
                        alt={currentMedia.name}
                        className="w-full h-full object-cover opacity-70"
                      />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/30" />

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 sm:p-12">
                <p className="text-xs uppercase tracking-[0.25em] text-amber-300 mb-2">
                  For {receiverName || "Someone Special"}
                </p>
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white drop-shadow-lg">
                  {title || "A Big Screen Surprise"}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                  &ldquo;{personalMessage || "Some moments deserve the biggest screen in town."}&rdquo;
                </p>
                <p className="mt-4 text-xs text-purple-200 font-medium">
                  — {senderName || "With Love"} {customText ? `• ${customText}` : ""}
                </p>
              </div>
            </div>

            {showQr && (
              <div className="mt-4 p-4 rounded-2xl bg-black/50 border border-white/10 flex flex-col sm:flex-row items-center gap-4">
                <div className="p-2 bg-white rounded-xl">
                  <QRCodeSVG value={`https://surprizo.in/preview/${encodeURIComponent(title)}`} size={96} />
                </div>
                <div className="text-xs text-slate-300 space-y-1">
                  <p className="font-semibold text-white text-sm">Shareable Surprise Preview QR</p>
                  <p>Scan to preview this surprise concept on mobile. Private media remains protected.</p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm bg-white/10"
            >
              <ArrowLeft className="w-4 h-4" /> Edit Template
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => saveProject(false)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold glass-card hover:bg-white/10"
              >
                <Save className="w-4 h-4 text-amber-400" /> Save as Draft
              </button>
              <button
                onClick={() => saveProject(true)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white shadow-lg shadow-purple-600/25"
              >
                Proceed to Venue & Booking <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-400">Loading Studio...</div>}>
      <StudioContent />
    </Suspense>
  );
}
