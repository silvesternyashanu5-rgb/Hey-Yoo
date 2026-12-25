import React, { useState } from 'react';
import { Check, Download, Languages, X } from 'lucide-react';
import {
  LANGUAGE_LESSONS,
  LanguageLesson,
  SPONSORED_OFFERS,
  SponsoredOffer,
} from '../data/lessonsAndOffers';

export const AdsView: React.FC = () => {
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<SponsoredOffer | null>(null);

  const handleDownloadLesson = (lesson: LanguageLesson) => {
    const content = [
      `Hey Yoo — Free ${lesson.language} Lesson`,
      '=========================================',
      '',
      ...lesson.phrases.map((p, idx) => `${idx + 1}. ${p.phrase}\n   Meaning: ${p.meaning}`),
      '',
      'Saved for offline practice inside Hey Yoo.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hey-yoo-${lesson.id}-lesson.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setDownloadedId(lesson.id);
    setTimeout(() => setDownloadedId(null), 2000);
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto px-5 py-5 max-w-4xl mx-auto w-full">
      <h1 className="font-display text-3xl font-extrabold text-[#17211E] mb-4">Ads</h1>

      <div className="flex items-center gap-2 text-sm font-semibold text-[#17211E] mb-3">
        <Languages className="w-4 h-4 text-[#115E59]" />
        <span>Free language lessons</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-9">
        {LANGUAGE_LESSONS.map((lesson) => {
          const isSaved = downloadedId === lesson.id;
          return (
            <div
              key={lesson.id}
              className="rounded-2xl bg-white border border-[#E5E0D5] px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-[#17211E] leading-snug">
                  {lesson.greeting}
                </p>
                <p className="text-sm font-semibold text-[#17211E]">{lesson.language}</p>
                <p className="text-xs text-[#6B7671] mt-0.5">{lesson.sizeLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadLesson(lesson)}
                aria-label={`Download ${lesson.language} lesson`}
                className="w-11 h-11 rounded-full bg-[#F9F7F1] border border-[#E5E0D5] flex items-center justify-center text-[#115E59] hover:bg-[#E8F1EE] transition-colors shrink-0"
              >
                {isSaved ? <Check className="w-5 h-5" /> : <Download className="w-5 h-5" />}
              </button>
            </div>
          );
        })}
      </div>

      <h2 className="font-display text-xl font-bold text-[#17211E] mb-4">
        Sponsored offers
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-8">
        {SPONSORED_OFFERS.map((offer) => (
          <article
            key={offer.id}
            className="rounded-3xl bg-white border border-[#E5E0D5] overflow-hidden flex flex-col"
          >
            <div className="h-44 w-full bg-[#EFECE3] overflow-hidden">
              <img
                src={offer.imageUrl}
                alt={offer.imageAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#B45309]">
                  {offer.sponsor}
                </p>
                <h3 className="font-display text-lg font-extrabold text-[#17211E] mt-1">
                  {offer.title}
                </h3>
                <p className="text-sm text-[#5A6560] mt-1.5 leading-relaxed">
                  {offer.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOffer(offer)}
                className="mt-4 self-start min-h-[42px] rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-sm px-5 py-2"
              >
                {offer.cta}
              </button>
            </div>
          </article>
        ))}
      </div>

      {selectedOffer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedOffer.title}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div className="max-w-md w-full rounded-3xl bg-white border border-[#E5E0D5] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#B45309]">
                  {selectedOffer.sponsor}
                </p>
                <h3 className="font-display text-xl font-extrabold text-[#17211E] mt-1">
                  {selectedOffer.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                aria-label="Close offer details"
                className="w-10 h-10 rounded-full bg-[#F9F7F1] flex items-center justify-center text-[#17211E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-[#49534E] leading-relaxed">
              {selectedOffer.details}
            </p>
            <button
              type="button"
              onClick={() => setSelectedOffer(null)}
              className="mt-6 w-full min-h-[44px] rounded-full hey-gradient text-white font-semibold text-sm"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
