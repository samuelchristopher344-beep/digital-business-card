import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  Copy,
  Download,
  Flag,
  Mail,
  MessageCircle,
  Share2,
  Smartphone,
  X,
} from "lucide-react";
import { CallingCard } from "@/components/calling-card";
import { QrMark } from "@/components/qr-mark";
import { PrivacyNote } from "@/components/privacy-note";
import { recordShare, recordView } from "@/lib/card-analytics";
import { downloadVCard, SAVE_PHONE_HELP, shareVCardToPhone } from "@/lib/save-contact";
import { tryNativeShareLink } from "@/lib/share-image";
import {
  blockKey,
  isBlocked,
  submitReport,
  upsertPrivateContact,
  CONTACT_TAGS,
  type ContactTagId,
} from "@/lib/privacy-vault";
import {
  DEMO_PROFILE,
  publicCardUrl,
  readHashProfile,
  readStoredProfile,
  toMeCard,
  type Profile,
} from "@/lib/profile";

export const Route = createFileRoute("/u/$slug")({ component: PublicCardPage });

function PublicCardPage() {
  const { slug } = Route.useParams();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrMode, setQrMode] = useState<"card" | "contact">("card");
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const [showSavePrivate, setShowSavePrivate] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const fromHash = readHashProfile();
      if (fromHash) {
        if (!cancelled) {
          const withSlug = { ...fromHash, username: fromHash.username || slug };
          setProfile(withSlug);
          if (typeof window !== "undefined") setLink(publicCardUrl(withSlug));
          setLoading(false);
        }
        return;
      }
      if (slug !== "demo") {
        try {
          const res = await fetch(`/api/cards/${encodeURIComponent(slug)}`);
          if (res.ok) {
            const data = (await res.json()) as { card: Profile };
            if (!cancelled && data.card) {
              setProfile(data.card);
              if (typeof window !== "undefined") {
                setLink(publicCardUrl({ ...data.card, username: data.card.username || slug }));
              }
              setLoading(false);
              return;
            }
          }
        } catch {
          /* fall through */
        }
      }
      const stored = readStoredProfile();
      let next: Profile | null = null;
      if (slug === "demo") next = DEMO_PROFILE;
      else if (stored && (stored.username === slug || !stored.username)) {
        next = { ...stored, username: stored.username || slug };
      }
      if (!cancelled) {
        setProfile(next);
        if (next && typeof window !== "undefined") {
          setLink(publicCardUrl({ ...next, username: next.username || slug }));
        }
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (profile) recordView(slug);
  }, [profile, slug]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading…
      </main>
    );
  }

  if (profile === null) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-semibold">Card not found</h1>
        <p className="text-sm text-zinc-600">
          No profile is attached to <code className="rounded bg-zinc-100 px-1">/u/{slug}</code>.
        </p>
        <Link
          to="/create"
          className="inline-flex h-11 items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-medium text-white"
        >
          Create your card
        </Link>
      </main>
    );
  }

  if (isBlocked(slug)) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-semibold">Blocked</h1>
        <p className="text-sm text-zinc-600">You blocked this card on this device.</p>
        <Link to="/security" className="text-sm font-medium underline-offset-2 hover:underline">
          Open security
        </Link>
      </main>
    );
  }

  async function copyLink() {
    await navigator.clipboard.writeText(link);
    recordShare(slug);
    setNotice("Link copied");
  }

  async function shareCard() {
    const shareText =
      [profile!.fullName, profile!.role || profile!.tagline].filter(Boolean).join(" — ") ||
      "Calling card";
    const r = await tryNativeShareLink({
      title: profile!.fullName || "Calling Card",
      text: shareText,
      url: link,
    });
    if (r === "shared") {
      recordShare(slug);
      return;
    }
    if (r === "aborted") return;
    setShowShareSheet(true);
  }

  function saveContactFile() {
    downloadVCard(profile!, slug);
    setNotice("Contact file downloaded");
  }

  async function saveOnPhone() {
    const result = await shareVCardToPhone(profile!, slug);
    if (result === "shared") setNotice("Shared to your phone");
    else if (result === "downloaded") setNotice("Contact file saved");
  }

  const qrValue = qrMode === "contact" ? toMeCard(profile) : link;
  const shareText =
    [profile.fullName, profile.role || profile.tagline].filter(Boolean).join(" — ") ||
    "Calling card";

  return (
    <main data-theme={profile.theme} className="min-h-screen text-ink">
      <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-5 lg:items-start lg:gap-8 lg:py-12">
        <div className="lg:sticky lg:top-8 lg:col-span-2">
          <header className="mb-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-widest text-mute uppercase">
                @{profile.username || slug}
              </p>
              <Link to="/" className="text-xs text-mute underline-offset-2 hover:underline">
                Get your own
              </Link>
            </div>
          </header>
          <CallingCard profile={profile} />
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-3">
          {/* PRIMARY ACTIONS — Save Contact first */}
          <section className="rounded-card border border-line bg-cream p-5 sm:p-6">
            <h2 className="font-display text-2xl leading-tight">Save this contact</h2>
            <p className="mt-1 text-sm leading-relaxed text-mute">
              One tap to add {profile.fullName || "this person"} to your phone.
            </p>

            <button
              type="button"
              onClick={saveOnPhone}
              className="mt-5 flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-ink text-base font-semibold text-cream shadow-lg transition active:scale-[0.98]"
            >
              <Smartphone className="size-5" />
              Save Contact
            </button>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={saveContactFile}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper text-sm font-medium"
              >
                <Download className="size-4" /> .vcf file
              </button>
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper text-sm font-medium"
              >
                <Copy className="size-4" /> Copy link
              </button>
              <button
                type="button"
                onClick={shareCard}
                className="col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper text-sm font-medium sm:col-span-1"
              >
                <Share2 className="size-4" /> Share
              </button>
            </div>

            <p className="mt-3 text-xs text-mute">{SAVE_PHONE_HELP.both}</p>
            {notice ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-mute">
                <Check className="size-4 text-accent" /> {notice}
              </p>
            ) : null}
          </section>

          <section className="rounded-card border border-line bg-cream p-5 sm:p-6">
            <h2 className="font-display text-xl leading-tight">Scan QR</h2>
            <p className="mt-1 text-sm text-mute">Open this card or save contact from the QR.</p>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="sm:w-48 sm:shrink-0">
                {qrValue ? (
                  <QrMark
                    value={qrValue}
                    label={qrMode === "contact" ? "Save contact QR" : "Open card QR"}
                  />
                ) : (
                  <div className="aspect-square rounded-2xl bg-paper" />
                )}
              </div>
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 rounded-xl bg-paper p-1">
                  <button
                    type="button"
                    onClick={() => setQrMode("card")}
                    className={
                      "h-10 rounded-lg text-sm font-medium " +
                      (qrMode === "card" ? "bg-ink text-cream" : "text-mute")
                    }
                  >
                    Open card
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode("contact")}
                    className={
                      "h-10 rounded-lg text-sm font-medium " +
                      (qrMode === "contact" ? "bg-ink text-cream" : "text-mute")
                    }
                  >
                    Save contact
                  </button>
                </div>
              </div>
            </div>
          </section>

          <LeadCaptureForm cardName={profile.fullName || slug} />

          <section className="rounded-card border border-line bg-cream p-5">
            <h3 className="text-sm font-semibold">Your private notebook</h3>
            <PrivacyNote className="mt-3" />
            <button
              type="button"
              onClick={() => setShowSavePrivate(true)}
              className="mt-3 h-10 rounded-xl border border-line bg-paper px-4 text-sm font-medium"
            >
              Save to my contacts with tag + note
            </button>
            <p className="mt-2 text-xs text-mute">
              Only you see this. Then schedule a follow-up under People.
            </p>
            <Link
              to="/contacts"
              className="mt-3 inline-block text-sm font-medium text-ink underline-offset-2 hover:underline"
            >
              Open People →
            </Link>
          </section>

          <section className="flex flex-wrap gap-3 text-xs text-mute">
            <button
              type="button"
              className="underline-offset-2 hover:underline"
              onClick={() => {
                blockKey(slug, profile.fullName || slug, "Blocked from public card");
                setNotice("Blocked on this device");
              }}
            >
              Block on this device
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
              onClick={() => setShowReport(true)}
            >
              <Flag className="size-3" /> Report
            </button>
            <Link to="/privacy" className="underline-offset-2 hover:underline">
              Privacy
            </Link>
          </section>

          <p className="text-center text-sm text-mute">
            Want a card like this?{" "}
            <Link to="/create" className="font-medium text-ink underline-offset-2 hover:underline">
              Create yours free
            </Link>
          </p>
        </div>
      </div>

      {showSavePrivate ? (
        <PrivateSaveModal
          profile={profile}
          slug={slug}
          link={link}
          onClose={() => setShowSavePrivate(false)}
          onSaved={() => {
            setShowSavePrivate(false);
            setNotice("Saved — open People to schedule a follow-up");
          }}
        />
      ) : null}
      {showReport ? (
        <ReportModal
          slug={slug}
          onClose={() => setShowReport(false)}
          onDone={() => {
            setShowReport(false);
            setNotice("Report recorded. Thank you.");
          }}
        />
      ) : null}
      {showShareSheet ? (
        <PublicShareSheet
          url={link}
          shareText={shareText}
          title={profile.fullName || "Calling Card"}
          onClose={() => setShowShareSheet(false)}
          onCopied={() => {
            recordShare(slug);
            setNotice("Link copied");
            setShowShareSheet(false);
          }}
          onShared={() => recordShare(slug)}
        />
      ) : null}
    </main>
  );
}

