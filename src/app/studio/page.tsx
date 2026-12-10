"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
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
  ArrowRight,
  ArrowLeft,
  Save,
  Film,
} from "lucide-react";
import { fetchCategories, fetchTemplates } from "@/lib/catalog";
import { UploadedMediaItem, SurpriseProject } from "@/lib/types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const MAX_FILE_SIZE_MB = 25;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"];
const MUSIC_TRACKS = ["Use video audio / no added track"];

function StudioContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialOccasion = searchParams.get("occasion") || "birthday-surprise";

  const [step, setStep] = useState(1);
  const [categorySlug, setCategorySlug] = useState(initialOccasion);
  const [title, setTitle] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [personalMessage, setPersonalMessage] = useState("");
  const [customText, setCustomText] = useState("");
  const [musicTrack, setMusicTrack] = useState(MUSIC_TRACKS[0]);
  const [templateSlug, setTemplateSlug] = useState("cinematic");
  const [categories, setCategories] = useState<Awaited<ReturnType<typeof fetchCategories>>>([]);
  const [templates, setTemplates] = useState<Awaited<ReturnType<typeof fetchTemplates>>>([]);
  const [media, setMedia] = useState<UploadedMediaItem[]>([]);
  const objectUrls = useRef(new Set<string>());

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Preview state
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);

  const selectedTemplate = templates.find((t) => t.slug === templateSlug) || templates[0];

  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured()) {
      setErrorMsg("Studio requires Supabase to be configured.");
      return;
    }

    const client = createClient();
    void Promise.all([fetchCategories(client), fetchTemplates(client)])
      .then(([loadedCategories, loadedTemplates]) => {
        if (!active) return;
        setCategories(loadedCategories);
        setTemplates(loadedTemplates);
        if (!loadedCategories.some((category) => category.slug === initialOccasion) && loadedCategories[0]) {
          setCategorySlug(loadedCategories[0].slug);
        }
        setTemplateSlug((currentTemplateSlug) =>
          loadedTemplates.some((template) => template.slug === currentTemplateSlug)
            ? currentTemplateSlug
            : loadedTemplates[0]?.slug || currentTemplateSlug
        );
      })
      .catch((error: unknown) => {
        if (active) setErrorMsg(error instanceof Error ? error.message : "Unable to load studio options.");
      });

    return () => {
      active = false;
    };
  }, [initialOccasion]);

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

    const newItems: UploadedMediaItem[] = files.map((file) => {
      const url = URL.createObjectURL(file);
      objectUrls.current.add(url);
      return {
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        type: file.type.startsWith("video/") ? "video" : "image",
        url,
        sizeBytes: file.size,
        file,
      };
    });

    setMedia((prev) => [...prev, ...newItems]);
    e.target.value = "";
  };

  const moveMedia = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= media.length) return;
    const copy = [...media];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setMedia(copy);
  };

  const removeMedia = (id: string) => {
    const removedItem = media.find((item) => item.id === id);
    if (removedItem?.url.startsWith("blob:")) {
      URL.revokeObjectURL(removedItem.url);
      objectUrls.current.delete(removedItem.url);
    }
    setMedia((prev) => prev.filter((m) => m.id !== id));
    setActiveSlide(0);
  };

  const saveProject = async (goToBook: boolean) => {
    setErrorMsg(null);
    if (!title.trim() || !receiverName.trim() || !senderName.trim() || !personalMessage.trim()) {
      setErrorMsg("Add a title, receiver, sender, and personal message before saving.");
      setStep(2);
      return;
    }
    if (!categorySlug || !templateSlug) {
      setErrorMsg("Choose an occasion and presentation template before saving.");
      return;
    }

    setSaving(true);
    setUploadProgress(media.some((item) => item.file) ? 5 : null);
    const client = createClient();
    let projectId: string | null = null;
    const uploadedPaths: string[] = [];
    const mediaIdByStoragePath = new Map<string, string>();

    try {
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError) throw new Error(`Unable to verify your account: ${authError.message}`);
      if (!authData.user) {
        router.push("/auth");
        return;
      }

      const { data: projectData, error: projectError } = await client
        .from("surprise_projects")
        .insert({
          user_id: authData.user.id,
          category_slug: categorySlug,
          template_slug: templateSlug,
          title: title.trim(),
          receiver_name: receiverName.trim(),
          sender_name: senderName.trim(),
          personal_message: personalMessage.trim(),
          custom_text: customText.trim() || null,
          music_track: musicTrack,
          status: goToBook ? "ready" : "draft",
        })
        .select("id")
        .single();
      if (projectError) throw new Error(`Unable to save the project: ${projectError.message}`);
      const savedProjectId = projectData.id;
      projectId = savedProjectId;

      const mediaRows = [];
      for (const [index, item] of media.entries()) {
        if (!item.file) continue;
        setUploadProgress(Math.min(95, Math.round(((index + 1) / media.length) * 90)));
        const safeName = item.file.name.replace(/[^\w.-]/g, "_");
        const storagePath = `${authData.user.id}/${savedProjectId}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await client.storage
          .from("surprise-media")
          .upload(storagePath, item.file, { contentType: item.file.type, upsert: false });
        if (uploadError) throw new Error(`Unable to upload ${item.name}: ${uploadError.message}`);
        uploadedPaths.push(storagePath);
        mediaIdByStoragePath.set(storagePath, item.id);
        mediaRows.push({
          project_id: savedProjectId,
          user_id: authData.user.id,
          media_type: item.type,
          storage_path: storagePath,
          file_name: item.name,
          file_size_bytes: item.sizeBytes,
          mime_type: item.file.type,
          sort_order: index,
        });
      }

      if (mediaRows.length) {
        const { error: mediaError } = await client.from("surprise_media").insert(mediaRows);
        if (mediaError) throw new Error(`Project was saved but media details could not be recorded: ${mediaError.message}`);

        const { data: signedUrls, error: signedUrlError } = await client.storage
          .from("surprise-media")
          .createSignedUrls(uploadedPaths, 3600);
        if (signedUrlError) throw new Error(`Media was saved but preview links could not be created: ${signedUrlError.message}`);
        const signedUrlByPath = new Map(
          (signedUrls || []).map((item) => [item.path, item.signedUrl])
        );
        const signedUrlByMediaId = new Map<string, string>();
        for (const path of uploadedPaths) {
          const mediaId = mediaIdByStoragePath.get(path);
          const signedUrl = signedUrlByPath.get(path);
          if (!mediaId || !signedUrl) {
            throw new Error("Media was saved but one or more preview links could not be created.");
          }
          signedUrlByMediaId.set(mediaId, signedUrl);
        }
        setMedia((current) =>
          current.map((item) => {
            const signedUrl = signedUrlByMediaId.get(item.id);
            if (!signedUrl) return item;
            if (item.url.startsWith("blob:")) {
              URL.revokeObjectURL(item.url);
              objectUrls.current.delete(item.url);
            }
            return { ...item, url: signedUrl };
          })
        );
      }

      const project: SurpriseProject = {
        id: savedProjectId,
        categorySlug,
        templateSlug,
        title: title.trim(),
        receiverName: receiverName.trim(),
        senderName: senderName.trim(),
        personalMessage: personalMessage.trim(),
        customText: customText.trim(),
        musicTrack,
        media,
        status: goToBook ? "ready" : "draft",
        shareCode: "",
        createdAt: new Date().toISOString(),
      };

      if (goToBook) {
        router.push(`/book?projectId=${encodeURIComponent(project.id)}`);
      } else {
        setSavedNotice("Project saved securely to your account.");
        setTimeout(() => setSavedNotice(null), 3500);
      }
    } catch (error) {
      if (uploadedPaths.length) {
        const { error: cleanupError } = await client.storage.from("surprise-media").remove(uploadedPaths);
        if (cleanupError) console.error("Unable to clean up project media after save failure:", cleanupError);
      }
      if (projectId) {
        const { error: cleanupError } = await client.from("surprise_projects").delete().eq("id", projectId);
        if (cleanupError) console.error("Unable to clean up project after save failure:", cleanupError);
      }
      setErrorMsg(error instanceof Error ? error.message : "The project could not be saved.");
    } finally {
      setSaving(false);
      setUploadProgress(null);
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
      {errorMsg && (
        <p role="alert" className="mb-6 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorMsg}
        </p>
      )}

      {/* STEP 1: OCCASION */}
      {step === 1 && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <h2 className="text-xl font-semibold">Step 1: Select Occasion</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.map((cat) => {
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
                  <Image src={cat.imageUrl} alt={cat.name} width={400} height={96} sizes="(max-width: 640px) 50vw, 20vw" className="w-full h-24 object-cover" />
                  <div className="p-3">
                    <p className="text-xs font-semibold text-white">{cat.name}</p>
                  </div>
                </button>
              );
            })}
          </div>
          {categories.length === 0 && (
            <p className="text-sm text-slate-400">No occasions are available in the catalog yet.</p>
          )}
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
                <span>Uploading project media to private storage…</span>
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
                    <Image src={item.url} alt={item.name} fill unoptimized sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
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
              <Music className="w-4 h-4 text-amber-400" /> Audio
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
          {templates.length === 0 ? (
            <p className="text-sm text-slate-400">No presentation templates are available in the catalog yet.</p>
          ) : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {templates.map((tpl) => {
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
          </div>}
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
                <span className={`px-3 py-1 rounded-full text-xs border ${selectedTemplate?.badgeColor || ""}`}>
                  {selectedTemplate?.name || "Preview"} Template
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
                      <Image
                        src={currentMedia.url}
                        alt={currentMedia.name}
                        fill
                        unoptimized
                        sizes="100vw"
                        className="object-cover opacity-70"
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
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold glass-card hover:bg-white/10"
              >
                <Save className="w-4 h-4 text-amber-400" /> {saving ? "Saving…" : "Save as Draft"}
              </button>
              <button
                onClick={() => saveProject(true)}
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white shadow-lg shadow-purple-600/25"
              >
                {saving ? "Saving…" : "Proceed to Venue & Booking"} <ArrowRight className="w-4 h-4" />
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
