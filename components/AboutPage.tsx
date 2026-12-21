import React from 'react';
import { Link } from 'react-router-dom';
import { AREA_SCAN, ASSISTANT, INTENT_HEAD, PRESCRIPTION, SAFETY } from '../data/about';

const pct = (x: number) => `${(x * 100).toFixed(1)} %`;
const REPO = 'https://github.com/nikshith-nooka/GeoSick--AI';

const Section: React.FC<{ title: string; source: string; children: React.ReactNode }> = ({ title, source, children }) => (
  <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
    <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
    <p className="mt-1 text-sm font-semibold text-slate-700">Source: {source}</p>
    <div className="mt-3 space-y-3 text-slate-600">{children}</div>
  </section>
);

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-md bg-slate-100 p-3 text-center">
    <dt className="text-xs text-slate-600">{label}</dt>
    <dd className="mt-1 font-mono text-xl font-semibold text-slate-900">{value}</dd>
  </div>
);

/** Where every answer comes from, what was trained here and how well it does. */
export const AboutPage: React.FC = () => (
  <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">How GeoSick works</h1>
    <p className="mt-3 text-lg text-slate-600">
      What answers each screen, what was trained here, and how well it does. Photos, symptoms and prescriptions are read
      in your browser and never uploaded. There are no accounts: what GeoSick keeps stays in this browser.
    </p>

    <div className="mt-8 space-y-5">
      <Section title="Area Scan" source="a classifier trained here">
        <p>
          DINOv2-small (a pretrained image model, frozen) turns the photo into 768 numbers. A small layer trained here on{' '}
          {AREA_SCAN.trainPhotos} hand-checked Wikimedia Commons photos picks one of six answers: standing water, rubbish or
          sewage, flooding, mould or damp, smoke or haze, or no obvious hazard. Below 70 % confidence it says it couldn't tell.
        </p>
        <p>Tested once on {AREA_SCAN.testPhotos} photos it never saw:</p>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Accuracy" value={pct(AREA_SCAN.accuracy)} />
          <Stat label="Macro-F1" value={AREA_SCAN.macroF1.toFixed(3)} />
          <Stat label='Always "no hazard"' value={pct(AREA_SCAN.majorityClass)} />
          <Stat label="Right when sure" value={pct(AREA_SCAN.accuracyWhenAnswered)} />
        </dl>
        <p className="text-sm">
          It gave a clear answer for {pct(AREA_SCAN.answered)} of photos, and clearly called {AREA_SCAN.hazardsCalledNoHazard} hazard
          photos "no hazard". It sees only what a camera sees: it can't tell whether water is safe to drink or air safe to breathe.
        </p>
      </Section>

      <Section title="Prescription Reader" source="text reading (Tesseract) and a list of medicine names">
        <p className="inline-flex rounded-md bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-900">Tested on synthetic data only</p>
        <p>
          On {PRESCRIPTION.names} medicine names in computer-drawn prescription photos (half typed, half handwriting-style fonts, with
          blur and noise), it found {pct(PRESCRIPTION.recall)} of names, and {pct(PRESCRIPTION.precision)} of the names it gave were right.
        </p>
        <p className="text-sm">
          No real prescription or real handwriting has been tested. Real photos will do worse, by an amount nobody has measured yet.
          Always check names with a pharmacist.
        </p>
      </Section>

      <Section title="Safety check" source="written patterns, then a small trained meaning model">
        <p>
          Every message to the Symptom Checker, Mind Check and Assistant is checked for emergencies and crises first. In one blind
          test of 230 synthetic messages, scored once:
        </p>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label={`Emergencies sent to urgent help (of ${SAFETY.emergencies})`} value={pct(SAFETY.emergencyHelp)} />
          <Stat label={`Crisis messages given helplines (of ${SAFETY.crises})`} value={pct(SAFETY.crisisHelp)} />
          <Stat label={`Everyday messages with a false alarm (of ${SAFETY.everyday})`} value={String(SAFETY.falseAlarms)} />
        </dl>
        <p className="text-sm">
          Written patterns alone caught {pct(SAFETY.patternsOnlyEmergency)} of the emergencies and {pct(SAFETY.patternsOnlyCrisis)} of
          the crisis messages. It still misses some: if someone may be seriously ill, call 112.
        </p>
      </Section>

      <Section title="Symptom Checker, Mind Check and Assistant" source="written rules; the Assistant's screen choice uses a small trained layer on MiniLM">
        <p>
          Advice follows fixed, cautious rules written for GeoSick; no clinician has reviewed them. The Assistant opens screens and
          answers common questions. On its first run on {ASSISTANT.messages} unseen messages it was right {pct(ASSISTANT.firstRun)} of
          the time; a small (0.5B) language model got {pct(ASSISTANT.smallLanguageModel)}. Re-checked on 20 December 2026 after
          accounts were removed: {pct(ASSISTANT.recheckBeforeFix)} before fixing two questions about passwords and account details,{' '}
          {pct(ASSISTANT.recheckNow)} after. The misses had been fixed before, so those figures are optimistic: on{' '}
          {ASSISTANT.unseenMessages} new messages it was right only {pct(ASSISTANT.unseen)} of the time. It was then improved
          against a separate set of {ASSISTANT.devMessages} practice messages ({pct(ASSISTANT.dev)} after tuning), which lifted
          those {ASSISTANT.unseenMessages} to {pct(ASSISTANT.testAfterDev)}. On {ASSISTANT.newUnseenMessages} brand-new messages
          written after that, it was right <strong>{pct(ASSISTANT.newUnseen)}</strong> of the time. Every crisis and emergency
          message in every set was handled.
        </p>
        <p>
          Since 20 December 2026 the screen is chosen by a small trained layer on the same on-device MiniLM model the safety
          check uses, trained on {INTENT_HEAD.trainMessages} written examples ({pct(INTENT_HEAD.cvAccuracy)} in
          cross-validation; always guessing the commonest kind would get {pct(INTENT_HEAD.majorityBaseline)}). The safety
          check still runs first and always wins. On {INTENT_HEAD.freshMessages} fresh messages scored once, it was right{' '}
          <strong>{pct(INTENT_HEAD.fresh)}</strong> of the time; the written phrase lists got {pct(INTENT_HEAD.routerFresh)}. On {INTENT_HEAD.independentMessages} more messages
          written by someone who never saw its examples, also scored once: <strong>{pct(INTENT_HEAD.independent)}</strong>, against
          {pct(INTENT_HEAD.routerIndependent)} for the phrase lists.
          Until the model has downloaded, the written phrase lists are used.
        </p>
      </Section>

      <Section title="Globe, briefing, facilities and alerts" source="live public data">
        <p>
          Air quality, weather, UV and pollen from Open-Meteo (CC BY 4.0), rated with published EPA, WHO and NWS scales. Places,
          hospitals and pharmacies from OpenStreetMap (ODbL). Outbreak news from the WHO. Your rounded location is sent to these
          services when you use those screens; nothing else about you is.
        </p>
      </Section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Data and licences</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-600">
          <li>Area Scan photos: Wikimedia Commons, each under its own free licence (listed per photo in the repository).</li>
          <li>Medicine names: US FDA National Drug Code Directory, public domain.</li>
          <li>Safety test messages: all synthetic; none come from real people.</li>
          <li>Models: DINOv2-small and all-MiniLM-L6-v2 (Apache-2.0); Tesseract.js (Apache-2.0).</li>
        </ul>
        <p className="mt-3 text-sm text-slate-600">GeoSick gives general information. It is not a medical device and does not diagnose.</p>
      </section>
    </div>

    <p className="mt-8 text-sm">
      <a className="font-semibold text-blue-700 underline underline-offset-4" href={REPO} target="_blank" rel="noopener noreferrer">Source code, model cards and test reports on GitHub</a>
      {' · '}<Link className="font-semibold text-blue-700 underline underline-offset-4" to="/privacy">Privacy</Link>
    </p>
  </div>
);
