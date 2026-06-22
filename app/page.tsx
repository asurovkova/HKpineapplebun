"use client";

import dynamic from "next/dynamic";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import QuestMascot from "@/components/QuestMascot";
import { recommendedSpots } from "@/data/recommendedSpots";
import type { Award, BunEntry, RatingCategories, RatingKey, RecommendedSpot } from "@/lib/types";
import { ratingLabels } from "@/lib/types";

const BunMap = dynamic(() => import("@/components/BunMap"), {
  ssr: false,
  loading: () => <div className="grid h-[420px] min-h-[62vh] place-items-center rounded-[22px] bg-[#ffeaa3] font-black">Opening the treasure map...</div>
});

const maxQuestBuns = 5;
const entriesStorageKey = "pineapple-bun-quest.entries";
const startedStorageKey = "pineapple-bun-quest.started";

const koheiGreetings = [
  "Kohei's bun expedition continues.",
  "Captain Kohei, the next bun awaits.",
  "Another day, another legendary bun.",
  "The Golden Crust Crown is still unclaimed.",
  "Hong Kong's finest buns are waiting for Kohei."
];

type Screen = "intro" | "home" | "map" | "add" | "rankings" | "analysis" | "complete";

type BunForm = {
  placeName: string;
  district: string;
  latitude: string;
  longitude: string;
  photoDataUrl?: string;
  notes: string;
  dateVisited: string;
  ratings: RatingCategories;
  recommendedSpotId?: string;
};

const ratingKeys = Object.keys(ratingLabels) as RatingKey[];

const emptyRatings: RatingCategories = {
  crustCrunch: 3,
  fluffiness: 3,
  butterPower: 3,
  chaChaanTengVibes: 3,
  happinessIndex: 3
};

function readStorage(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function resizePhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error("Could not read photo."));
    reader.onload = () => {
      const image = new Image();

      image.onerror = () => reject(new Error("Could not load photo."));
      image.onload = () => {
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        if (!context) {
          resolve(String(reader.result || ""));
          return;
        }

        canvas.width = width;
        canvas.height = height;
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };

      image.src = String(reader.result || "");
    };

    reader.readAsDataURL(file);
  });
}

function todayInputValue() {
  const now = new Date();
  const offsetDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 10);
}

function blankForm(): BunForm {
  return {
    placeName: "",
    district: "",
    latitude: "",
    longitude: "",
    notes: "",
    dateVisited: todayInputValue(),
    ratings: { ...emptyRatings }
  };
}

function formFromSpot(spot: RecommendedSpot): BunForm {
  return {
    placeName: spot.name,
    district: spot.district,
    latitude: String(spot.latitude),
    longitude: String(spot.longitude),
    notes: `Anna says: ${getRecommendationNote(spot)}`,
    dateVisited: todayInputValue(),
    ratings: { ...emptyRatings },
    recommendedSpotId: spot.id
  };
}

function getRecommendationNote(spot: RecommendedSpot) {
  return spot.note || spot.annasNote || "Anna says this stop belongs on Kohei's bun map.";
}

function scoreRatings(ratings: RatingCategories) {
  const total = ratingKeys.reduce((sum, key) => sum + ratings[key], 0);
  return Math.round((total / ratingKeys.length) * 10) / 10;
}

function topEntry(entries: BunEntry[], key?: RatingKey) {
  return [...entries].sort((a, b) => {
    const first = key ? b.ratings[key] - a.ratings[key] : b.overallScore - a.overallScore;
    return first || b.overallScore - a.overallScore;
  })[0];
}

function districtCount(entries: BunEntry[]) {
  return new Set(entries.map((entry) => entry.district.trim()).filter(Boolean)).size;
}

function strongestCategory(entry: BunEntry) {
  return ratingKeys.reduce((best, key) => (entry.ratings[key] > entry.ratings[best] ? key : best), ratingKeys[0]);
}