function LeadCaptureForm({ cardName }: { cardName: string }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [sent, setSent] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() && !contact.trim()) return;
    try {
      const key = "cc.leads.v1";
      const raw = localStorage.getItem(key);
      const list = raw ? (JSON.parse(raw) as unknown[]) : [];
      list.push({
        to: cardName,
        name: name.trim(),
        contact: contact.trim(),
        at: new Date().toISOString(),
      });
      localStorage.setItem(key, JSON.stringify(list.slice(-50)));
    } catch {
      /* ignore */
    }
    setSent(true);
    setName("");
    setContact("");
  }

  if (sent) {
    return (
      <section className="rounded-card border border-line bg-cream p-5">
        <p className="text-sm font-medium text-ink">Thanks — your details were noted.</p>
        <p className="mt-1 text-xs text-mute">You can also Save Contact above so they stay on your phone.</p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-3 text-sm font-medium underline-offset-2 hover:underline"
        >
          Send another
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-card border border-line bg-cream p-5 sm:p-6">
      <h2 className="font-display text-xl leading-tight">Connect with me</h2>
      <p className="mt-1 text-sm text-mute">
        Leave your name and email or phone. This stays on your device for now.
      </p>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <label className="block text-xs font-medium uppercase tracking-wide text-mute">
          Your name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink"
            placeholder="Name"
            autoComplete="name"
          />
        </label>
        <label className="block text-xs font-medium uppercase tracking-wide text-mute">
          Email or phone
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink"
            placeholder="you@email.com or +234…"
            autoComplete="email"
          />
        </label>
        <button
          type="submit"
          className="mt-1 flex h-12 w-full items-center justify-center rounded-2xl bg-ink text-sm font-semibold text-cream"
        >
          Send details
        </button>
      </form>
    </section>
  );
}

