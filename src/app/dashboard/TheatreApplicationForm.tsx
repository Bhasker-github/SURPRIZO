"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export interface VenueApplicationSummary {
  status: "pending_review" | "approved" | "rejected";
  createdAt: string;
  reviewNote: string | null;
}

interface ScreenDetails {
  name: string;
  dimensions: string;
  capacity: string;
  formats: string;
  price: string;
}

interface TheatreApplicationFormProps {
  accountId: string;
  application: VenueApplicationSummary | null;
}

const EMPTY_SCREEN: ScreenDetails = {
  name: "",
  dimensions: "",
  capacity: "",
  formats: "MP4, MOV, JPG, PNG",
  price: "",
};

const fieldClassName =
  "mt-1 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-400/70";

function safeFileName(fileName: string) {
  return fileName.normalize("NFKD").replace(/[^A-Za-z0-9._-]/g, "-").slice(-120).toLowerCase() || "document";
}

export default function TheatreApplicationForm({
  accountId,
  application,
}: TheatreApplicationFormProps) {
  const router = useRouter();
  const [screens, setScreens] = useState<ScreenDetails[]>([{ ...EMPTY_SCREEN }]);
  const [documents, setDocuments] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submitApplication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const selectedDocuments = documents;
    if (selectedDocuments.length < 1 || selectedDocuments.length > 5) {
      setErrorMessage("Upload between one and five proof documents.");
      return;
    }
    if (selectedDocuments.some((file) =>
      !["application/pdf", "image/jpeg", "image/png"].includes(file.type) ||
      file.size > 15 * 1024 * 1024
    )) {
      setErrorMessage("Documents must be PDF, JPG, or PNG files no larger than 15 MB each.");
      return;
    }

    setSubmitting(true);
    const supabase = createClient();
    const uploadedPaths: string[] = [];

    try {
      for (const file of selectedDocuments) {
        const path = `${accountId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
        const { error } = await supabase.storage
          .from("venue-application-documents")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (error) throw new Error(`Unable to upload ${file.name}: ${error.message}`);
        uploadedPaths.push(path);
      }

      const { error } = await supabase.rpc("submit_venue_partner_application", {
        p_business_name: String(formData.get("businessName") || ""),
        p_legal_name: String(formData.get("legalName") || ""),
        p_gstin: String(formData.get("gstin") || "").trim() || null,
        p_venue_name: String(formData.get("venueName") || ""),
        p_address_line: String(formData.get("addressLine") || ""),
        p_area: String(formData.get("area") || ""),
        p_city: String(formData.get("city") || ""),
        p_state: String(formData.get("state") || ""),
        p_postal_code: String(formData.get("postalCode") || ""),
        p_owner_name: String(formData.get("ownerName") || ""),
        p_owner_email: String(formData.get("ownerEmail") || ""),
        p_owner_phone: String(formData.get("ownerPhone") || ""),
        p_screen_details: screens.map((screen) => ({
          name: screen.name.trim(),
          dimensions: screen.dimensions.trim(),
          capacity: screen.capacity || "0",
          formats: screen.formats.split(",").map((format) => format.trim().toUpperCase()).filter(Boolean),
          price: screen.price,
          aspectRatio: "16:9",
          maxDurationSeconds: 120,
        })),
        p_document_paths: uploadedPaths,
      });

      if (error) {
        throw new Error(error.message);
      }

      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit your application.";
      if (uploadedPaths.length > 0) {
        const { error: cleanupError } = await supabase.storage
          .from("venue-application-documents")
          .remove(uploadedPaths);
        setErrorMessage(cleanupError
          ? `${message} Uploaded documents could not be cleaned up: ${cleanupError.message}`
          : message);
      } else {
        setErrorMessage(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (application?.status === "pending_review") {
    return (
      <section className="glass-card rounded-2xl p-6 space-y-2" aria-labelledby="theatre-application-title">
        <h2 id="theatre-application-title" className="text-xl font-semibold">Theatre owner application</h2>
        <p className="text-sm text-amber-200">Your application is being reviewed by our admin team.</p>
        <p className="text-xs text-slate-400">
          Submitted {new Date(application.createdAt).toLocaleDateString()} · You can use your customer account while it is under review.
        </p>
      </section>
    );
  }

  if (application?.status === "approved") {
    return (
      <section className="glass-card rounded-2xl p-6 space-y-2" aria-labelledby="theatre-application-title">
        <h2 id="theatre-application-title" className="text-xl font-semibold">Theatre partner</h2>
        <p className="text-sm text-emerald-200">Your theatre application is approved and your venue is listed.</p>
      </section>
    );
  }

  return (
    <section className="glass-card rounded-2xl p-6 space-y-5" aria-labelledby="theatre-application-title">
      <div>
        <h2 id="theatre-application-title" className="text-xl font-semibold">Register a theatre</h2>
        <p className="mt-1 text-sm text-slate-400">
          Share your venue, owner contact, screen inventory, and business proof. An administrator reviews applications before any venue is listed.
        </p>
      </div>
      {application?.status === "rejected" && (
        <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-100">
          Previous application not approved{application.reviewNote ? `: ${application.reviewNote}` : "."} You can submit an updated application.
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-100">
          {errorMessage}
        </p>
      )}
      <form onSubmit={submitApplication} className="space-y-6">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-200">Business details</legend>
          <label className="text-xs text-slate-300">Business / brand name
            <input name="businessName" required minLength={2} maxLength={120} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">Legal business name
            <input name="legalName" required minLength={2} maxLength={160} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300 sm:col-span-2">GSTIN (optional)
            <input name="gstin" maxLength={15} autoCapitalize="characters" className={fieldClassName} />
          </label>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-200">Theatre and address</legend>
          <label className="text-xs text-slate-300">Theatre name
            <input name="venueName" required minLength={2} maxLength={120} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">Street address
            <input name="addressLine" required minLength={5} maxLength={240} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">Area
            <input name="area" required minLength={2} maxLength={100} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">City
            <input name="city" required minLength={2} maxLength={80} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">State
            <input name="state" required minLength={2} maxLength={80} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">Postal code
            <input name="postalCode" required minLength={4} maxLength={12} className={fieldClassName} />
          </label>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-200">Owner contact</legend>
          <label className="text-xs text-slate-300">Contact name
            <input name="ownerName" required minLength={2} maxLength={120} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300">Contact email
            <input name="ownerEmail" type="email" required maxLength={254} className={fieldClassName} />
          </label>
          <label className="text-xs text-slate-300 sm:col-span-2">Contact phone
            <input name="ownerPhone" type="tel" required minLength={7} maxLength={24} className={fieldClassName} />
          </label>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-semibold text-slate-200">Screens and indicative pricing</legend>
          <p className="text-xs text-slate-400">Prices are for listing information only; this form does not collect payments.</p>
          {screens.map((screen, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-white/10 bg-black/15 p-4 sm:grid-cols-2">
              <label className="text-xs text-slate-300">Screen name
                <input required minLength={2} maxLength={80} value={screen.name}
                  onChange={(event) => setScreens((current) => current.map((item, i) => i === index ? { ...item, name: event.target.value } : item))}
                  className={fieldClassName} />
              </label>
              <label className="text-xs text-slate-300">Screen type / dimensions
                <input required minLength={2} maxLength={120} value={screen.dimensions}
                  onChange={(event) => setScreens((current) => current.map((item, i) => i === index ? { ...item, dimensions: event.target.value } : item))}
                  placeholder="e.g. Cinema LED, 42 ft x 22 ft"
                  className={fieldClassName} />
              </label>
              <label className="text-xs text-slate-300">Seat capacity (0 if not applicable)
                <input type="number" required min={0} max={999999} value={screen.capacity}
                  onChange={(event) => setScreens((current) => current.map((item, i) => i === index ? { ...item, capacity: event.target.value } : item))}
                  className={fieldClassName} />
              </label>
              <label className="text-xs text-slate-300">Indicative price (INR)
                <input type="number" required min={1} max={999999999} value={screen.price}
                  onChange={(event) => setScreens((current) => current.map((item, i) => i === index ? { ...item, price: event.target.value } : item))}
                  className={fieldClassName} />
              </label>
              <label className="text-xs text-slate-300 sm:col-span-2">Supported formats (comma-separated)
                <input required value={screen.formats}
                  onChange={(event) => setScreens((current) => current.map((item, i) => i === index ? { ...item, formats: event.target.value } : item))}
                  className={fieldClassName} />
              </label>
              {screens.length > 1 && (
                <button type="button" onClick={() => setScreens((current) => current.filter((_, i) => i !== index))}
                  className="text-left text-xs text-rose-300 hover:text-rose-200">
                  Remove screen
                </button>
              )}
            </div>
          ))}
          {screens.length < 20 && (
            <button type="button" onClick={() => setScreens((current) => [...current, { ...EMPTY_SCREEN }])}
              className="rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-200 hover:bg-white/5">
              Add another screen
            </button>
          )}
        </fieldset>

        <label className="block text-xs text-slate-300">
          Proof documents (1–5 PDF, JPG, or PNG files; max 15 MB each)
          <input type="file" required multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(event) => setDocuments(Array.from(event.target.files || []))}
            className="mt-2 block w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white" />
          <span className="mt-1 block text-slate-500">Examples: business registration, venue ownership, or authorization documents.</span>
        </label>
        <button type="submit" disabled={submitting}
          className="rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {submitting ? "Submitting application…" : "Submit for admin review"}
        </button>
      </form>
    </section>
  );
}