function averageScore(entries: BunEntry[]) {
  if (!entries.length) {
    return 0;
  }

  return Math.round((entries.reduce((sum, entry) => sum + entry.overallScore, 0) / entries.length) * 10) / 10;
}

function categoryAverages(entries: BunEntry[]) {
  return ratingKeys.map((key) => {
    const value = entries.length
      ? entries.reduce((sum, entry) => sum + entry.ratings[key], 0) / entries.length
      : 0;

    return {
      key,
      label: ratingLabels[key],
      value: Math.round(value * 10) / 10
    };
  });
}

function analysisTag(bestCategory: RatingKey, avg: number) {
  if (avg >= 4.6) {
    return "Golden crust devotee";
  }

  const tags: Record<RatingKey, string> = {
    crustCrunch: "Crust-first romantic",
    butterPower: "Butter loyalist",
    fluffiness: "Fluffy bun dreamer",
    chaChaanTengVibes: "Cha chaan teng traditionalist",
    happinessIndex: "Warm bun"
  };

  return tags[bestCategory];
}

function awardWinners(entries: BunEntry[]) {
  const rows: { award: Award; entry?: BunEntry; detail: string }[] = [
    { award: "Golden Crust Champion", entry: topEntry(entries), detail: "Highest overall score" },
    { award: "Best Crust", entry: topEntry(entries, "crustCrunch"), detail: "Highest Crust Crunch" },
    { award: "Fluffiest Cloud Bun", entry: topEntry(entries, "fluffiness"), detail: "Highest Fluffiness" },
    { award: "Butter Legend", entry: topEntry(entries, "butterPower"), detail: "Highest Butter Power" },
    { award: "Best Cha Chaan Teng Vibes", entry: topEntry(entries, "chaChaanTengVibes"), detail: "Highest vibe score" },
    { award: "Happiness Winner", entry: topEntry(entries, "happinessIndex"), detail: "Highest Happiness Index" }
  ];

  return rows;
}

function assignAwards(entries: BunEntry[]) {
  const rows = awardWinners(entries);

  return entries.map((entry) => {
    const award = rows.find((row) => row.entry?.id === entry.id)?.award;
    return { ...entry, award };
  });
}

function questAnalysis(entries: BunEntry[]) {
  const averages = categoryAverages(entries);
  const strongest = [...averages].sort((a, b) => b.value - a.value)[0];
  const avg = averageScore(entries);
  const tag = analysisTag(strongest?.key || "happinessIndex", avg);
  const leader = topEntry(entries);

  const summary = entries.length
    ? `Kohei's expedition report suggests a ${tag.toLowerCase()} pattern. Kohei seems to favor ${strongest.label.toLowerCase()} with an average quest score of ${avg.toFixed(1)}. ${leader ? `${leader.placeName} is currently glowing brightest in Kohei's bun diary.` : ""}`
    : "Kohei's expedition has not collected enough crumbs for a proper prophecy yet. Anna's map is ready, the crown is waiting, and the first bun will tell us everything.";

  const final = entries.length >= maxQuestBuns && leader
    ? `Final expedition summary: after ${maxQuestBuns} buns across Hong Kong, Kohei's Golden Crust Champion is ${leader.placeName}. The official verdict is warm, buttery, and highly ceremonial.`
    : `Log ${Math.max(maxQuestBuns - entries.length, 0)} more ${entries.length === maxQuestBuns - 1 ? "bun" : "buns"} to unlock the final expedition summary.`;

  return { avg, averages, strongest, summary, tag, final };
}