function PublicShareSheet({
  url,
  shareText,
  title,
  onClose,
  onCopied,
  onShared,
}: {
  url: string;
  shareText: string;
  title: string;
  onClose: () => void;
  onCopied: () => void;
  onShared: () => void;
}) {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${shareText}\n${url}`);
  const encodedTitle = encodeURIComponent(title);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-cream p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Share link</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-mute" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <a
            href={`https://wa.me/?text=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onShared}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-ink bg-ink px-3 py-3 text-sm font-medium text-cream"
          >
            <MessageCircle className="size-5" /> WhatsApp
          </a>
          <a
            href={`mailto:?subject=${encodedTitle}&body=${encodedText}`}
            onClick={onShared}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-paper px-3 py-3 text-sm font-medium text-ink"
          >
            <Mail className="size-5" /> Email
          </a>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              onCopied();
            }}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-paper px-3 py-3 text-sm font-medium text-ink"
          >
            <Copy className="size-5" /> Copy link
          </button>
        </div>
      </div>
    </div>
  );
}

function PrivateSaveModal({
  profile,
  slug,
  link,
  onClose,
  onSaved,
}: {
  profile: Profile;
  slug: string;
  link: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [tag, setTag] = useState<ContactTagId>("peer");
  const [note, setNote] = useState("");
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-cream p-5 shadow-xl">
        <h2 className="text-lg font-semibold text-ink">Save privately</h2>
        <p className="mt-1 text-sm text-mute">Only on this device. They will not be notified.</p>
        <label className="mt-3 block text-xs font-medium uppercase text-mute">
          Tag
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value as ContactTagId)}
            className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          >
            {CONTACT_TAGS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-xs font-medium uppercase text-mute">
          Private note
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm"
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="h-10 flex-1 rounded-xl border border-line text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              upsertPrivateContact({
                slug,
                fullName: profile.fullName || slug,
                email: profile.email || "",
                phone: profile.phone || "",
                link,
                tag,
                note,
                metAt: "",
              });
              onSaved();
            }}
            className="h-10 flex-1 rounded-xl bg-ink text-sm font-medium text-cream"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function ReportModal({
  slug,
  onClose,
  onDone,
}: {
  slug: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-cream p-5 shadow-xl">
        <h2 className="text-lg font-semibold text-ink">Report card</h2>
        <label className="mt-3 block text-xs font-medium uppercase text-mute">
          Reason
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          >
            <option value="spam">Spam</option>
            <option value="impersonation">Impersonation</option>
            <option value="harassment">Harassment</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="mt-3 block text-xs font-medium uppercase text-mute">
          Details (optional)
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm"
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="h-10 flex-1 rounded-xl border border-line text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              submitReport({ slug, reason, details });
              onDone();
            }}
            className="h-10 flex-1 rounded-xl bg-ink text-sm font-medium text-cream"
          >
            Submit report
          </button>
        </div>
      </div>
    </div>
  );
}