function cn(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("intro");
  const [entries, setEntries] = useState<BunEntry[]>([]);
  const [form, setForm] = useState<BunForm>(() => blankForm());
  const [loaded, setLoaded] = useState(false);
  const [homeGreeting, setHomeGreeting] = useState(koheiGreetings[0]);

  useEffect(() => {
    const savedEntries = readStorage(entriesStorageKey);
    const started = readStorage(startedStorageKey) === "true";

    if (savedEntries) {
      try {
        setEntries(JSON.parse(savedEntries) as BunEntry[]);
      } catch {
        setEntries([]);
      }
    }

    setScreen(started ? "home" : "intro");
    setHomeGreeting(koheiGreetings[Math.floor(Math.random() * koheiGreetings.length)]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) {
      return;
    }

    writeStorage(entriesStorageKey, JSON.stringify(entries));
  }, [entries, loaded]);

  const entriesWithAwards = useMemo(() => assignAwards(entries), [entries]);
  const leader = topEntry(entriesWithAwards);
  const completion = Math.min(100, Math.round((entries.length / maxQuestBuns) * 100));
  const awards = useMemo(() => awardWinners(entriesWithAwards), [entriesWithAwards]);
  const analysis = useMemo(() => questAnalysis(entriesWithAwards), [entriesWithAwards]);

  function startQuest() {
    writeStorage(startedStorageKey, "true");
    setScreen("home");
  }

  function openAdd(spot?: RecommendedSpot) {
    setForm(spot ? formFromSpot(spot) : blankForm());
    setScreen("add");
  }

  function updateRating(key: RatingKey, value: number) {
    setForm((current) => ({
      ...current,
      ratings: {
        ...current.ratings,
        [key]: value
      }
    }));
  }

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    resizePhoto(file)
      .then((photoDataUrl) => {
        setForm((current) => ({
          ...current,
          photoDataUrl
        }));
      })
      .catch(() => {
        setForm((current) => ({
          ...current,
          photoDataUrl: undefined
        }));
      });
  }

  function persistEntries(nextEntries: BunEntry[]) {
    const saved = writeStorage(entriesStorageKey, JSON.stringify(nextEntries));

    if (!saved) {
      window.alert("This browser could not save the latest bun log. On mobile Safari, try removing the photo or freeing browser storage.");
      return false;
    }

    return true;
  }

  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextEntry: BunEntry = {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`,
      placeName: form.placeName.trim() || "Mystery Pineapple Bun",
      district: form.district.trim() || "Unknown district",
      latitude: form.latitude ? Number(form.latitude) : undefined,
      longitude: form.longitude ? Number(form.longitude) : undefined,
      photoDataUrl: form.photoDataUrl,
      notes: form.notes.trim(),
      dateVisited: form.dateVisited,
      ratings: form.ratings,
      overallScore: scoreRatings(form.ratings),
      recommendedSpotId: form.recommendedSpotId,
      createdAt: new Date().toISOString()
    };

    const nextEntries = [...entries, nextEntry];

    if (!persistEntries(nextEntries)) {
      return;
    }

    setEntries(nextEntries);
    setForm(blankForm());
    setScreen(nextEntries.length >= maxQuestBuns ? "complete" : "home");
  }

  if (!loaded) {
    return <main className="grid min-h-screen place-items-center px-5 text-center font-black">Packing the bun passport...</main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4">
      {screen !== "intro" && (
        <header className="sticky top-0 z-20 -mx-4 mb-4 border-b border-[#e7bd69] bg-[#fff7dd]/92 px-4 py-3 backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setScreen("home")}
              className="text-left"
              aria-label="Go to dashboard"
            >
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[#d94c3d]">HK expedition notes</p>
              <h1 className="text-lg font-black leading-tight text-[#3b2413]">Kohei's Bun Quest</h1>
            </button>
            <div className="rounded-full border-2 border-[#9c5a25] bg-[#ffeaa3] px-3 py-1 text-sm font-black">
              {entries.length}/{maxQuestBuns}
            </div>
          </div>
        </header>
      )}

      {screen === "intro" && (
        <section className="flex min-h-screen flex-col justify-between py-8">
          <div className="passport-paper rounded-[30px] border-2 border-[#9c5a25] p-4 shadow-[0_18px_0_rgba(103,56,25,0.12)]">
            <div className="mb-4 rounded-[26px] border-2 border-[#fff7dd] bg-[#3b2413] p-3 text-[#fff7dd]">
              <h1 className="text-center text-3xl font-black leading-none">Kohei's Hong Kong Expedition</h1>
              <p className="mt-2 text-center text-sm font-bold text-[#ffeaa3]">A pineapple bun passport from Anna</p>
            </div>
            <div className="relative overflow-hidden rounded-[24px] border-2 border-dashed border-[#e7bd69] bg-[#fff7dd] text-center">
              <div className="flex min-h-32 items-center justify-center bg-[#fff4c7] px-4 py-5">
                <img src="/images/hk-landscape.png" alt="Hong Kong landscape for Kohei's expedition" className="h-auto w-[60%] max-w-[260px] object-contain" />
              </div>
              <div className="absolute right-3 top-24 rotate-3 rounded-2xl border-2 border-[#fff7dd] bg-[#fffaf0] p-2 shadow-lg">
                <QuestMascot size="medium" />
              </div>
              <div className="px-5 pb-5 pt-14">
                <h2 className="text-4xl font-black leading-none text-[#673819]">Golden Crust Crown</h2>
                <p className="mt-4 text-lg font-bold leading-7">
                  Welcome, Kohei.
                  <br />
                  Anna made this tiny Hong Kong bun passport so Kohei can taste legendary pineapple buns and discover which one deserves the Golden Crust Crown.
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={startQuest}
            className="mt-6 rounded-full bg-[#3b2413] px-6 py-4 text-lg font-black text-[#fff7dd] shadow-[0_8px_0_#9c5a25] active:translate-y-1 active:shadow-[0_4px_0_#9c5a25]"
          >
            Start Kohei's Expedition
          </button>
        </section>
      )}

      {screen === "home" && (
        <section className="space-y-4">
          <div className="rounded-[28px] border-2 border-[#9c5a25] bg-[#fffaf0] p-5 shadow-[0_12px_0_rgba(103,56,25,0.12)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-black uppercase tracking-[0.14em] text-[#d94c3d]">Kohei's diary page</p>
                <h2 className="mt-1 text-3xl font-black leading-tight">{homeGreeting}</h2>
              </div>
              <QuestMascot size="small" className="shrink-0 rounded-2xl bg-[#ffeaa3] p-1" />
            </div>
            <div className="mt-5 h-4 overflow-hidden rounded-full bg-[#f2d890]">
              <div className="h-full rounded-full bg-[#2f8f7c]" style={{ width: `${completion}%` }} />
            </div>
            <p className="mt-2 text-sm font-black">Kohei's expedition is {completion}% complete</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Kohei has discovered" value={`${entries.length} of ${maxQuestBuns} buns`} />
            <StatCard label="Kohei's current champion" value={leader?.placeName || "Crown unclaimed"} />
            <StatCard label="Districts explored" value={`${districtCount(entries)}`} />
            <StatCard label="Average score" value={entries.length ? `${averageScore(entries).toFixed(1)} / 5` : "Awaiting bite"} />
          </div>

          {entries.length >= maxQuestBuns && (
            <button
              type="button"
              onClick={() => setScreen("complete")}
              className="w-full rounded-[22px] border-2 border-[#d94c3d] bg-[#d94c3d] px-4 py-4 text-left text-lg font-black text-white shadow-[0_8px_0_rgba(217,76,61,0.28)]"
            >
              Quest Complete! Reveal the Golden Crust Champion
            </button>
          )}

          <div className="rotate-[-1deg] rounded-[22px] border-2 border-dashed border-[#e7bd69] bg-[#fffaf0] p-4 shadow-[0_8px_0_rgba(103,56,25,0.08)]">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#d94c3d]">Anna's note</p>
            <p className="mt-2 text-base font-bold leading-6">
              This little passport is for Kohei's Hong Kong crumbs, butter discoveries, and very important bun opinions.
            </p>
          </div>

          <div className="grid gap-3">
            <QuestButton label="Add Bun" detail="Log a fresh discovery" onClick={() => openAdd()} />
            <QuestButton label="Anna's Map" detail="Recommended stops and Kohei's saved visits" onClick={() => setScreen("map")} />
            <QuestButton label="Bun Awards" detail="Crown Kohei's category winners" onClick={() => setScreen("rankings")} />
            <QuestButton label="Kohei's Report" detail="A playful tasting summary" onClick={() => setScreen("analysis")} />
          </div>
        </section>
      )}

      {screen === "map" && (
        <section className="space-y-4">
          <ScreenTitle eyebrow="Anna's map notes" title="Recommended stops and tasted treasures" />
          <div className="rounded-[26px] border-2 border-[#9c5a25] bg-[#fffaf0] p-2">
            <BunMap recommendedSpots={recommendedSpots} entries={entriesWithAwards} onRateSpot={openAdd} />
          </div>
          <div className="grid gap-3">
            {recommendedSpots.map((spot) => (
              <button
                type="button"
                key={spot.id}
                onClick={() => openAdd(spot)}
                className="rounded-[22px] border-2 border-[#e7bd69] bg-[#fffaf0] p-4 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-[#2f8f7c]">{spot.district}</p>
                    <h3 className="mt-1 text-lg font-black">{spot.name}</h3>
                    <p className="mt-1 text-sm font-bold text-[#673819]">{spot.tag}</p>
                    <p className="mt-2 text-sm font-semibold leading-5 text-[#673819]">{getRecommendationNote(spot)}</p>
                  </div>
                  <QuestMascot size="mini" className="shrink-0 rounded-full bg-[#ffeaa3] p-1" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {screen === "add" && (
        <section className="space-y-4">
          <ScreenTitle eyebrow="Bun log" title={form.recommendedSpotId ? "Rate Anna's pick" : "Add a custom bun"} />
          <form onSubmit={saveEntry} className="space-y-4">
            <Field label="Place name">
              <input
                required
                value={form.placeName}
                onChange={(event) => setForm({ ...form, placeName: event.target.value })}
                className="w-full rounded-2xl border-2 border-[#e7bd69] bg-[#fffaf0] px-4 py-3 font-bold outline-none focus:border-[#2f8f7c]"
                placeholder="Bakery or cha chaan teng name"
              />
            </Field>

            <Field label="District">
              <input
                value={form.district}
                onChange={(event) => setForm({ ...form, district: event.target.value })}
                className="w-full rounded-2xl border-2 border-[#e7bd69] bg-[#fffaf0] px-4 py-3 font-bold outline-none focus:border-[#2f8f7c]"
                placeholder="Mong Kok, Central, etc."
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Latitude">
                <input
                  inputMode="decimal"
                  value={form.latitude}
                  onChange={(event) => setForm({ ...form, latitude: event.target.value })}
                  className="w-full rounded-2xl border-2 border-[#e7bd69] bg-[#fffaf0] px-4 py-3 font-bold outline-none focus:border-[#2f8f7c]"
                  placeholder="22.281"
                />
              </Field>
              <Field label="Longitude">
                <input
                  inputMode="decimal"
                  value={form.longitude}
                  onChange={(event) => setForm({ ...form, longitude: event.target.value })}
                  className="w-full rounded-2xl border-2 border-[#e7bd69] bg-[#fffaf0] px-4 py-3 font-bold outline-none focus:border-[#2f8f7c]"
                  placeholder="114.158"
                />
              </Field>
            </div>

            <Field label="Photo">
              <label className="grid min-h-36 cursor-pointer place-items-center rounded-[22px] border-2 border-dashed border-[#e7bd69] bg-[#fffaf0] p-4 text-center font-black">
                {form.photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.photoDataUrl} alt="Uploaded bun" className="h-44 w-full rounded-2xl object-cover" />
                ) : (
                  <span>
                    <span className="block text-5xl">📸</span>
                    Add bun photo
                  </span>
                )}
                <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
              </label>
            </Field>

            <Field label="Notes">
              <textarea
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                className="min-h-28 w-full rounded-2xl border-2 border-[#e7bd69] bg-[#fffaf0] px-4 py-3 font-bold outline-none focus:border-[#2f8f7c]"
                placeholder="Crumbs, vibes, butter drama..."
              />
            </Field>

            <Field label="Date visited">
              <input
                type="date"
                value={form.dateVisited}
                onChange={(event) => setForm({ ...form, dateVisited: event.target.value })}
                className="w-full rounded-2xl border-2 border-[#e7bd69] bg-[#fffaf0] px-4 py-3 font-bold outline-none focus:border-[#2f8f7c]"
              />
            </Field>

            <div className="space-y-3 rounded-[24px] border-2 border-[#9c5a25] bg-[#fffaf0] p-4">
              <h3 className="text-lg font-black">Kohei's tasting notes</h3>
              {ratingKeys.map((key) => (
                <label key={key} className="block">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="font-black">{ratingLabels[key]}</span>
                    <span className="rounded-full bg-[#ffeaa3] px-3 py-1 text-sm font-black">{form.ratings[key]} / 5</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="1"
                    value={form.ratings[key]}
                    onChange={(event) => updateRating(key, Number(event.target.value))}
                    className="w-full accent-[#d94c3d]"
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-[#3b2413] px-6 py-4 text-lg font-black text-[#fff7dd] shadow-[0_8px_0_#9c5a25] active:translate-y-1 active:shadow-[0_4px_0_#9c5a25]"
            >
              Save Bun Log
            </button>
          </form>
        </section>
      )}

      {screen === "rankings" && (
        <section className="space-y-4">
          <ScreenTitle eyebrow="Rankings" title="Kohei's official bun awards" />
          <div className="grid gap-3">
            {awards.map((row) => (
              <div key={row.award} className="rounded-[24px] border-2 border-[#e7bd69] bg-[#fffaf0] p-4">
                <p className="text-sm font-black uppercase tracking-[0.14em] text-[#d94c3d]">{row.detail}</p>
                <h3 className="mt-1 text-xl font-black">{row.award}</h3>
                <p className="mt-2 text-lg font-bold text-[#673819]">
                  {row.entry ? `${row.entry.placeName} - ${row.entry.overallScore.toFixed(1)} / 5` : "Awaiting a worthy bun"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {screen === "analysis" && (
        <section className="space-y-4">
          <ScreenTitle eyebrow="Kohei's expedition report" title="Extremely serious bun intelligence" />
          <div className="rounded-[28px] border-2 border-[#9c5a25] bg-[#fffaf0] p-5 shadow-[0_12px_0_rgba(103,56,25,0.12)]">
            <div className="w-fit rounded-2xl bg-[#ffeaa3] p-2">
              <QuestMascot size="small" />
            </div>
            <h3 className="mt-3 text-2xl font-black">{analysis.tag}</h3>
            <p className="mt-3 text-lg font-bold leading-7">{analysis.summary}</p>
          </div>
          <div className="grid gap-3">
            <InfoRow label="Favorite category" value={analysis.strongest?.label || "Unknown"} />
            <InfoRow label="Average score" value={entries.length ? `${analysis.avg.toFixed(1)} / 5` : "No bites yet"} />
            <InfoRow label="Strongest preference" value={analysis.strongest ? `${analysis.strongest.label} at ${analysis.strongest.value.toFixed(1)} / 5` : "Still mysterious"} />
          </div>
          <div className="rounded-[24px] border-2 border-[#2f8f7c] bg-[#e7fff8] p-4">
            <p className="text-sm font-black uppercase tracking-[0.14em] text-[#2f8f7c]">Kohei's final expedition</p>
            <p className="mt-2 text-lg font-bold leading-7">{analysis.final}</p>
          </div>
        </section>
      )}

      {screen === "complete" && (
        <section className="flex min-h-[78vh] flex-col justify-center space-y-5 text-center">
          <div className="passport-paper rounded-[30px] border-2 border-[#9c5a25] p-6 shadow-[0_18px_0_rgba(103,56,25,0.12)]">
            <div className="mx-auto w-fit rounded-[26px] border-2 border-[#e7bd69] bg-[#fffaf0] p-3 shadow-lg">
              <QuestMascot size="large" />
            </div>
            <p className="mt-4 text-sm font-black uppercase tracking-[0.18em] text-[#d94c3d]">Expedition Complete!</p>
            <h2 className="mt-2 text-4xl font-black leading-none">The Golden Crust Crown</h2>
            <p className="mt-5 text-lg font-bold leading-7">
              After crossing Hong Kong in search of the legendary pineapple bun, Kohei's journey has come to an end.
              <br />
              Kohei's Golden Crust Champion is...
            </p>
            <div className="mt-5 rounded-[24px] bg-[#3b2413] p-5 text-[#fff7dd]">
              <p className="text-3xl font-black">{leader?.placeName || "Awaiting the fifth bun"}</p>
              <p className="mt-2 font-bold">{leader ? `${leader.overallScore.toFixed(1)} / 5 overall score` : "The crown is still wrapped in bakery paper."}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScreen("rankings")}
            className="rounded-full bg-[#d94c3d] px-6 py-4 text-lg font-black text-white shadow-[0_8px_0_rgba(217,76,61,0.28)]"
          >
            See All Awards
          </button>
        </section>
      )}

      {screen !== "intro" && (
        <nav className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 z-30 grid w-[min(92vw,420px)] -translate-x-1/2 grid-cols-4 gap-2 rounded-[24px] border-2 border-[#9c5a25] bg-[#fffaf0] p-2 shadow-[0_12px_28px_rgba(59,36,19,0.22)]">
          <NavButton active={screen === "home"} label="Home" icon="🏠" onClick={() => setScreen("home")} />
          <NavButton active={screen === "map"} label="Map" icon="🗺️" onClick={() => setScreen("map")} />
          <NavButton active={screen === "add"} label="Add" icon="✍️" onClick={() => openAdd()} />
          <NavButton active={screen === "rankings" || screen === "analysis" || screen === "complete"} label="Crown" icon="👑" onClick={() => setScreen("rankings")} />
        </nav>
      )}
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-h-32 rounded-[22px] border-2 border-[#e7bd69] bg-[#fffaf0] p-4">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-[#2f8f7c]">{label}</p>
      <p className="mt-3 break-words text-2xl font-black leading-tight text-[#3b2413]">{value}</p>
    </div>
  );
}

function QuestButton({ label, detail, onClick }: { label: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[24px] border-2 border-[#9c5a25] bg-[#fffaf0] p-4 text-left shadow-[0_7px_0_rgba(103,56,25,0.12)] active:translate-y-1 active:shadow-[0_3px_0_rgba(103,56,25,0.12)]"
    >
      <p className="text-xl font-black">{label}</p>
      <p className="mt-1 font-bold text-[#673819]">{detail}</p>
    </button>
  );
}

function ScreenTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-sm font-black uppercase tracking-[0.16em] text-[#d94c3d]">{eyebrow}</p>
      <h2 className="mt-1 text-3xl font-black leading-tight">{title}</h2>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-black uppercase tracking-[0.14em] text-[#673819]">{label}</span>
      {children}
    </label>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border-2 border-[#e7bd69] bg-[#fffaf0] p-4">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-[#d94c3d]">{label}</p>
      <p className="mt-1 text-xl font-black">{value}</p>
    </div>
  );
}

function NavButton({ active, label, icon, onClick }: { active: boolean; label: string; icon: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "grid min-h-14 place-items-center rounded-[18px] px-1 py-2 text-xs font-black",
        active ? "bg-[#3b2413] text-[#fff7dd]" : "bg-[#ffeaa3] text-[#3b2413]"
      )}
    >
      <span className="text-xl leading-none">{icon}</span>
      <span className="mt-1">{label}</span>
    </button>
  );
}
